#!/usr/bin/env node
// Generate FTB Quests chapters from mod advancements.
// See plans/advancements-to-ftb-quests.md for the design.
//
// Usage (from the repo root):
//   node tools/quests/adv-to-quests.mjs --instance <minecraft dir>   # mods/ + Prism's vanilla jar
//   node tools/quests/adv-to-quests.mjs --mods <dir> --mc-jar <jar>
// Options:
//   --list-roots      print every advancement tab (root) with its size, then exit
//   --pull-positions  copy quest positions changed in-game (gen_*.snbt) into overrides.json first
//   --dry-run         don't write anything except the report

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Zip } from "./lib/zip.mjs";
import { double, num, parse, singleLine, stringify } from "./lib/snbt.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const QUESTS = join(REPO, "config/ftbquests/quests");
const CHAPTERS = join(QUESTS, "chapters");
const LANG = join(QUESTS, "lang/en_us.snbt");
const CONFIG = join(REPO, "tools/quests/quests.config.json");
const OVERRIDES = join(REPO, "tools/quests/overrides.json");
const REPORT = join(REPO, "build/quests-report.md");
const GEN_PREFIX = "gen_";

// ---------------------------------------------------------------- args

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };

const mcVersion = /minecraft\s*=\s*"([^"]+)"/.exec(readFileSync(join(REPO, "pack.toml"), "utf8"))[1];
let modsDir = opt("--mods");
let mcJar = opt("--mc-jar");
const instance = opt("--instance");
if (instance) {
  modsDir ??= join(instance, "mods");
  // Prism layout: <prism>/instances/<name>/minecraft -> <prism>/libraries/...
  mcJar ??= join(instance, "../../..", `libraries/com/mojang/minecraft/${mcVersion}/minecraft-${mcVersion}-client.jar`);
}
if (!modsDir || !existsSync(modsDir)) die("need --instance <minecraft dir> or --mods <dir> (see header)");
if (mcJar && !existsSync(mcJar)) die(`vanilla jar not found: ${mcJar} (pass --mc-jar)`);

function die(msg) { console.error(`adv-to-quests: ${msg}`); process.exit(1); }

const config = JSON.parse(readFileSync(CONFIG, "utf8"));
const configuredRoots = new Set(config.chapters.flatMap((c) => c.roots ?? [c.root]));
const overrides = existsSync(OVERRIDES) ? JSON.parse(readFileSync(OVERRIDES, "utf8")) : {};
const report = { notes: [], warnings: [] };
const warn = (s) => report.warnings.push(s);

// ---------------------------------------------------------------- ids

// FTB Quests ids are signed 64-bit: keep the top bit clear (spike round 1), never zero.
function hashId(s) {
  let v = BigInt("0x" + createHash("sha1").update(s).digest("hex").slice(0, 16)) & 0x7fffffffffffffffn;
  if (v === 0n) v = 1n;
  return v.toString(16).toUpperCase().padStart(16, "0");
}

// ---------------------------------------------------------------- collect

const advancements = new Map(); // id -> adv
const lang = new Map(); // key -> text (en_us, all jars)
const modIds = new Set(["minecraft", "neoforge", "c"]);
const modNames = new Map(); // modId -> display name
const itemIds = new Set(); // ns:path with an item model
const foreignIds = new Map(); // FTB id -> source (other quest books shipped in jars)
const jarNames = [];

const ADV_RE = /^data\/([^/]+)\/advancements?\/(.+)\.json$/;
const LANG_RE = /^assets\/([^/]+)\/lang\/en_us\.json$/;
const ITEM_RE = /^assets\/([^/]+)\/(?:models\/item|items)\/(.+)\.json$/;

