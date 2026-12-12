# Spy Tower region radius (#1492)

## Campaign path

From All Missions enter Mission 13, dismiss the opening messages and
choose 2× speed in the Game options compatibility panel. Select the Braves
using Control and the Brave portrait. Place a Spy Training Hut near
(−19,−65). After construction, reselect the Braves and place a Guard Tower
near (−13,−67). Use Select brave in the HUD to send one Brave to the
school. Use Select spy to select the newly trained Spy
and send that follower into the Tower. The browser check uses ordinary
buttons, pointer input and minimap positioning, with no supplied buildings,
workers, timber or time advancement.

On `5c1e34c2c39d3dd614833d86b885518c7f916379`, at turn 2696, Spy 1060
entered Tower 1011 at native cell (125,29), height 896. The stored radius
was 7, with 193 cells carrying the Blue low bit. With stock settings at
the same position the original marks 697 cells with radius 14. SHA-256
of the comma-separated ascending cell indices is
`aa9eb59b9ba87a18f6a91205e1c1b08c81defc80571b39bea1f86fdb38341de3`.

On the corrected run the trainee was Brave 233. Spy 1060 occupied the
Tower at turn 2692. The browser check paused at turn 2713 and saved
through Game settings. After continuing for at least 12 turns, Load
checkpoint restored the same turn, geometry and all 697 cell indices.
After selecting the occupant and clicking open ground, the Blue bit was
absent from every cell at turn 3301. The check allows variation in turn
numbers. Existing saved markers retain their last published geometry
until the tribe is marked dirty, as with height changes.

## Native evidence

The probe starts at 00502090 in the supplied executable (SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`).
It supplies a tribe list, one or two occupied Towers, occupant records,
initial terrain and a dirty mask. No native calls are intercepted.
The probe verifies MWSEARCH.DAT by SHA-256
`0c39b12d160658863c2df89aa34484dff459e48ea0b5634658b7473ca940fae0`.
It reproduces the previous five hashes with the raw executable, then
checks levels/constant.dat against the imported constants and applies
the original descriptor table. Stock constant.dat SHA-256 is
`e905e513c798171d5540082565b8addc9f54e5851006b56e8d1976687ba42f24`.

- 0040b450 reads model 5 at 005a717c. The raw byte is 5. The shipped
  SPY_DT_RADIUS value is 10. Building height contributes the existing
  fixed-point adjustment. The original enumerator uses type 2 with
  zero inner radius and caps the outer byte at 31.
- 00502090 first clears the dirty tribe’s bit in the cell byte at +15.
  An occupied Spy Tower contributes the same bit across its wrapped area.
  The port tracks the last published geometry for removal and overlap.
  Height changes alone do not request a refresh.
- The configured probe compares exact ordered cell sets across four
  tribes, both seams, overlap, non-Spy controls and height boundaries.
  All 260 cases matched. SHA-256 of the native output is
  `2a648572f04ec01ae6b6ad6a1ffa5e616db23f38284aab15157ad99cd271a90c`.

## Reproduction

```sh
python -B scripts/check-native-spy-radius.py "$EXE"
node --test tests/live-spy-tower-markers.test.mjs
node scripts/local-render/harness.mjs --mission 13 --port 4298 --timeout 600000 \
  --scenario scripts/local-render/mission13-spy-tower.mjs \
  --browser "$CHROMIUM" --output "$FRESH_OUTPUT"
```

Only the lower territory marker is covered. The close-range Spy reveal
uses nearby people. The measured path and computer spell consumers use
the upper nibble. No downstream reveal, other native marker channels,
full terrain reconstruction or original framebuffer claim is made.
