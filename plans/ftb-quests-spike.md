# Spike: FTB Quests advancement tasks

Phase 1 of [advancements-to-ftb-quests.md](advancements-to-ftb-quests.md). It's a throwaway test book
used to answer the open questions before the generator gets built.

Test setup: the Prism instance `CobblemonIndustries (test)` (FTB Quests 2101.1.42), using a copy of
the world `Güntherhausen`.

```sh
MC="/path/to/instance/minecraft"
tools/quests/spike/install.sh "$MC"          # backs up the current book, installs the spike book
tools/quests/spike/collect.sh "$MC" <label>  # copies the book to build/spike-<label>/ and diffs it
```

When you're done, delete `$MC/config/ftbquests/quests` and rename the newest
`quests.spike-backup-*` back to `quests`.

---

## Round 1 (2026-12-20): results

The book had 4 quests: `create:root` (earned before), `create:andesite_alloy` (no title or icon
set), `minecraft:story/root` (`{key}` title, auto-claimed XP) and `minecraft:story/lava_bucket`
(earned before, depends on the gear quest, mixed and JSON description).

### Main finding: IDs must be ≤ `7FFFFFFFFFFFFFFF`
FTB Quests reads IDs as **signed** 64-bit numbers. Every ID whose first hex digit was 8–F got
**replaced by a random ID at load**, and the file was rewritten. Every ID starting with 0–7 survived.
The IDs that were replaced:
- Quests: `C36E…` (create:root) and `F38A…` (lava_bucket).
- Tasks: `F0AE…`, `ED65…` and `CA2F…`.
- Reward: `804C…`.
- Chapter group: `95C7…`.

Side effects of the replacement:
- The chapter lost its group, and an empty new group was created.
- The andesite quest lost its dependency.
- The lang keys of the two replaced quests became orphans, so they had no title or description
  from the lang file.

The Stargate chapter and the 9,000 foreign keys only use IDs starting with 0–7. **The generator must
mask the top bit:** `sha1(...)[0..16] & 0x7FFFFFFFFFFFFFFF`, never 0.

Because of this, several round 1 answers don't mean what they seemed to:

| Q | Answer | What it actually tells us |
|---|---|---|
| 1.1 | title correct, no description | The quest ID was replaced, so its lang keys were orphaned. The title came from the **advancement task** (as in 1.2), not from `{key}`. The `{key}` test didn't run. |
| 1.2 | title "Sturdier Rocks", andesite icon, hover "Advancement: Sturdier Rocks", no description | **Confirmed:** a quest with no title or icon takes both from its advancement, translated (1.5). |
| 1.3 | `<Error> {advancements.story.root.title}` | ID was valid, so this is a real result: **a whole-string `{key}` is not a translation key.** FTB Quests treats text starting with `{` as JSON text and fails to parse it. Round 2 tests the JSON form `{"translate":"…"}`. |
| 1.4 | description missing | Orphaned lang key again, so nothing was tested. |
| 1.5 | everything turns German | Consistent with the titles coming from the advancement. |
| 2.1 | create:root complete, lava_bucket not | create:root shows that **advancements earned before the quest existed count**. The lava_bucket quest had replaced IDs and an open dependency, so it's retested. |
| 2.2 / 2.3 | tick but 0%, revoke+grant doesn't help | Unclear: broken IDs, or flexible mode refusing quests with an open dependency. Retested in round 2. |
| 3.1–3.3 | live grant within a second; auto-claim works; manual claim works | **Confirmed.** |
| 3.4 | double toast (advancement + quest), maybe disable advancement and reward toasts | Round 2 tests `auto: "no_toast"`. Advancement toasts can only be turned off with another mod. |
| 4.x | not tested | |
| 5.1 / 5.2 | files rewritten at load. Loaded and saved are identical | The rewrite at load came from replacing the IDs. Apart from IDs, FTB's format differs from ours only in: **CRLF line endings** (Windows), single-key compounds written inline (`[{ id: "…" }]`), `icon` without `count: 1`, and an added `images: [ ]`. The round 2 files use this style. |
| 5.3 | not answered | The lang file was not rewritten by FTB. Our multi-line `quest_desc` and escaped JSON line came through the Stargate merge unchanged (its backup equals our file). |
| 6.1 | 1,587,357 bytes, 9,015 keys | Our 9 keys + ~9,000 foreign ones. The installer parsed our file fine. |
| 6.2 | no delay | |
| 7.1 | shapes, sizes and 1.5 spacing OK | |
| 7.2 | **book is titled "All The Mods 10"** | Caused by the Stargate lang dump: it contains `file.0000000000000001.title: "All The Mods 10"`, the title of the whole book. Round 2 sets our own title to see whether the installer overwrites it on every launch. |

---

## Round 2: test book

**Start from a fresh copy of the original `<world>`** (not the round 1 copy), so
`create:andesite_alloy` and `minecraft:story/root` are unearned again. Then run `install.sh`. It
replaces the round 1 book, and the chapter has a new ID.

All IDs start with 0–7 now. Settings are the same as in round 1 (`flexible`, `verify_on_load: true`).

