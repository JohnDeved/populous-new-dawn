# Authored non-timber decorations

Campaign source models 7 and 8 are neutral class-5 scenery. Independent source checks identify 51 ordinary authored records across Missions 18, 19, and 22. They are tracked separately from people and timber, never ordinary click targets. Construction uses the footprint's decoration index. For these models the original state-5 procedure keeps the linked object through the first burn visit, then retires it at resource 96 on the second visit. No decorative replant or collectible timber is introduced.

The separate native flame effect and exact mixed native sprite draw ordering are not recreated by this change. The visible default markers are independently authored geometric symbols, not original game pixels. They illustrate otherwise interactive objects even with no local image. There is no remote atlas download and no packaged original artwork.

## Optional local appearance

To generate a compatible image from a local installation, use Python 3 to run the offline generator in the repository. Pass the directory that contains both `hfx0-0.dat` and `pal0-0.dat`, and choose a new local file outside the repository:

```sh
python3 -I scripts/extract-native-hfx-base.py /path/to/your/data /path/to/local/hfx-base.png
```

The program verifies the known source hashes, writes a deterministic 64×32 PNG and refuses to overwrite an existing file. In a mission with these decorations, open Pause → Options → Browser compatibility and help and choose that PNG under Clearance markers. The selected image stays in the current scene and is not uploaded or saved. Use default markers to reset. Do not copy the generated file into the project's public assets.

The clearance-specific checkpoint section is written as v5 only when present. Its rows hold the authored slot identity and supported lifecycle phase, not derived geometry, cell links or runtime IDs. A loaded v4 checkpoint is not silently backfilled; new unaffected missions keep ordinary v4 saves. Tests exercise current store and typed cell-index reconstruction in CPU control fixtures. Browser evidence covering controlled Save/IndexedDB/fresh Load and local marker selection is tracked in issue #1340, not native pixel or natural browser-route parity.
