# Authored non-timber decorations

Campaign source models 7 and 8 are neutral class-5 scenery. Independent source checks identify 51 ordinary authored records across Missions 18, 19, and 22. They are tracked separately from people and timber, never ordinary click targets. Construction uses the footprint's decoration index. For these models the original state-5 procedure keeps the linked object through the first burn visit, then retires it at resource 96 on the second visit. No decorative replant or collectible timber is introduced.

The separate native flame effect and exact mixed native sprite draw ordering are not recreated by this change. The visible default markers are independently authored geometric symbols, not original game pixels. They illustrate otherwise interactive objects even with no local image. There is no remote atlas download and no packaged original artwork.

## Optional local appearance

To generate a compatible image from a local installation, use Python 3 to run the offline generator in the repository. Pass the directory that contains both `hfx0-0.dat` and `pal0-0.dat`, and choose a new local file outside the repository:

```sh
python3 -I scripts/extract-native-hfx-base.py /path/to/your/data /path/to/local/hfx-base.png
```

The program verifies the known source hashes, writes a deterministic 64×32 PNG and refuses to overwrite an existing file. In a mission with these decorations, open Pause → Options → Browser compatibility and help and choose that PNG under Clearance markers. The selected image stays in the current scene and is not uploaded or saved. Use default markers to reset. Do not copy the generated file into the project's public assets.

The clearance-specific checkpoint section is written as v5 only when present. Its rows hold the authored slot identity and supported lifecycle phase, not derived geometry, cell links or runtime IDs. A loaded v4 checkpoint is not silently backfilled; new unaffected missions keep ordinary v4 saves.

## Mission 22 builder and checkpoint replay

The public Mission 22 selector starts a World with 33 removable decorations and no Blue Braves. Focus Land Bridge before the first mana allocation, cast it toward the southern Stone Head, and order the Shaman to worship. Place a Hut over slot 39, earn Hypnotise and send converted Braves to the plan. The builder requests clearance on turn 5773. The decoration stays linked at budget 100 on turn 5774 and retires at 96 on turn 5775. Neighbor slot 38 stays active. Pause → Save Game writes both states in the v5 section. A fresh page opens Load Game and rebuilds the two cell memberships.

Run the command replay and the rendered route from the repository root with an installed Chromium binary:

```sh
node scripts/check-mission22-removable-scenery.mjs
node scripts/local-render/harness.mjs --mission 22 --port 4234 --timeout 200000 \
  --scenario scripts/local-render/mission22-removable-scenery.mjs \
  --output work/orchestration/m22-scenery/rendered --browser "$POPULOUS_BROWSER"
```

The browser route holds the opening frame clock for the first HUD choice, then steps the ordinary simulation and uses camera assistance for pointer targeting. It records trusted HUD and canvas input, checks the committed IndexedDB record, and measures each visible sprite by masking it for one render. Set `POPULOUS_CLEARANCE_ATLAS` to the locally generated PNG to exercise the Options file picker. The renderer must use the decoded original atlas for the current scene and restore default markers on a fresh page. Original-executable compositing and hardware timing remain open. [Issue #1340](https://github.com/JohnDeved/populous-new-dawn/issues/1340)