| Position | Quest | Advancement | Earned before? | What it tests |
|---|---|---|---|---|
| row 1, left | **no title**, description = JSON `{"translate":"advancement.create.root.desc"}` | `create:root` | **yes** | earned before; JSON description line |
| row 1, right (rounded square) | nothing set, depends on the left one | `create:andesite_alloy` | no | dependency kept; live grant |
| row 2, gear | title = JSON `{"translate":"advancements.story.root.title"}`, reward `auto: "no_toast"` | `minecraft:story/root` | no | JSON title; auto-claim **without** the reward toast |
| row 3, left | nothing set | `minecraft:story/enter_the_end` | no | the open dependency for row 3 middle |
| row 3, middle | literal title, description: plain / empty / JSON / mixed `{key}` | `minecraft:story/lava_bucket` | **yes** | earned before **while its dependency is open**; description lines |
| row 3, right | nothing set, no dependency | `minecraft:adventure/root` | **yes** | earned before, no dependency (control for row 3 middle) |

The lang file also sets `file.0000000000000001.title: "Cobble Industries"`.

## Round 2 (2026-12-20): results

- **No rewrites.** With valid IDs, FTB Quests loaded our files without changing them, including our
  LF line endings and our formatting. The serializer style in the round 2 files is the target.
- **Titles:** a quest with no title takes it from the advancement (R2.2), and a JSON title
  `{"translate":"…"}` works too (R2.3).
- **Descriptions:** plain text, empty lines, JSON `{"translate":"…"}` lines and `{key}` *inside*
  a sentence all render (R2.4). Only a whole string that *starts* with `{` but isn't JSON breaks.
  Advancement descriptions aren't shown automatically, so the generator writes a JSON
  `translate` line for them.
- **Earlier advancements:** quests complete on first open when they have no open dependency (R2.5).
- **Dependencies gate completion even in `flexible` mode.** A quest whose advancement is earned but
  whose dependency is open shows a gray tick at 0%. As soon as the dependency completes, it
  completes too, right away (R2.6). For players that's fine: earning a parent advancement
  cascades down the chain.
- Dependencies survive (R2.7). `auto: "no_toast"` gives auto-claimed XP without the reward toast
  (R2.8). The advancement and quest toasts stay.
- **Blocker: the Stargate Mobs installer overwrites the book title on every startup.** Our
  `file.0000000000000001.title: "Cobble Industries"` was back to "All The Mods 10" after a restart
  (R2.1). The installer also rewrites the whole lang file with CRLF and appends its ~9,000 keys after
  ours. The jar has no toggle (checked its strings).
- Not tested: teams (R2.10). Leave it for the pilot with a dedicated server.

## Round 2: questions

**R2.0** Did the game start cleanly (`grep -iE 'ftbquests|sgjourney_mobs' logs/latest.log`)? Run
`collect.sh "$MC" r2-loaded` right after loading the world. Did FTB rewrite any of our files? The
diff ignores line endings, so we're looking for content changes only. Paste the diff, if any.
**Answer:**

copied to <redacted>
lang file: 1587354 bytes, 9014 keys

== diff (installed -> instance), lang file excluded, CRLF ignored ==
line endings: ASCII text

== our lang keys in the instance file ==
2:      chapter.7166D31757E7751D.title: "Spike 2: Advancement Quests"
3:      chapter_group.491861EE87CF2483.title: "Spike"
4:      file.0000000000000001.title: "All The Mods 10"
5:      quest.3F14AE675943DD60.quest_subtitle: "Auto-claim, no toast"
6:      quest.3F14AE675943DD60.title: "{\"translate\":\"advancements.story.root.title\"}"
7:      quest.436ED97D8064BB36.quest_desc: ["{\"translate\":\"advancement.create.root.desc\"
}"]
8:      quest.738A70EDCF591791.quest_desc: [
14:     quest.738A70EDCF591791.title: "Hot Stuff (literal English)"

**R2.1** Book title: "Cobble Industries" or "All The Mods 10"? Restart the game once and check again
(the Stargate installer runs on every startup).
**Answer:**

The name got replaced back to "All The Mods 10"

**R2.2** Row 1 left: is the title "Welcome to Create" (taken from the advancement), and is the
description "Here Be Contraptions"?
**Answer:**

yes

**R2.3** Gear: does the title read "Minecraft"?
**Answer:**

yes

**R2.4** Row 3 middle, description. Which lines render as text, and which show `<Error>` or raw?
- "Plain text line."
- empty line
- "Fill a Bucket with lava" (JSON)
- "Mixed: … inside a sentence."

**Answer:**

all render correctly

**R2.5** On first opening the book: are **row 1 left** (`create:root`) and **row 3 right**
(`adventure/root`) complete?
**Answer:**

yes

**R2.6** **Row 3 middle** (`lava_bucket`, earned, but its dependency `enter_the_end` is open):
complete, locked, or "tick but 0%" like in round 1?
Then run `/advancement grant @s only minecraft:story/enter_the_end`. Does row 3 left complete, and
does row 3 middle complete right after (or after a relog)?
**Answer:**

same as in round 1, a gray tick next, hover says 0%.

after granting enter_the_end, it completes both

**R2.7** Row 1 right still depends on row 1 left (a dependency line between them)? Then run
`/give @s create:andesite_alloy`. Does it complete?
**Answer:**

yes

**R2.8** `/give @s minecraft:crafting_table`: does the gear quest complete with the 50 XP added
automatically, and is there **no** reward toast this time (only the advancement and quest toasts)?
**Answer:**

yes

**R2.9** Anything else odd?
**Answer:**

no

**R2.10** *(optional, needs a second player)* Teams: in an FTB Teams party, does a quest completed
by player A also complete for player B, and who gets the XP?
**Answer:**
