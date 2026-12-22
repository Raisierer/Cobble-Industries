# Plan: generate FTB Quests chapters from mod advancements

Status: **phase 2 done, Colonies/Industry/Cobblemon scope configured**. The generator writes 18
chapters with 711 quests:
- Colonies: MineColonies ×3.
- Industry: Create, Create Addons (Connected, Electro Energetics, Ender Gateway, Numismatics),
  Enchantment Industry, Power Grid, Create Nuclear, Ships (Simulated + Aeronautics), Thrusters, AE2.
- Cobblemon: Cobblemon, Gyms (18 Integrated Cobblemon tabs), Radical Trainers split into Kanto /
  Sinnoh / Borrius (one chapter per storyline), Legendaries (Legendary Monuments + Ultra Beasts),
  Mega Showdown.

Stargate Technology is left out on purpose: the Stargate Program chapter the mod installs already
uses 12 of its 24 advancements. The generated book stays uncommitted until the pilot. Next: phase 3,
the in-game pilot. Spike results: [ftb-quests-spike.md](ftb-quests-spike.md). Last updated
2026-12-22.

MVP findings:
- Supplementaries' "326 advancements" were recipe unlocks under `recipe/` (singular), now filtered.
  Several mods attach to the vanilla tabs instead of having their own. Run `pack-quests --instance …
  --list-roots` for the real tab sizes.
- Create has 109 quests (19 of them secret) and a 36-deep chain, so its chapter is about 54 units
  wide. Review it in the pilot. It might be split with `stopAt`.
- MineColonies has three tabs (main, production, military), and each one is its own chapter.
- A tab can contain addon advancements (Create: railgrinding, railwaysnavigator, trainutilities;
  MineColonies: colony4cc). They stay in the chapter of their parent's tab.
- `.gitattributes` keeps git users on LF. jj ignores it, but the generator rewrites `gen_*` files
  with LF anyway.

## Goal
Give the pack a quest book without writing ~1,500 quests by hand. A generator script reads the
advancements of the installed mods and writes FTB Quests chapters. Each quest has one `advancement`
task, so a quest completes as soon as the player earns the matching advancement.

We generate chapters for the core mods only (hybrid approach). The output is curated through a
checked-in overrides file. Handwritten chapters (intro, guides) live next to the generated ones
and the generator never touches them.

Non-goals: a 1:1 copy of all 1,760 advancements, item-based quest design, custom progression gating.

## Facts collected so far
- FTB Quests `2101.1.42` (NeoForge), FTB Library, Teams and XMod Compat are already in the pack. There
  is no `config/ftbquests/quests/` yet, so this is a fresh quest book with no player progress to
  migrate.
- I scanned the jars of the local Prism instance on 2026-12-20:
  - 88 mods ship advancements.
  - 1,760 are real advancements. 1,420 of them are visible (they have a `display` block and aren't
    hidden). Vanilla (from the MC jar) adds about 120 more.
  - About 13,800 are `recipes/` unlock advancements. These are always ignored.
  - Biggest sources: Supplementaries 326, Alex's Caves 146, RCT 139, Bumblezone 133, Create 102,
    MineColonies 62, Cobblemon 61, Legendary Monuments 60, Twilight Forest 45, Create Nuclear 44.
- The pack's datapacks and KubeJS scripts don't add or override any advancements.
- The FTB Quests 2101 on-disk format, taken from a reference quest book in another local instance:
  - `quests/data.snbt` holds global settings (`version: 13`).
  - `quests/chapter_groups.snbt`.
  - `quests/chapters/<filename>.snbt` holds the chapter. Quests sit in a `quests: [...]` list with
    `id`, `x`, `y`, `dependencies`, `tasks`, `rewards` and `shape`.
  - `quests/lang/en_us.snbt` holds all text, keyed `chapter.<ID>.title`, `quest.<ID>.title`,
    `quest.<ID>.quest_desc` and so on. Titles don't go in the chapter files any more.
  - Advancement task: `{ id: "<ID>", type: "advancement", advancement: "ns:path", criterion: "" }`.
  - IDs are 16 uppercase hex characters.
