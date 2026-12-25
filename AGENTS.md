# AGENTS.md

Guide for coding agents working on this repo. `CLAUDE.md` is a symlink to this file.

**Keep this file up to date.** If you change the repo layout, tooling, workflows, conventions or
anything else described here, update AGENTS.md in the same change. The same goes for `README.md`,
which is the player- and admin-facing doc.

## What this is
**Cobble Industries – Colonies**: a NeoForge modpack for Minecraft **1.21.1** (NeoForge version is in
`pack.toml`). It has about 280 mods built around Cobblemon, Create and MineColonies. It's managed with
**packwiz**. This isn't a code project: most of the repo is packwiz metadata, mod configs, KubeJS
scripts and datapacks, plus a few shell/Node build scripts.

Players install it via a Prism instance (it auto-updates from the `release` branch, or from `latest` for testers, through
packwiz-installer) or a CurseForge zip. Servers run it with Docker (`itzg/minecraft-server`,
`PACKWIZ_URL`).

## Layout
| Path | What | Shipped? |
|---|---|---|
| `pack.toml` | pack name, version, MC/NeoForge versions, index hash | yes (root) |
| `index.toml` | packwiz file index. **Generated, never edit by hand** | yes |
| `mods/*.pw.toml` | one metadata file per mod (~259 CurseForge, ~20 Modrinth). One bundled jar: `Modern and Modular 1.21_custom.jar` | yes |
| `resourcepacks/`, `shaderpacks/`, `datapacks/` | `.pw.toml` downloads plus a few bundled zips/txts | yes |
| `datapacks/zzz_cobble_industries_custom_datapack.zip` | pack-specific datapack (e.g. legendaries spawn on Northstar planets) | yes |
| `config/` | mod configs | yes |
| `kubejs/` | KubeJS scripts (`server_scripts/`: recipe removals, uranium/thorium unification; `client_scripts/`: ponders) | yes |
| `config/ftbquests/quests/` | FTB Quests book. `chapters/gen_*.snbt` are **generated** (see *Quest book*), the rest is hand-written | yes |
| `MODS.md` | generated mod list (name, side, source link, file). **Never edit by hand** | no |
| `plans/` | design/implementation plans for larger initiatives (markdown) | no |
| `tools/` | `refresh.sh`, `mark-preserve.mjs`, `mods-list.sh`, `release.sh`, `changelog.sh`; `quests/` (quest generator, its config and overrides, the FTB Quests spike) | no |
| `prism/build-instance.sh` | builds the Prism instance zip | no |
| `server/docker-compose.yml` | server setup. `server/data/` and `server/.env` are gitignored runtime data | no |
| `.github/workflows/release.yml` | tag-triggered release | no |
| `devenv.nix` | dev shell with packwiz, node, jdk21, and `pack-*` helper scripts | no |
| `build/`, `/*.zip` | local build outputs (gitignored) | no |

"Shipped" means it's in the packwiz index. Non-shipped paths are excluded in **`.packwizignore`**. Any
new repo-only file or dir (docs, scripts, logs) **must be added to `.packwizignore`**, or it ends up in
players' instances.

## Tooling
Enter the dev shell with `devenv shell` (or direnv). Helper scripts, all run from the repo root:
- `pack-refresh`: same as `tools/refresh.sh`
- `pack-check`: fails if `index.toml`/`pack.toml`/`MODS.md` are stale (the same check CI runs)
- `pack-build`: builds both zips into `build/`. `pack-cf` / `pack-prism` build them one at a time
- `pack-changelog <from> [to]`: mod changelog between refs
- `pack-serve`: serves the pack at `http://localhost:8080/pack.toml` for test installs
- `pack-quests --instance <minecraft dir>`: regenerates the `gen_*` quest chapters (see *Quest book*)
- `devenv test`: `pack-check` plus `bash -n` on the shell scripts and `node --check` on the quest generator

## Rules for changes
- **After every change to shipped files, run `tools/refresh.sh`. Never run plain `packwiz refresh`.**
  It refreshes the index, sets `preserve = true` on player-facing client configs
  (patterns in `tools/mark-preserve.mjs`), re-hashes the index into `pack.toml`, regenerates `MODS.md` (`tools/mods-list.sh`), and fails if an indexed
  file is gitignored (CI builds from a clean checkout). Commit `index.toml`, `pack.toml` and `MODS.md`
  along with the change.
- **Adding mods:** `packwiz curseforge add <slug|url>` or `packwiz modrinth add <slug>`. packwiz may
  add or update dependencies, so check `jj diff` and report what changed.
- **Updating mods:** follow *Updating mods* in `README.md` (`packwiz update <name>|--all`, refresh,
  review the diff, `packwiz pin` to hold a mod back). When pinning, add a `# PINNED at <ver>: <reason>`
  comment (plus when to unpin) at the top of the `.pw.toml`. `packwiz unpin` drops comments, which is fine.
- **Sides:** client-only mods (shaders, minimap UI, sodium etc.) need `side = "client"`, and server-only
  mods (e.g. BlueMap) need `side = "server"`, so neither side installs files it can't use. Check the
  side of every mod you add.