function readJar(zip, source, depth = 0) {
  for (const name of zip.names()) {
    let m;
    if ((m = ADV_RE.exec(name))) {
      if (m[2].startsWith("recipes/") || m[2].startsWith("recipe/")) continue;
      const id = `${m[1]}:${m[2]}`;
      let json;
      try { json = JSON.parse(zip.readText(name)); } catch (e) { warn(`unparseable advancement \`${id}\` in ${source}: ${e.message}`); continue; }
      if (advancements.has(id)) report.notes.push(`\`${id}\` is defined in ${advancements.get(id).source} and ${source}; using ${source}`);
      advancements.set(id, { id, ns: m[1], json, source });
    } else if ((m = LANG_RE.exec(name))) {
      try { for (const [k, v] of Object.entries(JSON.parse(zip.readText(name)))) lang.set(k, v); }
      catch (e) { warn(`unparseable lang file ${name} in ${source}: ${e.message}`); }
    } else if ((m = ITEM_RE.exec(name))) {
      itemIds.add(`${m[1]}:${m[2]}`);
    } else if (name === "META-INF/neoforge.mods.toml" || name === "META-INF/mods.toml") {
      const toml = zip.readText(name);
      for (const block of toml.split(/\[\[mods\]\]/).slice(1)) {
        const id = /modId\s*=\s*"([^"]+)"/.exec(block)?.[1];
        const display = /displayName\s*=\s*"([^"]+)"/.exec(block)?.[1];
        if (id) { modIds.add(id); if (display) modNames.set(id, display); }
      }
    } else if (/ftbquests.*\.snbt$/i.test(name) && !name.endsWith("en_us.snbt")) {
      for (const [, id] of zip.readText(name).matchAll(/"([0-9A-Fa-f]{16})"/g)) foreignIds.set(id.toUpperCase(), `${source}!${name}`);
    } else if (depth < 2 && /^META-INF\/jarjar\/.+\.jar$/.test(name)) {
      try { readJar(new Zip(zip.read(name), name), `${source}!${basename(name)}`, depth + 1); } catch { /* not a zip */ }
    }
  }
}

if (mcJar) readJar(Zip.open(mcJar), basename(mcJar));
else warn("no vanilla jar given: vanilla advancements and lang are missing");
for (const f of readdirSync(modsDir).filter((f) => f.endsWith(".jar")).sort()) {
  jarNames.push(f);
  try { readJar(Zip.open(join(modsDir, f)), f); } catch (e) { warn(`cannot read ${f}: ${e.message}`); }
}

// Is the input instance in sync with mods/*.pw.toml?
{
  const want = new Map();
  for (const f of readdirSync(join(REPO, "mods")).filter((f) => f.endsWith(".pw.toml"))) {
    const t = readFileSync(join(REPO, "mods", f), "utf8");
    const filename = /^filename\s*=\s*"([^"]+)"/m.exec(t)?.[1];
    const side = /^side\s*=\s*"([^"]+)"/m.exec(t)?.[1] ?? "both";
    if (filename) want.set(filename, side);
  }
  for (const f of readdirSync(join(REPO, "mods")).filter((f) => f.endsWith(".jar"))) want.set(f, "both");
  const have = new Set(jarNames);
  const missing = [...want].filter(([f, side]) => !have.has(f) && side !== "server").map(([f]) => f);
  const extra = jarNames.filter((f) => !want.has(f));
  if (missing.length) warn(`input instance is missing ${missing.length} pack jar(s) (stale instance?): ${missing.join(", ")}`);
  if (extra.length) report.notes.push(`input instance has jars that aren't in the pack: ${extra.join(", ")}`);
}

// ---------------------------------------------------------------- conditions

function conditionHolds(c) {
  switch (c?.type) {
    case "neoforge:mod_loaded": return modIds.has(c.modid);
    case "neoforge:not": return !conditionHolds(c.value);
    case "neoforge:and": return (c.values ?? []).every(conditionHolds);
    case "neoforge:or": return (c.values ?? []).some(conditionHolds);
    case "neoforge:true": return true;
    case "neoforge:false": return false;
    case "neoforge:item_exists": return itemIds.has(c.item) || modIds.has(c.item?.split(":")[0]);
    default: return true; // unknown: assume it loads
  }
}

for (const [id, adv] of advancements) {
  const conds = adv.json["neoforge:conditions"];
  if (Array.isArray(conds) && !conds.every(conditionHolds)) advancements.delete(id);
}

// ---------------------------------------------------------------- normalise + trees