- An advancement JSON provides `parent`, `display.icon` (`{id, count}`),
  `display.title/description` (usually `{translate: ...}`), `display.frame`, `display.hidden` and
  `rewards.experience`. It has no positions, because the game lays out the tree at runtime.
- `config/ftbquests/...` doesn't match any pattern in `tools/mark-preserve.mjs`, so the quest book
  ships as pack-controlled. That's what we want: the server syncs quests to clients anyway.

## Design

### Pieces
| Path | What | Shipped? |
|---|---|---|
| `tools/quests/adv-to-quests.mjs` | generator (Node, no npm deps, `unzip` from devenv) | no (`tools/` is ignored) |
| `tools/quests/quests.config.json` | which mods/tabs to include, chapter groups, order, reward rules | no |
| `tools/quests/overrides.json` | per-advancement curation: exclude, position, description, extra rewards, shape | no |
| `config/ftbquests/quests/chapters/gen_*.snbt` | generated chapters | yes |
| `config/ftbquests/quests/chapters/*.snbt` (other) | handwritten chapters | yes |
| `config/ftbquests/quests/lang/en_us.snbt` | shared lang file. The generator owns only the keys of its own IDs | yes |
| `config/ftbquests/quests/data.snbt`, `chapter_groups.snbt` | handwritten once, then edited by hand | yes |
| `devenv.nix` → `pack-quests` script | runs the generator | no |

### Input
The script takes `--mods <dir>` (a mods folder of an installed instance, e.g. a Prism instance or a
packwiz-installer run into `build/quest-src/`) and `--mc-jar <path>` for the vanilla advancements.
It warns if the jar filenames don't match the `filename`s in `mods/*.pw.toml`, which means the input
instance is stale.

### Pipeline
1. **Collect.** Read every `data/<ns>/advancement(s)/**/*.json` from the jars and skip `recipes/`.
   Also read `assets/<ns>/lang/en_us.json` for fallback text.
2. **Filter.** Drop advancements without `display`. Hidden ones become **secret quests**
   (`invisible: true`, invisible until completed). Their children have no other visible
   dependency, so they stay hidden too, like in the vanilla advancement screen. The `secret`
   override changes this per advancement. Apply exclusions and overrides. If an
   advancement's parent is excluded, attach it to the nearest included ancestor.
3. **Sanity checks** go to `build/quests-report.md`. The report lists:
   - Advancements whose icon or criteria items are removed in `kubejs/server_scripts/` (outputs of
     `event.remove`).
   - Icon items that don't exist in any jar.
   - Parents that point to a missing advancement.
   - Generated IDs that collide.