- **Optional mods** use an `[option]` table in the `.pw.toml` (e.g. `metal-upscaler`). packwiz-installer on a
  headless server uses the option's default, so a mod that must always be on the server but opt-in for
  clients needs two metafiles for the same jar: `side = "server"` without option plus `side = "client"`
  with `[option]` (see `worldedit-server.pw.toml` / `worldedit.pw.toml`). Update both together. A metafile
  whose name isn't the CurseForge slug needs a `# slug: <slug>` comment for the `MODS.md` link; check that
  comments survived after `packwiz update`.
- **Manual downloads:** CurseForge blocks third-party download of some files. SmallColonies and
  Create Aeronautics: Shield Generators are installed by hand for Prism and the server (see README; keep
  the README links/curl lines and the install note in `.github/workflows/release.yml` in sync with their
  versions). `mode = "metadata:curseforge"` does **not** mean downloads are allowed; it's the mode of every
  CurseForge mod. Check before adding a CurseForge-only mod: packwiz-installer (headless, e.g. against
  `pack-serve`) resolves all CurseForge metadata before downloading and lists every blocked file.
  Mention it if you hit a similar mod. If such a
  mod is also on Modrinth, add it from Modrinth instead. Most of the ~20 Modrinth mods are there for this
  reason, so don't switch them to CurseForge without checking. The CurseForge zip embeds them as jars
  in `overrides/`, which is why Prism shows a "not available on Modrinth or CurseForge" warning on import.
- **Preserved configs:** files matched by `mark-preserve.mjs` are installed once and never overwritten.
  Changing their defaults only reaches new installs. To force a change, drop the file from the
  patterns for one release, then tell the user.
- **Gameplay vs client configs:** server/common configs are pack-controlled. Client configs belong
  to the player once installed.
- **KubeJS:** recipe edits go in `kubejs/server_scripts/` (`ServerEvents.recipes`). Item IDs must match
  the installed mod versions.
- **Quest book:** `config/ftbquests/quests/chapters/gen_*.snbt` are generated from mod advancements by
  `tools/quests/adv-to-quests.mjs` (`pack-quests --instance <minecraft dir of an up-to-date instance>`).
  Never edit them by hand or in-game without pulling the changes back: curation goes into
  `tools/quests/quests.config.json` (which tabs become chapters, XP; all generated chapters go into the "Advancements" group).
  A chapter takes one tab (`root`) or merges several (`roots`, stacked and wrapped into columns
  after `wrapRows` rows); its ID comes from the first root, so only append to `roots` and
  `tools/quests/overrides.json` (per advancement: `exclude`, `secret` (hidden advancements become
  invisible-until-completed quests by default), `x`/`y`,
  `shape`, `size`, `xp`, `desc`, `idAlias`). Quests moved in the in-game editor are kept with
  `pack-quests --instance … --pull-positions`. The generator owns only its own IDs in
  `lang/en_us.snbt` and `chapter_groups.snbt`, so hand-written chapters and keys survive. Read
  `build/quests-report.md` after every run, and re-run after mod updates. FTB Quests IDs must start
  with hex digit 0–7. The design and spike results are in `plans/advancements-to-ftb-quests.md`.
- **Generated/runtime files** (JEI world data, spark tmp, `*.bak`, structurify backups,
  `config/almostunified/debug.json`) are listed in `.packwizignore` and must not be shipped. Add new junk
  patterns there.
- Language: **English** for comments, commit messages and docs.
- Don't edit `index.toml` by hand, and don't touch `server/data/`, `server/.env` or `.devenv/`.

## Version control
- The repo is **jj colocated with git**. Use `jj` for commits and bookmarks (`jj diff`, `jj status`,
  `jj commit -m`, `jj describe`). Use git only for tags and read-only commands.
- Agents **may commit locally** but must **not push, move the `main`/`release` bookmarks on the remote,
  or create/push tags** without the user's explicit OK.
- Commit messages are short and lowercase in imperative mood, e.g. `fix prism export` or `release v0.58.5`.

## Releasing (needs the user's OK for the push/tag steps)
```sh
tools/release.sh 0.58.6                 # sets pack.toml version and refreshes the index
jj commit -m "release v0.58.6"
jj bookmark set main -r @- && jj git push
git tag v0.58.6 main && git push origin v0.58.6
```
Pushing tag `vX.Y.Z` runs the Release workflow. It checks that the tag matches `pack.toml` and that the
index is fresh, builds the CurseForge and Prism zips, creates a GitHub release with notes and a
changelog, and force-moves the `release` branch to the tag. `vX.Y.Z-suffix` tags are pre-releases
that pin their Prism zip to the tag and don't move `release`. Every tag that is the highest version
(pre-releases included) force-moves the `latest` branch, and each release also ships a
`-prism-latest.zip` whose "Cobble Industries (Latest)" instance follows `latest`. The `PACKWIZ_REV` in the workflow
should stay in sync with the packwiz version in devenv's nixpkgs.

## Verifying
There are no unit tests. Before you finish a change:
1. Run `tools/refresh.sh` (or `pack-check`). It must succeed and leave no unexpected diff.
2. If you edited shell scripts, run `bash -n tools/*.sh prism/build-instance.sh`.
3. For mod/config changes, the real test is launching the client or server. Say that you couldn't
   do it and what the user should check (e.g. crash on startup, missing dependency, side mismatch).
   Logs the user drops in the repo root (`/*.log`) are gitignored scratch files. Don't commit
   them.