for (const adv of advancements.values()) {
  const j = adv.json;
  adv.parent = j.parent ?? null;
  adv.display = j.display ?? null;
  adv.frame = j.display?.frame ?? "task";
  adv.hidden = j.display?.hidden === true;
  adv.xp = j.rewards?.experience ?? 0;
  adv.children = [];
}
for (const adv of advancements.values()) {
  if (!adv.parent) continue;
  const p = advancements.get(adv.parent);
  if (p) p.children.push(adv);
  else { warn(`\`${adv.id}\` has a missing parent \`${adv.parent}\``); adv.orphan = true; }
}
for (const adv of advancements.values()) adv.children.sort((a, b) => a.id.localeCompare(b.id));

const roots = [...advancements.values()].filter((a) => !a.parent && a.display).sort((a, b) => a.id.localeCompare(b.id));
const subtree = (a) => [a, ...a.children.flatMap(subtree)];

if (flag("--list-roots")) {
  for (const r of roots) {
    const all = subtree(r).filter((a) => a.display);
    const visible = all.filter((a) => !a.hidden).length;
    console.log(`${configuredRoots.has(r.id) ? "*" : " "} ${r.id.padEnd(50)} ${String(visible).padStart(4)} visible ${String(all.length - visible).padStart(3)} hidden  ${textOf(r.display.title)}`);
  }
  process.exit(0);
}

// ---------------------------------------------------------------- text helpers

function textOf(component) {
  if (component == null) return "";
  if (typeof component === "string") return component;
  if (Array.isArray(component)) return component.map(textOf).join("");
  if (component.translate) return lang.get(component.translate) ?? component.fallback ?? component.translate;
  return (component.text ?? "") + (component.extra ?? []).map(textOf).join("");
}

// An FTB Quests description line for an advancement text component.
function descLine(component) {
  if (component == null) return null;
  if (typeof component === "string") return component === "" ? null : component;
  if (component.translate) {
    if (!lang.has(component.translate) && component.fallback === undefined) return { missing: component.translate };
    const c = { translate: component.translate };
    if (component.with) c.with = component.with;
    if (component.fallback !== undefined) c.fallback = component.fallback;
    return JSON.stringify(c);
  }
  const t = textOf(component);
  return t === "" ? null : t;
}

// ---------------------------------------------------------------- kubejs removals