4. **Map to chapters.** A root advancement (no parent) is a tab. A chapter holds one tab (`root`)
   or several merged tabs (`roots`), e.g. the 18 one-quest Integrated Cobblemon gym tabs, or
   Simulated + Aeronautics. Merged trees are laid out one by one and stacked top to bottom (one
   empty row between trees, none between single-quest trees). A column taller than `wrapRows`
   (default 24, per chapter or global) continues in a new column to the right, so the gyms with
   `wrapRows: 6` form a 3×6 grid. The chapter's ID, filename, title and icon come from the first
   root, so appending roots keeps progress, but reordering the first one doesn't. Any advancement
   can be a chapter root, which also splits a big tab (the subtree leaves its parent's chapter).
   Tabs with more than ~60 quests are flagged in the report (a review hint only, no limit).
   **All generated chapters go into one chapter group, "Advancements"** (`defaultGroup` in
   `quests.config.json`; decided 2026-12-22). FTB Quests groups can't be nested, so the pillars
   are expressed by chapter order instead (`order_index` follows the config order):
   Colonies, Industry, Cobblemon, Exploration, Magic, Vanilla. Hand-written chapters (Getting
   Started) and the Stargate chapter stay outside the group.
5. **Lay out.** Use a tidy-tree layout (Walker/Buchheim, the same family the vanilla advancement
   screen uses). Roots are on the left and children grow to the right, so players see what they
   know from the advancement screen. Grid spacing is about 1.5 units. A position in
   `overrides.json` always beats the computed one.
6. **Emit.**
   - Quest: `shape` from `frame` (task → default, goal → `"rsquare"`, challenge → `"gear"`), `size`
     1.0 or 1.5 for goals/challenges, `dependencies: [parentQuestId]`, one advancement task, and
     rewards (see below).
   - Icon and title: **don't write them.** A quest without a title or icon takes both from its
     advancement task, translated into the player's language (spike round 1).
   - Description: one JSON text line `{"translate":"<desc key>"}`, because advancement descriptions
     aren't shown automatically. If the advancement uses literal text, write it as plain text. A
     whole string that starts with `{` but isn't JSON (`{key}`) shows `<Error>`. Confirmed in spike
     round 2.
   - Rewards: `auto: "no_toast"` on the XP rewards, so a passive completion doesn't add a third
     toast.
   - Write `gen_<ns>_<tab>.snbt` with a deterministic SNBT serializer (sorted keys, tabs, the same
     style FTB Quests writes), so diffs stay small and re-saving in-game doesn't churn the file.
     The target style is `tools/quests/spike/quests/`: FTB loads it without rewriting. Details:
     single-key compounds inline (`[{ id: "…" }]`), `icon` without `count: 1`, `images: [ ]`,
     doubles as `1.5d`, and LF line endings. FTB writes CRLF when it saves on Windows, so add a
     `.gitattributes` rule (`config/ftbquests/** text eol=lf`) to keep in-game edits from churning
     the diff.
   - Merge lang keys: drop keys belonging to IDs that used to be generated but no longer are, write the
     current ones, and keep every other key untouched.
   - Delete stale `gen_*.snbt` files.
7. Run `tools/refresh.sh` as usual.

### Stable IDs (critical)
FTB Quests stores progress by ID, so an ID must never change for the same advancement:
- quest ID = `hex16(sha1("ci:quest:" + advancementId))`
- task ID = `hex16(sha1("ci:task:" + advancementId))`
- chapter ID = `hex16(sha1("ci:chapter:" + rootAdvancementId))`
- reward ID = `hex16(sha1("ci:reward:" + advancementId + ":" + n))`

Rules: uppercase, never all zero, and the build fails on a collision. **The top bit must be cleared**
(`& 0x7FFFFFFFFFFFFFFF`, so the first hex digit is 0–7). FTB Quests reads IDs as signed longs and
silently replaces any ID ≥ `8000000000000000` with a random one at load, which breaks dependencies,
groups and lang keys (spike round 1).

If a mod renames an advancement, the generator would produce a new ID and lose that quest's progress.
`overrides.json` can pin the old ID (`"idAlias": "oldns:old/path"`).

### Regeneration vs hand edits
The generator is the source of truth for `gen_*.snbt`. **Edits made in-game to generated chapters
are lost on the next run.** All curation goes into `overrides.json`.

To make this workable, `pack-quests --pull-positions` reads the current `gen_*.snbt` and writes any
quest whose `x`/`y` differs from the computed layout back into `overrides.json`. That way quests can
be dragged around in-game and the positions kept. Handwritten chapters are never touched.

### Rewards (proposal)
- XP by frame: task 10, goal 25, challenge 50. If the advancement has `rewards.experience`, use that
  value instead when it's higher.
- Advancement loot tables and recipe rewards are ignored, because the advancement still grants them
  itself.
- `default_autoclaim_rewards: "enabled"`, because a quest that completes passively shouldn't also
  need a click. To decide.
- Item rewards and loot crates come later, by hand, through overrides.

### Pack-level settings
- `data.snbt` uses `progression_mode: "flexible"`. Even in this mode, a quest only completes
  once its dependencies are complete. An earned child advancement waits as "0%" until its
  parent's quest completes, then completes right away (spike round 2). That's acceptable.
- Give the quest book on first join, or rely on the FTB Quests inventory button and keybind. To decide.
- Keep vanilla advancement toasts for now. Disabling them would need another mod or config.

## Mod-installed chapter: Stargate Mobs (`stargate-mobs`, `sgjourney_mobs` 1.0.11)
Stargate Mobs ships its own FTB Quests content in the jar under `sgjourney_mobs_ftbquests/stargate_program/`.
Its class `FTBQuestsInstaller.installIfAvailable` runs on **every startup** (client and server)
whenever FTB Quests is loaded. There's **no config toggle** for it. What it does:
- **Chapter:** copies `chapters/the_stargate_program.snbt` (155 quests) into
  `config/ftbquests/quests/chapters/`. The chapter is self-contained (no dependencies on other
  chapters) and has no group. If the file exists but differs byte-wise, the installer backs it up
  as `*.sgjourney_mobs_backup` and **overwrites it**. Any edit to that chapter (in-game or in the
  repo) is reverted on the next launch.
- **Reward tables:** copies 4 of them, `reward_tables/0AFFE77F5F998B85`, `211E9D9B2238FAC5`,
  `649F9086CD9858E0` and `711B519B742D000F`, the same way.
- **Lang file:** merges its `lang/en_us.snbt` into ours. It parses the file with its own SNBT
  parser, `put`s every key whose value differs, and rewrites the file with its own formatter.
  **Its bundled lang file is a 1.5 MB dump from another modpack** (ATM-style chapters: Mekanism,
  Theurgy, ATM Star, ...) with about 9,000 keys. Only 62 of them belong to the Stargate chapter.
  Our lang file therefore picks up about 8,900 foreign keys on every install.
- The chapter's tasks are advancement (28), item, kill, loot, dimension and structure. It uses
  `sgjourney`, `sgjourney_mobs` and vanilla items only.

Consequences for this plan:
1. **Exclude `sgjourney` and `sgjourney_mobs` from the generator.** The Stargate chapter already
   covers their advancements.
2. **Don't edit or regroup `the_stargate_program.snbt`**, because the installer reverts it. Either
   commit the mod's files byte-identical (chapter and 4 reward tables) so the installer reports
   "already up to date" and never writes, or don't ship them and let the mod install them at
   runtime. Recommendation: commit them byte-identical. The book is then the same on server and
   client from the first launch, and a changed chapter shows up in review after a mod update (the
   generator report can diff the jar against the repo).
3. **Lang pollution.** Don't commit the 8,900 foreign keys. Let the runtime merge add them and
   accept the bloat. **It isn't harmless:** the dump contains `file.0000000000000001.title: "All The
   Mods 10"`, so the whole quest book is titled "All The Mods 10" (spike round 1). Our own title
   doesn't survive: the installer resets it on every startup (spike round 2). **This is a blocker**,
   see open question 8. Still worth checking:
   - That FTB Quests still parses the merged file.
   - That the mod's naive parser accepts our generated lang file (multiline lists, escaped quotes).
     If it fails, it only logs "Failed to install", but then the Stargate texts are missing.
   - Whether the bloat noticeably increases the quest sync to clients at login.
   - What FTB Quests does with orphan keys when the book is saved from the editor.

   Long term: report it upstream (bundle only the chapter's 62 keys, add a config toggle). If it
   becomes a problem, pin an older `stargate-mobs` version without the installer.
4. **ID collisions:** the generator's collision check must also load the IDs from the mod's bundled
   chapter, reward tables and lang file.
5. **The generator must keep the mod's keys** when it merges the lang file (it only owns its own
   IDs), and must never delete non-`gen_*` chapter files.
6. **Ignore the backup files:** add `*.sgjourney_mobs_backup*` to `.packwizignore` and
   `.gitignore`.

## Hand-made Cobblemon chapters: Noa3/FTB-Cobblemon-Quests
Source: https://github.com/Noa3/FTB-Cobblemon-Quests (MIT). Reviewed at commit `756cd1c` on 2026-12-20.
It has 5 chapters (Adventure, Catching, Battling, Progression, Utility) with about 160 quests, plus a
welcome quest. These chapters cover what advancements can't: catch/defeat/evolve counts, types,
shinies, Pokédex progress and trading. They also have item rewards.

**Requirement:** a mod that provides the `cobblemon_tasks:cobblemon_task` task type. Use
**Cobblemon Quests Reloaded** (Modrinth/CurseForge `cobblemon-quest-reloaded`). It's a maintained
fork of WinterWolfSV's Cobblemon Quests, licensed CC-BY-NC-4.0, with source at
https://github.com/Floye-hub/Cobblemon-Quests-Reloaded. Don't use the original.

| | Cobblemon Quests (original) | Reloaded (fork) |
|---|---|---|
| Latest NeoForge 1.21.1 | 1.2.0 (2025-11) | 2.0.2+1.8 (2026-10-12) |
| Cobblemon | `[1.7.0,)`, built before 1.8 | `[1.8.0,)`, built for 1.8 (pack runs 1.8.4) |
| Mod ID / task type | `cobblemon_quests` / `cobblemon_tasks:cobblemon_task` | the same, so it's a drop-in replacement, and the two can't be installed together |
| Extra actions | none | submit_pokemon, use_move, fishing, collect_egg, hatch_egg, mega_evolve, dynamax, terastallize, ultra_burst, use_z_move, raids (win/join/open pouch), **defeat_trainer** |
| Extra filters | none | moves, aspects, held_items, abilities, trainers, target_player, max_turns, raid_tiers |
| Built-in compat | none | Mega Showdown (in the pack) and RCT trainers (in the pack). Also Cobblemon Raid Dens, which isn't in the pack |

Both need FTB Quests `2101+` and Architectury `13+` (already in the pack), and both must be
installed on both sides. The Noa3 chapters already write the `raid_tiers` field, which only exists
in Reloaded, so they were probably written for the fork.

Reloaded's lack of a full regression test is a risk: it's a single maintainer's fork. Check that
it loads with Cobblemon 1.8.4 and FTB Quests 2101.1.42, and that a catch/defeat/RCT trainer quest
completes in-game.

**State of the repo:** it's a single commit, generated by Copilot, and there's no sign it was ever
loaded in-game. Problems found:
- **Adventure chapter is broken.** 16 "visit biome X" quests use `location` tasks at position
  `0,0,0` in dimension `"minecraft:"`, so they can't be completed. They need rewriting with FTB
  Quests `biome` / `structure` / `dimension` tasks.
- **Welcome quest is in the wrong place.** It's in `config/ftbquests/quests.snbt`, outside
  `quests/`, so it won't load. Every chapter's first quest depends on its ID (`0000000000000002`).
  The fix is to move it to `chapters/` and put its text in the lang file.
- **Unsupported Cobblemon actions.** About 8 tasks use actions that even Reloaded doesn't have:
  `battle_wild`, `breed`, `evolve_pokemon`, `heal`, `pc_store`, `use_rare_candy`. Remap them:
  - `breed` → `hatch_egg` / `collect_egg`
  - `evolve_pokemon` → `evolve`
  - `battle_wild` → `defeat`
  - `use_rare_candy` → an item task
  - `heal` and `pc_store`: remove.

  Also switch the `defeat_npc` quests to `defeat_trainer` so they count RCT trainers.
- **Old task fields.** Tasks use the singular fields (`action`, `pokemon`, `pokemon_type`, `region`,
  `biome`, `poke_ball_used`). Reloaded uses plural lists (`actions`, `pokemons`, `pokemon_types`, ...)
  but still knows the old names, so it probably migrates them on load. Verify, then save once
  in-game so the files are rewritten in the current format.
- **Mixed text storage.** `catching.snbt` has inline `title`/`description` *and* lang entries.
  The other chapters only use the lang file.
- **Old reward format.** Item rewards are written as `item: "cobblemon:poke_ball", count: N`.
  1.21 FTB Quests uses `item: {id, count}`. Verify they load. If they don't, convert them by script.
- **Missing chapter group.** Chapters reference group `0000000000000001`, but `chapter_groups.snbt`
  is empty. Point them at our Cobblemon group instead.
- **Rewards need balancing** against the pack economy (master ball, diamond/emerald blocks), and
  against Cobble Industries' own Cobblemon addons (Mega Showdown, RCT trainers, Colonies).

**How to integrate it:**
1. Copy the files in once. Don't add the repo as a submodule, because we'll diverge from it right
   away. Put them in `config/ftbquests/quests/chapters/cobblemon_*.snbt` and merge their lang keys
   into our `lang/en_us.snbt`. Keep their IDs. Our hashed IDs won't realistically collide with
   their sequential ones, and the generator's collision check guards against it anyway.
2. Fix the issues above, then load the pack in-game with `verify_on_load: true` and re-save from
   the editor.
3. These become *handwritten* chapters, so the generator never touches them, and its lang merge
   must keep their keys.
4. Deduplicate against the generated Cobblemon advancement chapter. Either drop that chapter, or
   keep it as an "Achievements" tab and remove overlapping quests here (e.g. first catch, first
   evolution).
5. Credit Noa3 and add the MIT notice in README.

Effort: about half a day including the in-game test. Most of it goes into the Adventure chapter
rewrite and the reward pass.

## Phases
1. **Spike (~2 h):** hand-write one chapter with 3 quests in a dev instance. Check:
   - That `{translation.key}` titles render translated.
   - That an advancement earned *before* the quest existed completes the quest. Existing worlds rely on
     this.
   - That team completion behaves as expected with FTB Teams.
   - That the reformatting FTB Quests does on save matches our serializer.
2. **Generator MVP (~0.5–1 day):** collect, filter, IDs, layout, emit, lang merge and report.
   Cover Create, MineColonies and Cobblemon only.
3. **Pilot in-game:** run `pack-serve`, then a test client and a dedicated server. Review layout
   readability, broken or unobtainable quests and log errors (`verify_on_load: true` while testing).
4. **Scale to the core set (~0.5 day):** extend `quests.config.json` to the groups above. Leave out
   Supplementaries, Quark and similar "feature-collection" mods unless curated down.
5. **Curate (ongoing):**
   - Exclusions from the report.
   - Positions via `--pull-positions`.
   - Descriptions for MineColonies and Create quests where the advancement text is too terse.
   - The handwritten Getting Started chapter.
6. **Docs:**
   - AGENTS.md: layout table, the `pack-quests` workflow, the "never edit gen_* in-game without
     pulling positions" rule.
   - README: a short player-facing note.

Total to a shippable first version is about 2–3 days of work. Most of it is phases 3–5.

## Maintenance after mod updates
`packwiz update` → refresh the input instance → `pack-quests` → read `build/quests-report.md` (new,
removed or renamed advancements) → `tools/refresh.sh` → commit. Removed advancements make their quests
disappear. Renamed ones need an `idAlias` to keep progress.

## Open questions
1. ~~Does FTB Quests 2101 render `{key}` titles as translatable?~~ No, but titles and icons come from
   the advancement automatically, and JSON `{"translate":"…"}` lines work for descriptions.
2. ~~Does an advancement earned before the quest existed complete the quest?~~ Yes. With an open
   dependency it waits until the dependency completes, then follows right away.
   See [ftb-quests-spike.md](ftb-quests-spike.md).
3. Which mods are in the first scope? Proposal: Industry, Colonies and Cobblemon groups first, with
   Exploration, Magic and Vanilla after the pilot.
4. Should rewards be auto-claimed? Are XP amounts OK?
5. ~~Should hidden advancements be included as secret quests or excluded?~~ Secret quests
   (`invisible: true`), decided 2026-12-22.
6. Should the generated chapters sit alongside a progression chapter that's designed by hand, or is
   the advancement-based book the whole quest book?
7. For the Noa3 Cobblemon chapters: replace the generated Cobblemon advancement chapter, or keep both?
   Do the rewards stay as they are, or get rebalanced?
8. **Stargate Mobs (blocker).** Its installer resets the book title to "All The Mods 10" on every
   startup (spike round 2). **Decision (2026-12-20): accept it for now** and build the generator
   anyway. Revisit before the quest book ships to players: pin a version from before the
   installer, drop the mod, or get an upstream fix.
