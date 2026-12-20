# Plan: adopt ideas from Stargate: ReLeveled

Status: **draft, not started**. Last updated 2026-12-20.

## Background
[Stargate: ReLeveled](https://github.com/RedAngel121/Stargate-ReLeveled/tree/1.21.1) is another
packwiz-managed NeoForge 1.21.1 pack with about 290 mods (version 2.0.6.1, NeoForge 21.1.265). It
shares 83 mods with us, including Stargate Journey, FTB Chunks/Quests/Teams and KubeJS. Reviewed at
the commit of 2026-11-10.

The repo has **no LICENSE file**, which means all rights reserved by default. Ideas, mod choices and
config values are fine to adopt. Copying files verbatim (the KubeJS script in item 1 in particular)
needs the author's OK or a rewrite of our own, and gets credited in the README.

Quests are out of scope for this plan. They are handled in `plans/advancements-to-ftb-quests.md`.

## Where we're already ahead
No action needed. These are here so nobody "fixes" them to match ReLeveled:
- **Sides:** all 290 of their mods are `side = "both"`, and their server files are cleaned by hand. We
  set client and server sides per mod.
- **Tooling:** they have no CI freshness check, no generated mod list, no `preserve` handling for
  client configs and an almost empty `.packwizignore`.
- **Performance mods:** we also ship Lithium, C2ME, ImmediatelyFast and MemoryMod, which they don't
  have. The shared ones are ModernFix, FerriteCore, Sodium, Entity Culling, Clumps, Spark, Distant
  Horizons and Staaaaaaaaaaaack.
- **Stargate Journey version:** we're on 0.6.55, they're on 0.6.52.

## Items

### 1. Stargate Journey + FTB Chunks protection (priority: high)
**Problem:** all `protected_*` permissions in our `config/sgjourney-common.toml` are 0 and
`protected_inventory_access = true`. Inside an FTB Chunks claim, visitors either can't use a DHD at all
or can take its crystals, depending on the claim's interact setting.

**Their solution:** `kubejs/server_scripts/sgj_ftb_inv_protection.js` (about 150 lines) hooks
`BlockEvents.rightClicked` on DHDs and the Goa'uld ring panel and works like this:
- It reads the claim's `BLOCK_INTERACT_MODE` through `FTBChunksAPI`. Players with bypass protection
  and unclaimed chunks always get access.
- On a DHD, a non-sneaking click on the top face (the dialing UI) is always allowed. Any other click
  (the crystal inventory) is cancelled without access, with FTB's own "action prevented" toast and its
  2 s cooldown (`PlayerNotifier.notifyWithCooldown`).
- On the ring panel, the normal menu opens. One tick later it's swapped for Stargate Journey's built-in
  `RingPanelMenu$Protected` (controls only).
- It fails open (allows the action) if an API call throws.

**Steps:**
- Write our own version for our mod versions (Stargate Journey 0.6.55 and our FTB Chunks). Check that
  `net.povstalec.sgjourney.common.menu.RingPanelMenu$Protected`, `NetworkUtils.openMenu` and the FTB
  classes still exist under the same names.
- Update the DHD list for our mods. They include `moregate:cameleon_dhd`, and we don't have MoreGate.
- Test on a server with two players: dial from a foreign claim (should work), open the crystal slots
  (should be blocked), ring panel controls (should work, no inventory).

**Risk:** it calls internal classes of both mods, so it may break silently on updates (failing open).
Recheck after every Stargate Journey or FTB Chunks update.

### 2. Protect naturally generated Stargates (priority: medium)
Their `sgjourney-common.toml` choices that are worth considering:
- `protected_blocks_ignore_explosions = true`: generated gates and DHDs survive explosions.
- `protected_stargate_permissions = 4`, `protected_dhd_permissions = 4`,
  `protected_zpm_hub_permissions = 4`: only ops can break protected (generated) blocks.
- `protected_inventory_access = false`: protected DHD crystals can't be taken. Decide this together
  with item 1.

**Decision needed:** whether world gates should be indestructible for normal players. Our energy
values were rebalanced in v0.59.4. This item touches only the permission section, not the energy
values.

### 3. Pin Stargate structures to dimensions (priority: low, only if needed)
They use **Dimensional Structure Restrict** (`config/dimstructrestrict.json`) to whitelist each gate
structure for specific dimensions. They also turned on `common_stargate_generation`, `primary_stargate`
and `randomize_addresses`, with their own structure sets.

**For us:** only worth it if gates show up in the wrong dimensions, e.g. on Northstar planets or in
dimension mods. Check in a test world first. Don't copy their generation settings blindly, because they
belong to their custom structures.

### 4. Server-side performance mods (priority: medium)
| Mod | Effect | Recommendation |
|---|---|---|
| **Let Me Despawn** | Mobs that picked up items can despawn again, so they don't pile up | Add. Cheap win for the server's entity count |
| **Alternate Current** | Much faster redstone dust updates | Add if testing shows no conflict with Lithium/C2ME |
| **AI Improvements** | Removes or simplifies costly vanilla mob AI goals | Test with Cobblemon and MineColonies mobs first. Skip if it causes odd behaviour |
| **In Control!** | Spawn rules, e.g. their cap of 2 Enderman Overhaul mobs per player | Only if Spark shows a modded mob flooding the server |

All of these change game logic, so they get `side = "both"`. Check each one on CurseForge/Modrinth for
the right side before adding it. Measure with Spark before and after.

### 5. Distant Horizons worldgen in singleplayer (priority: low)
They set `chunkGeneratorMode = "PRE_EXISTING_ONLY"`, and we have `"FEATURES"`. With `FEATURES`, DH runs
real worldgen (all our structure and spawn mods) for distant terrain in singleplayer, which costs a
lot of CPU. On our server it doesn't matter, because DH is client-only.

**Trade-off:** `PRE_EXISTING_ONLY` makes singleplayer much lighter, but LODs only show where the world
has already been generated. `config/DistantHorizons.toml` is preserved (`tools/mark-preserve.mjs`), so
a change only reaches new installs. Mention it in the README as a tip in either case.

### 6. Scheduled server restart (priority: low)
They use **Auto Restart** (a daily restart at 07:00 with warnings at 5m, 1m, 5s…1s). Our Docker setup
only restarts after a crash or OOM. Two options:
- Add the mod (server-only, `side = "server"`). The restart works because the container has
  `restart: unless-stopped`.
- Or skip the mod and schedule `docker compose restart` on the host with an RCON warning beforehand.
  That keeps the pack smaller.

Recommendation: the host-side option. Document it in the README.

### 7. Version mismatch check (priority: low)
**Better Compatibility Checker** shows the pack name and version in the server list and flags clients
on a different version. Prism users auto-update, but CurseForge-zip users don't, so it would help them.

Catch: the config holds `modpackVersion`. `tools/release.sh` would have to write it into
`config/bcc-common.toml` on every release (they keep a manual TODO for this). Only worth it if the
release script does it automatically.

### 8. JEI info pages for pack-specific behaviour (priority: low)
`RecipeViewerEvents.addInformation` (KubeJS client script, their `jei_hints.js`) adds text to an item's
info tab in JEI. Candidates for us:
- uranium/thorium unification (`kubejs/server_scripts/uranium_replace.js`, `thorium_replace.js`)
- items blocked in `item_blacklist.js`, with the reason
- legendaries spawning on Northstar planets (the custom datapack)

Check that the KubeJS version we ship has this event under this name.

### 9. Preset server in the multiplayer list (priority: low)
They ship `servers.dat`, so their server already shows up in the multiplayer list. We could do the
same:
- Add `servers.dat` to the patterns in `tools/mark-preserve.mjs`, so it's installed once and never
  overwrites players' own server lists.
- It's a binary NBT file, so generate it once in-game and commit it.
- Only makes sense if there's a public or community server address to put in it.

### 10. Cosmetic (priority: optional)
- **Stargate Early Loading** / **FancyMenu**: a loading screen and main menu with the pack's logo.
  It needs logo art.

## Suggested order
1. Items 1 + 2 together (Stargate protection), as one beta.
2. Item 4 (Let Me Despawn, then Alternate Current), with Spark comparisons.
3. The rest as time allows. Items 3, 5 and 7 only once there's a concrete need.

## Verification
- `tools/refresh.sh` after every shipped change. `bash -n` if `tools/release.sh` changes (item 7).
- Items 1–3 need a server test with at least two players in different FTB teams.
- Items 4–6 need a server start test and a Spark profile before and after.