const removedItems = new Map(); // item -> why
for (const f of existsSync(join(REPO, "kubejs/server_scripts")) ? readdirSync(join(REPO, "kubejs/server_scripts")) : []) {
  if (!f.endsWith(".js")) continue;
  const src = readFileSync(join(REPO, "kubejs/server_scripts", f), "utf8");
  const consts = Object.fromEntries([...src.matchAll(/const\s+(\w+)\s*=\s*['"]([^'"]+)['"]/g)].map((m) => [m[1], m[2]]));
  for (const m of src.matchAll(/\.remove\(\s*\{\s*output:\s*['"]([^'"]+)['"]/g)) removedItems.set(m[1], `recipe removed (${f})`);
  for (const m of src.matchAll(/replaceOutput\([^)]*?,\s*(\w+|['"][^'"]+['"])\s*,\s*(\w+|['"][^'"]+['"])\s*\)/gs)) {
    const v = (s) => (/^['"]/.test(s) ? s.slice(1, -1) : consts[s]);
    if (v(m[1])) removedItems.set(v(m[1]), `recipe output replaced by ${v(m[2])} (${f})`);
  }
}

// ---------------------------------------------------------------- chapters

const groupId = (key) => hashId(`ci:group:${key}`);
const groupKeys = new Set(config.groups.map((g) => g.key));
const xpFor = (adv) => Math.max(config.xp[adv.frame] ?? config.xp.task, adv.xp);

const chapters = [];
const allIds = new Map(); // id -> what
const claimId = (id, what) => {
  if (allIds.has(id)) die(`id collision ${id}: ${what} vs ${allIds.get(id)}`);
  if (foreignIds.has(id)) die(`id collision ${id}: ${what} vs ${foreignIds.get(id)}`);
  allIds.set(id, what);
  return id;
};
for (const g of config.groups) claimId(groupId(g.key), `group ${g.key}`);

const used = new Set(); // advancements placed in some chapter
config.chapters.forEach((cc, index) => {
  cc = { group: config.defaultGroup, ...cc };
  // A chapter holds one tab (`root`) or several merged tabs (`roots`), stacked top to bottom.
  // Its id, filename and default title/icon come from the first root, so adding roots later
  // keeps the chapter (and player progress) stable.
  const rootIds = cc.roots ?? [cc.root];
  const roots = rootIds.map((id) => advancements.get(id) ?? (warn(`configured root \`${id}\` not found`), null)).filter(Boolean);
  if (!roots.length) return;
  const root = roots[0];
  if (!groupKeys.has(cc.group)) die(`chapter ${rootIds[0]}: unknown group ${cc.group}`);
  const exclude = new Set(cc.exclude ?? []);
  const counts = { excluded: 0, noDisplay: 0, otherChapter: 0 };

  // Walk each tree, re-attaching children of dropped advancements to the nearest kept ancestor.
  const nodes = [];
  const trees = [];
  let treeRoot;
  const walk = (adv, parentNode, depth) => {
    if (adv !== treeRoot && (configuredRoots.has(adv.id) || (cc.stopAt ?? []).includes(adv.id))) return; // own chapter
    let keep = true;
    if (!adv.display) { keep = false; counts.noDisplay++; }
    else if (exclude.has(adv.id) || overrides[adv.id]?.exclude) { keep = false; counts.excluded++; }
    else if (used.has(adv.id)) { keep = false; counts.otherChapter++; }
    let node = parentNode;
    if (keep) {
      node = { adv, parent: parentNode, children: [] };
      if (parentNode) parentNode.children.push(node);
      nodes.push(node);
      used.add(adv.id);
      if (!parentNode) trees.push(node);
    } else if (adv === treeRoot) {
      warn(`root \`${adv.id}\` is excluded or already in another chapter; skipped`);
      return;
    }
    for (const c of adv.children) walk(c, node, depth + 1);
  };
  for (const r of roots) { treeRoot = r; walk(r, null, 0); }
  if (!nodes.length) return;

  // Lay out each tree on its own (its root at row 0), then stack the later trees below the
  // first: one empty row between trees, none between single-quest trees. A column that would
  // get taller than wrapRows continues in a new column to the right. The first tree keeps
  // its place.
  const wrapRows = cc.wrapRows ?? config.wrapRows ?? 24;
  let top = null, bottom = null, colX = 0, maxCol = 0, prevSingle = false;
  for (const t of trees) {
    layout(t);
    const sub = nodes.filter((n) => treeOf(n) === t);
    const min = Math.min(...sub.map((n) => n.row));
    const max = Math.max(...sub.map((n) => n.row));
    const single = sub.length === 1;
    let start;
    if (top === null) { top = min; start = min; }
    else {
      start = bottom + (single && prevSingle ? 1 : 2);
      if (start + (max - min) - top + 1 > wrapRows) { colX = maxCol + 2; start = top; }
    }
    for (const n of sub) { n.row += start - min; n.col += colX; }
    bottom = start + (max - min);
    maxCol = Math.max(maxCol, ...sub.map((n) => n.col));
    prevSingle = single;
  }
  const filename = cc.filename ?? `${GEN_PREFIX}${root.id.replace(/[^a-z0-9]+/g, "_")}`;
  if (!filename.startsWith(GEN_PREFIX)) die(`chapter filename must start with ${GEN_PREFIX}: ${filename}`);
  chapters.push({ cc, root, roots: trees.map((t) => t.adv), nodes, counts, index, filename, id: claimId(hashId(`ci:chapter:${root.id}`), `chapter ${root.id}`) });
});

function treeOf(node) { while (node.parent) node = node.parent; return node; }

// ---------------------------------------------------------------- layout

// Tidy tree, roots on the left: each subtree is placed as close below its previous sibling as
// the contours (min/max row per depth) allow, and a parent sits centred on its children.
function layout(rootNode) {
  const place = (node) => {
    let contour = null; // depth (relative) -> [min, max]
    const offsets = [];
    for (const child of node.children) {
      const c = place(child);
      let off = 0;
      if (contour) {
        for (const [d, [min]] of c) if (contour.has(d)) off = Math.max(off, contour.get(d)[1] - min + 1);
        for (const [d, [min, max]] of c) {
          const cur = contour.get(d);
          contour.set(d, cur ? [Math.min(cur[0], min + off), Math.max(cur[1], max + off)] : [min + off, max + off]);
        }
      } else contour = new Map(c);
      offsets.push(off);
    }
    node.childOffsets = offsets;
    const mid = offsets.length ? (offsets[0] + offsets[offsets.length - 1]) / 2 : 0;
    node.shift = mid;
    const own = new Map([[0, [0, 0]]]);
    if (contour) for (const [d, [min, max]] of contour) own.set(d + 1, [min - mid, max - mid]);
    return own;
  };
  place(rootNode);
  const assign = (node, depth, row) => {
    node.col = depth;
    node.row = row;
    node.children.forEach((c, i) => assign(c, depth + 1, row - node.shift + node.childOffsets[i]));
  };
  assign(rootNode, 0, 0);
}

const snap = (v) => Math.round(v * 2) / 2;

// ---------------------------------------------------------------- pull positions

function readSnbt(path) { return parse(readFileSync(path, "utf8").replace(/\r\n/g, "\n"), path); }
const existingGen = existsSync(CHAPTERS) ? readdirSync(CHAPTERS).filter((f) => f.startsWith(GEN_PREFIX) && f.endsWith(".snbt")) : [];

if (flag("--pull-positions")) {
  let pulled = 0;
  for (const f of existingGen) {
    for (const q of readSnbt(join(CHAPTERS, f)).quests ?? []) {
      const adv = q.tasks?.find((t) => t.type === "advancement")?.advancement;
      const node = adv && chapters.flatMap((c) => c.nodes).find((n) => n.adv.id === adv);
      if (!node) continue;
      const [x, y] = [num(q.x), num(q.y)];
      const cur = position(node);
      if (x !== cur.x || y !== cur.y) {
        overrides[adv] = { ...overrides[adv], x, y };
        pulled++;
      }
    }
  }
  console.log(`pulled ${pulled} position(s) into overrides.json`);
  if (pulled && !flag("--dry-run")) writeFileSync(OVERRIDES, JSON.stringify(sortKeys(overrides), null, 2) + "\n");
}

function position(node) {
  const o = overrides[node.adv.id] ?? {};
  return { x: o.x ?? snap(node.col * config.spacing.x), y: o.y ?? snap(node.row * config.spacing.y) };
}

function sortKeys(o) { return Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]])); }

