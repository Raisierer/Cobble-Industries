# Cobble Industries – Colonies

**Catch Pokémon, build factories and airships, and grow a MineColonies town.**

A NeoForge modpack for **Minecraft 1.21.1** (NeoForge 21.1.265) with about 280 mods, built around
[Cobblemon](https://modrinth.com/mod/cobblemon), [Create](https://modrinth.com/mod/create) and
[MineColonies](https://www.curseforge.com/minecraft/mc-mods/minecolonies). It's managed with
[packwiz](https://packwiz.infra.link/), so Prism instances and servers update themselves from this repo.

## What's inside

| | Highlights |
|---|---|
| **Cobblemon** | Mega Showdown, Ultra-Beasts, Radical Cobblemon Trainers, Legendary Monuments, Monuments of Hoenn, Fight or Flight, Cobblemon Colonies, Create × Cobblemon integrations, Complete Cobblemon Collection & Expanded Spawns |
| **Create** | Aeronautics (airships, hot air balloons, propellers) via Sable, Steam 'n' Rails, Train Parts, Create Big Cannons, TFMG, Diesel Generators, New Age, Nuclear, Power Grid, Northstar (space travel), Numismatics, Enchantment Industry, Deco & Copycats+ |
| **MineColonies** | Style packs (Byzantine, Rustic, Stylecolonies, SmallColonies), AE2Colonies, MineColonies × Create, ComputerCraft integration, Custom Raids |
| **Tech & storage** | Applied Energistics 2, CC: Tweaked, Sophisticated Backpacks & Storage, Stargate Journey |
| **Magic & combat** | Iron's Spells 'n Spellbooks with addons, Better Combat, Apothic Attributes |
| **Exploration** | Twilight Forest, The Aether, Alex's Caves, Bumblezone, BetterEnd/BetterNether, Cataclysm, Mowzie's Mobs, Bosses' Rise, Terralith, Tectonic, Biomes O' Plenty, YUNG's, Integrated Dungeons & Structures, Lootr |
| **Quality of life** | JEI (+ JER, JEP, WorldGen), Jade, JourneyMap, FTB Chunks & Teams, Ping Wheel, Corpse, Quark, Supplementaries |
| **Client** | Sodium, Iris with Complementary Unbound + Euphoria Patches, Distant Horizons, Sound Physics Remastered, Fusion connected textures |

The full list with sides and download links is in [`MODS.md`](MODS.md).

### Pack-specific tweaks
- **Legendary Pokémon spawn on Northstar planets and moons.** Mewtwo, Rayquaza, Deoxys and others need a rocket to find. See `datapacks/zzz_cobble_industries_custom_datapack.zip`.
- **Unified radioactive materials:** Alex's Caves uranium becomes Create Nuclear raw uranium, and Create New Age thorium becomes Create Nuclear thorium dust (`kubejs/server_scripts/`).
- **Removed recipes:** the Diesel Generators pumpjack and oil scanner, and Iron's Spells portal frames (`kubejs/server_scripts/item_blacklist.js`).
- **Ores and materials** are unified with Almost Unified.

## Installing

Download the files from the [latest release](https://github.com/Raisierer/Cobble-Industries/releases/latest).

### Prism Launcher (recommended)
1. **Add Instance → Import**, then select `Cobble-Industries-<version>-prism.zip`.
2. **Before the first launch:** download these two jars from CurseForge and put them into `.minecraft/mods/` (right-click the instance and choose **Folder** to find it). CurseForge doesn't allow them to be downloaded automatically.
   - [SmallColonies for MineColonies](https://www.curseforge.com/minecraft/mc-mods/smallcolonies/files/7881682) (`smallcolonies 1.21.1 v1.8.jar`)
   - [Create Aeronautics: Shield Generators](https://www.curseforge.com/minecraft/mc-mods/create-aeronautics-shield-generator-force-field/files/8427886) (`shield_generators-1.4.0.jar`)
3. Launch the instance. A small installer window downloads the mods, which takes a few minutes the first time.

After that, **the instance updates itself on every launch** to the newest stable release. Your settings are kept: `options.txt`, keybinds, client-side mod configs and shader settings are installed once and never overwritten. Server and gameplay configs follow the pack.

**Testers:** every release also has a `Cobble-Industries-<version>-prism-latest.zip`. It creates a separate instance, *Cobble Industries (Latest)*, that updates to the newest version on every launch, **pre-releases included** (it follows the `latest` branch). Set it up the same way, including SmallColonies. Betas can break worlds, so don't use the Latest instance for worlds you care about.

The installer asks whether you want **Metal Upscaler** (DLSS/FSR/MetalFX upscaling). It's optional and off by default. If you want it, download the jar from [CurseForge](https://www.curseforge.com/minecraft/mc-mods/metal-upscaler) and put it into `mods/` the same way.

It also asks about **WorldEdit**, which is optional and off by default. You only need it for singleplayer worlds; the server always has it. WorldEdit uses several GB of extra memory when a world loads, and with the default 12 GB a singleplayer world can hang while loading. If you turn it on, raise the instance's maximum memory (*Edit → Settings → Java*) to at least 16 GB.

### Prism Launcher with the CurseForge zip
Use this if you'd rather not download blocked mods such as SmallColonies by hand.

1. **Add Instance → Import**, then select `Cobble-Industries-<version>-curseforge.zip`.
2. Prism warns that the pack *contains mods that are not available on Modrinth or CurseForge*. This is expected. Those are the Modrinth-only mods (and one bundled jar), which are packed into the zip because a CurseForge manifest can only reference CurseForge files. Tick **I trust this modpack** and continue.
3. For mods that CurseForge doesn't allow to be downloaded automatically, Prism opens a list of download links. Open each link, download the file, and Prism picks it up from your Downloads folder.

This instance doesn't update itself. For each new release, import the new zip as a new instance and copy your worlds (`saves/`) over.

### CurseForge app
**Create Custom Profile → Import**, then select `Cobble-Industries-<version>-curseforge.zip`. CurseForge downloads every mod itself, including SmallColonies.

This profile doesn't update itself. For each new release, import the new zip. Importing resets the pack's config files, but keeps `options.txt` and keybinds.

## Performance tips
- **RAM:** give the game **8–12 GB**. The Prism instance is preset to 4–12 GB. Less than 8 GB causes stutters, and more than 12 GB rarely helps.
- **Shaders** (Complementary + Euphoria) cost the most performance. Turn them off with **K** or under *Options → Video Settings → Shader Packs*.
- **Distant Horizons** renders far terrain. If FPS is low, lower its quality or render distance in the DH settings (the button in *Video Settings*). The server sends the terrain data, so you don't have to explore an area first to see it.
- Keep the normal **render distance at 8–12** and let Distant Horizons draw everything beyond that.
- **Dynamic FPS** lowers the frame rate while the game is in the background, so tabbing out is fine.
- If memory use keeps growing, `/spark` and `F3` help find the cause. Restarting the game also helps.

## Known issues
- **SmallColonies and Shield Generators must be downloaded by hand** for Prism and the server (see above). Without them, the installer stops with an error before Minecraft starts. When one of them gets a new version, the release notes say so and the new jar has to be downloaded again.
- **Right after a release**, the first launch can fail with a hash error for up to about 5 minutes while GitHub's CDN catches up. Launch again a few minutes later.
- **The CurseForge app doesn't update itself.** Use Prism if you want automatic updates.
- **Harmless log noise:** you may see warnings about unknown structures, refmaps or a lectern mixin conflict (Amendments vs Iron's Spells) in the log. You can ignore them.

---

## Running a server

`server/docker-compose.yml` runs the pack using [itzg/minecraft-server](https://docker-minecraft-server.readthedocs.io/). On every start the container syncs server-side mods and configs from the release you choose and skips client-only mods.

```sh
cd server
cp .env.example .env    # set PACK_VERSION, NEOFORGE_VERSION, RCON_PASSWORD
docker compose up -d
docker compose logs -f
```

| `.env` variable | Meaning |
|---|---|
| `PACK_VERSION` | Release tag such as `v0.58.0`, pinned and reproducible. `release` follows the latest stable release, `latest` follows the newest tag including pre-releases, and `main` tracks development. |
| `NEOFORGE_VERSION` | Must match the release. Each release's notes list both values. |
| `RCON_PASSWORD` | Required. Use it for console access with `docker exec -it cobble-industries rcon-cli`. |
| `GAME_PORT` / `LOD_PORT` | Default `25565` / `25566`. Keep host and container ports identical, because Chunksmith tells clients its LOD port. |
| `MEMORY` | Default `12G`. |

**Updating the server:** set the new `PACK_VERSION` and `NEOFORGE_VERSION` in `.env`, then run `docker compose up -d`.

**SmallColonies** and **Shield Generators** must also be placed by hand in `server/data/mods/`. From the `server/` directory:

```sh
curl -fL -o "data/mods/smallcolonies 1.21.1 v1.8.jar" "https://edge.forgecdn.net/files/7881/682/smallcolonies%201.21.1%20v1.8.jar"
curl -fL -o data/mods/shield_generators-1.4.0.jar https://edge.forgecdn.net/files/8427/886/shield_generators-1.4.0.jar
```

The URL pattern is `https://edge.forgecdn.net/files/<first 4 digits of the file ID>/<rest>/<file name>`, with the file ID taken from the mod's `.pw.toml`.

### Web map (BlueMap)
BlueMap is a server-only mod, so players don't download it. The server-only **BlueChunks** addon shows FTB Chunks claims (per team/player) as a marker layer on the map. After the first start:
1. In `server/data/config/bluemap/core.conf` set `accept-download: true` (BlueMap downloads the vanilla client jar for textures; this accepts Mojang's EULA). This file isn't part of the pack, so packwiz never overwrites your edits.
2. Restart (`docker compose restart`) or run `bluemap reload` in the console. Rendering starts on its own; check progress with `/bluemap`.
3. Open `http://<server>:8100`. The port is bound to `127.0.0.1` by default so you can put a reverse proxy (Caddy, nginx) with HTTPS in front. To expose it directly instead, set `BLUEMAP_BIND=0.0.0.0` in `.env`.

Map configs (one per dimension) are in `server/data/config/bluemap/maps/`, rendered tiles in `server/data/bluemap/`. A full render of a large world takes a while and uses CPU; `/bluemap freeze <map>` pauses a map.

### Backups
The optional `backup` service ([itzg/mc-backup](https://github.com/itzg/docker-mc-backup)) backs up `server/data` with [restic](https://restic.net/) to any S3-compatible object store. Backups are incremental, deduplicated and encrypted. During each backup it turns off saving through RCON (`save-off`, `save-all`) and turns it back on afterwards.

1. Fill in the backup block in `.env` (see `.env.example`). `RESTIC_PASSWORD` encrypts the backups: without it they can't be restored, so keep a copy somewhere other than the server.
2. Initialize the repository once, then start the service:
   ```sh
   docker compose run --rm --entrypoint restic backup init
   docker compose up -d
   docker compose run --rm --entrypoint restic backup snapshots   # list backups
   ```
3. **Restore:**
   ```sh
   docker compose stop mc
   docker compose run --rm -v "$PWD/restore:/restore" --entrypoint restic backup restore latest --target /restore
   # copy restore/data/world (and anything else you need) back into data/, then: docker compose up -d
   ```

Jars, libraries, logs, heap dumps and BlueMap tiles are excluded, because they come back from the pack or can be regenerated.

**Protecting the backups:** if the server is compromised, its S3 key can be used to delete the backups. Use a dedicated bucket and a key that can only reach that bucket. If your provider supports it, create the bucket with **object lock** (it usually can't be turned on later) and set a default retention, for example 30 days. Start with *governance* mode, then switch to *compliance* once a test restore has worked. Deletes then only create delete markers, and locked versions can't be removed until the retention ends. Add a lifecycle rule that expires *non-current* versions a few days after the retention period, otherwise pruned data is kept forever. Don't add an expiration rule for *current* objects: it would break the restic repository.

**Importing a world on first start:** set `WORLD` on the `mc` service to the URL of a world `.zip`/`.tar.gz` (or a path mounted into the container). It's only used if `data/world` doesn't exist yet. See [World data](https://docker-minecraft-server.readthedocs.io/en/latest/misc/world-data/).

---

## Maintaining the pack

You need [packwiz](https://packwiz.infra.link/). It's included in the devenv shell (`devenv shell`).

### Repository layout
| Path | Contents |
|---|---|
| `pack.toml`, `index.toml` | packwiz pack definition and file index (generated, don't edit `index.toml` by hand) |
| `mods/`, `resourcepacks/`, `shaderpacks/`, `datapacks/` | one `.pw.toml` per downloaded file, plus a few bundled files |
| `config/`, `kubejs/` | configs and scripts shipped to players and the server |
| `MODS.md` | generated mod list (not shipped) |
| `tools/` | maintenance scripts (not shipped) |
| `prism/` | Prism instance builder (not shipped) |
| `server/` | Docker Compose server setup (not shipped) |
| `.github/workflows/release.yml` | release automation |

### Day to day
- **Add a mod:** `packwiz modrinth add <slug>` or `packwiz curseforge add <slug>`. packwiz may pull in or update dependencies, so check `git diff` before committing.
- **Set sides:** client-only mods need `side = "client"` in their `.pw.toml`, so the server never installs them.
- **After any change, run `tools/refresh.sh` instead of `packwiz refresh`.** It also marks player-facing client configs with `preserve = true`, which means "install once, never overwrite". The patterns are in `tools/mark-preserve.mjs`. It also regenerates `MODS.md`.
- **Changing a preserved default:** players who already have the file keep their version. To force a change, temporarily remove the file from the preserve patterns for one release.
- **Local junk** (JEI world data, caches, backups) is excluded in `.packwizignore`.

### Updating mods
```sh
jj new main                             # start from a clean change on top of main
packwiz update create                   # one mod (name = .pw.toml file name without extension)
packwiz update --all                    # or everything; packwiz lists the updates and asks first
tools/refresh.sh                        # refresh index + pack.toml, regenerate MODS.md
jj diff --stat                          # review: which .pw.toml files changed, any new dependencies?
jj commit -m "update mods"
pack-changelog main HEAD                # mod changelog for the commit (HEAD = the commit just made)
```
1. **Update in small batches.** Large addon families (Create, Cobblemon, MineColonies, Iron's Spells) usually have to move together. Update the core mod together with its addons, not on its own.
2. **Check every changed mod** for Minecraft `1.21.1` / NeoForge in its file name. Updates can also add new dependencies; check the side of each new `.pw.toml` (see *Set sides* above).
3. **Hold a mod back** if the new version breaks something: `packwiz pin <name>` makes `update --all` skip it, and `packwiz unpin <name>` releases it again. To roll back, restore the old `.pw.toml` with `jj restore --from main mods/<name>.pw.toml` and run `tools/refresh.sh`.
4. **Fix what depends on item IDs:** KubeJS scripts in `kubejs/server_scripts/` and Almost Unified configs can break when a mod renames or removes items.
5. **Test before releasing:** run `pack-serve` and install from `http://localhost:8080/pack.toml` (or build zips with `pack-build`), then start both the client and a server. Look for crashes, missing dependencies and side mismatches in the logs. A pre-release tag (`vX.Y.Z-beta.N`, see below) lets others test without moving `release`.
6. **Mods packwiz can't update:** the bundled `Modern and Modular 1.21_custom.jar` has to be replaced by hand. SmallColonies (manual download, see above) needs a note in the release so players and the server owner swap the jar.
7. Release as usual (below).

### Releasing
```sh
tools/release.sh 0.58.0                 # sets pack.toml version, refreshes the index
jj commit -m "release v0.58.0"          # or git commit
jj bookmark set main -r @- && jj git push
git tag v0.58.0 main && git push origin v0.58.0
```
Pushing a `vX.Y.Z` tag runs the **Release** workflow, which:
1. checks that the tag matches `pack.toml` and that `index.toml` is up to date;
2. builds the CurseForge zip (`packwiz curseforge export`) and two Prism zips (`prism/build-instance.sh`): one for the release and a `-prism-latest` zip whose instance follows the `latest` branch;
3. creates the GitHub release with install notes, the server `.env` values and a mod changelog (stable releases: since the previous stable release, ignoring pre-releases; pre-releases: since the previous tag);
4. moves the `release` branch to the tag. Prism instances and servers using `PACK_VERSION=release` then pick it up;
5. moves the `latest` branch to the tag on every tag, pre-releases included, as long as it's the highest version. Latest instances pick it up.

Tags with a suffix, such as `v0.58.0-beta.1`, become **pre-releases**. They don't move `release`, and their regular Prism zip stays pinned to that tag, which makes them useful for testing. They do move `latest`.

## Credits
All mods, resource packs and shaders belong to their respective authors and are downloaded from Modrinth and CurseForge under their own licenses.