// ---------------------------------------------------------------- emit

const SHAPES = { task: undefined, goal: "rsquare", challenge: "gear" };
const langOut = new Map();
const missingText = [];
const iconProblems = [];
const removedHits = [];

// Only groups that have chapters: generated ones, or hand-written chapters pointing at a config group.
const handChapters = existsSync(CHAPTERS) ? readdirSync(CHAPTERS).filter((f) => f.endsWith(".snbt") && !f.startsWith(GEN_PREFIX)) : [];
const handText = handChapters.map((f) => readFileSync(join(CHAPTERS, f), "utf8")).join("\n");
const activeGroups = config.groups.filter((g) => chapters.some((c) => c.cc.group === g.key) || handText.includes(`"${groupId(g.key)}"`));
for (const g of activeGroups) langOut.set(`chapter_group.${groupId(g.key)}.title`, g.title);

const chapterFiles = new Map(); // filename -> snbt text
for (const ch of chapters) {
  const { cc, root } = ch;
  const title = cc.title ?? modNames.get(root.ns) ?? textOf(root.display.title);
  langOut.set(`chapter.${ch.id}.title`, title);
  if (cc.subtitle) langOut.set(`chapter.${ch.id}.chapter_subtitle`, [cc.subtitle]);

  const quests = [];
  for (const node of ch.nodes) {
    const adv = node.adv;
    const o = overrides[adv.id] ?? {};
    const idSource = o.idAlias ?? adv.id;
    const qid = claimId(hashId(`ci:quest:${idSource}`), `quest ${adv.id}`);
    const tid = claimId(hashId(`ci:task:${idSource}`), `task ${adv.id}`);
    const rid = claimId(hashId(`ci:reward:${idSource}:0`), `reward ${adv.id}`);
    const { x, y } = position(node);
    const shape = o.shape ?? SHAPES[adv.frame];
    const size = o.size ?? (adv.frame === "task" ? undefined : 1.5);
    // Hidden advancement -> secret quest: invisible until completed. Its children have no other
    // visible dependency, so they stay hidden too, like in the vanilla advancement screen.
    const secret = o.secret ?? adv.hidden;
    if (secret && !node.parent) warn(`root \`${adv.id}\` is hidden, so the whole chapter ${ch.filename} starts invisible`);

    quests.push({
      dependencies: node.parent ? [hashId(`ci:quest:${overrides[node.parent.adv.id]?.idAlias ?? node.parent.adv.id}`)] : undefined,
      id: qid,
      invisible: secret || undefined,
      rewards: [{ auto: "no_toast", id: rid, type: "xp", xp: o.xp ?? xpFor(adv) }],
      shape,
      size: size === undefined ? undefined : double(size),
      tasks: [{ advancement: adv.id, criterion: "", id: tid, type: "advancement" }],
      x: double(x),
      y: double(y),
    });

    // Description: overrides win, else the advancement's own description.
    let desc = o.desc;
    if (!desc) {
      const line = descLine(adv.display.description);
      if (line && typeof line === "object") { missingText.push(`\`${adv.id}\`: description key \`${line.missing}\``); desc = []; }
      else desc = line ? [line] : [];
    }
    if (desc.length) langOut.set(`quest.${qid}.quest_desc`, desc);
    const t = adv.display.title;
    if (t?.translate && !lang.has(t.translate) && t.fallback === undefined) missingText.push(`\`${adv.id}\`: title key \`${t.translate}\``);

    // Sanity checks.
    const icon = adv.display.icon?.id ?? adv.display.icon?.item;
    if (icon && !itemIds.has(icon)) iconProblems.push(`\`${adv.id}\`: icon \`${icon}\``);
    const text = JSON.stringify(adv.json);
    for (const [item, why] of removedItems) if (text.includes(`"${item}"`)) removedHits.push(`\`${adv.id}\` mentions \`${item}\`: ${why}`);
  }

  const icon = root.display.icon ?? {};
  const chapter = {
    default_hide_dependency_lines: false,
    default_quest_shape: "",
    filename: ch.filename,
    group: groupId(cc.group),
    icon: { id: icon.id ?? icon.item ?? "minecraft:book", ...(icon.components ? { components: icon.components } : {}) },
    id: ch.id,
    images: [],
    order_index: config.orderStart + ch.index,
    quest_links: [],
    quests,
  };
  chapterFiles.set(ch.filename, stringify(chapter));
}

// chapter_groups.snbt: config groups first (config order), then groups made by hand in-game.
const groupsPath = join(QUESTS, "chapter_groups.snbt");
const oldGroups = existsSync(groupsPath) ? readSnbt(groupsPath).chapter_groups ?? [] : [];
const configGroupIds = new Set(config.groups.map((g) => groupId(g.key)));
const groupsFile = stringify({
  chapter_groups: [
    ...activeGroups.map((g) => singleLine({ id: groupId(g.key) })),
    // Groups made by hand stay while a hand-written chapter uses them; groups from older generator
    // configs have no chapters left and are dropped.
    ...oldGroups.filter((g) => !configGroupIds.has(g.id) && handText.includes(`"${g.id}"`)).map((g) => singleLine(g)),
  ],
});

// Lang: drop keys of ids we generated before or generate now, keep everything else.
const owned = new Set(allIds.keys());
const collectIds = (v) => {
  if (Array.isArray(v)) v.forEach(collectIds);
  else if (v && typeof v === "object" && !("$type" in v)) for (const [k, x] of Object.entries(v)) k === "id" && typeof x === "string" ? owned.add(x) : collectIds(x);
};
for (const f of existingGen) collectIds(readSnbt(join(CHAPTERS, f)));

const oldLang = existsSync(LANG) ? readSnbt(LANG) : {};
const langMerged = {};
for (const [k, v] of Object.entries(oldLang)) {
  const id = /^[a-z_]+\.([0-9A-F]{16})\./.exec(k)?.[1];
  if (k.startsWith("chapter_group.") && !groupsFile.includes(`"${id}"`)) continue; // title of a group that no longer exists
  if (!id || !owned.has(id)) langMerged[k] = v;
}
for (const [k, v] of langOut) langMerged[k] = v;
langMerged["file.0000000000000001.title"] ??= config.bookTitle;

// ---------------------------------------------------------------- write

if (!flag("--dry-run")) {
  mkdirSync(CHAPTERS, { recursive: true });
  mkdirSync(dirname(LANG), { recursive: true });
  for (const f of existingGen) if (!chapterFiles.has(f.replace(/\.snbt$/, ""))) rmSync(join(CHAPTERS, f));
  for (const [name, text] of chapterFiles) writeIfChanged(join(CHAPTERS, `${name}.snbt`), text);
  writeIfChanged(groupsPath, groupsFile);
  writeIfChanged(LANG, stringify(langMerged));
  if (!existsSync(join(QUESTS, "data.snbt"))) warn("config/ftbquests/quests/data.snbt is missing (hand-written, not generated)");
}

function writeIfChanged(path, text) {
  if (existsSync(path) && readFileSync(path, "utf8") === text) return;
  writeFileSync(path, text);
  console.log(`wrote ${path.slice(REPO.length + 1)}`);
}

// ---------------------------------------------------------------- report

const lines = ["# Quest generator report", "", `Input: \`${modsDir}\` (${jarNames.length} jars)${mcJar ? ` + \`${basename(mcJar)}\`` : ""}`, ""];
lines.push("## Chapters", "", "| Chapter | Root | Quests (secret) | Namespaces | Dropped (excluded / no display / other chapter) |", "|---|---|---|---|---|");
for (const ch of chapters) {
  const ns = {};
  for (const n of ch.nodes) ns[n.adv.ns] = (ns[n.adv.ns] ?? 0) + 1;
  const big = ch.nodes.length > config.maxQuestsPerChapter ? " ⚠️" : "";
  const c = ch.counts;
  const secret = ch.nodes.filter((n) => overrides[n.adv.id]?.secret ?? n.adv.hidden).length;
  lines.push(`| ${langOut.get(`chapter.${ch.id}.title`)} (\`${ch.filename}\`) | ${ch.roots.map((r) => `\`${r.id}\``).join("<br>")} | ${ch.nodes.length} (${secret})${big} | ${Object.entries(ns).map(([k, v]) => `${k} ${v}`).join(", ")} | ${c.excluded} / ${c.noDisplay} / ${c.otherChapter} |`);
}
lines.push("", `Total: ${chapters.reduce((s, c) => s + c.nodes.length, 0)} quests. ⚠️ = more than ${config.maxQuestsPerChapter} quests.`, "");
const section = (title, items) => { lines.push(`## ${title} (${items.length})`, ""); lines.push(...(items.length ? items.map((s) => `- ${s}`) : ["none"]), ""); };
section("Warnings", report.warnings);
section("Advancements touching items removed by KubeJS", removedHits);
section("Icons without an item model (may not exist)", iconProblems);
section("Missing translations (would show the raw key)", missingText);
section("Tabs not in the config", roots.filter((r) => !configuredRoots.has(r.id)).map((r) => { const all = subtree(r).filter((a) => a.display); return `\`${r.id}\`: ${all.length} (${all.filter((a) => a.hidden).length} secret) (${textOf(r.display.title)})`; }));
section("Notes", report.notes);
mkdirSync(dirname(REPORT), { recursive: true });
writeFileSync(REPORT, lines.join("\n"));

console.log(`${chapters.length} chapter(s), ${chapters.reduce((s, c) => s + c.nodes.length, 0)} quest(s); ${report.warnings.length} warning(s). Report: ${REPORT.slice(REPO.length + 1)}`);
