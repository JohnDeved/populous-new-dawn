# World View Spy markers

The wide path at [0041e5b0](../generated/0041e5b0.c) takes bucket zero
through 0041e733 when the width exceeds 320. For a Spy owned by the
player, 004de700 tests the six countdown bits and 004de740 returns the
high two bits of person +0xb2. While pending, bit 1 of 0089d188 chooses
the actual tribe when set and the target when clear. After completion
only the target is visible. Other players see model 2 with 004de720
choosing the actual tribe until completion, then the target. No discovery,
selection, or encounter code runs here.

[0041f680](../generated/0041f680.c) draws model 5 with a triangle at
(-4,+4), (0,-4), (+4,+4). The original also submits an outline pass
shifted left by one pixel with vertex flag 4. The browser uses its
existing Canvas stroke. Model 2 uses a radius-three circle. The separate
width ≤320 path uses the real owner's palette at 005a89c8 and the
00527d10 leaf. The browser keeps its existing narrow fallback unchanged.

## Evidence

Run `python -B scripts/check-native-globe-spy.py EXE` with D3D SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
The probe supplies the queue node, projected point, Spy, countdown, player,
wide palette and turn. It runs both selectors and the visibility helpers
with palette and primitive submission intercepted at 00415f70, 00516040,
005255b0 and 00527d10. There are 4,608 wide dispatch and shape cases
and 1,536 narrow controls. Queue construction, visibility admission and
native rasterization are outside this comparison.

Run `node --test tests/live-globe-specialist-markers.test.mjs` for the
Canvas path with isolated people, including the handoff to an entry person
while approaching a Tower. Run
`POPULOUS_URL=http://127.0.0.1:4364 node scripts/check-browser-globe-spy.mjs OUTPUT`
with an empty directory on a rendered server. Start Mission 17 via All
missions, select one Brave, train at Spy Training Hut 398, select the Spy,
choose Dakini on Followers and press Enter. The script sets the camera
and advances simulation time. It records live Canvas commands and the
marker center pixel during the countdown, Space pause, completion and
checks the return to ground view. No unit, order, disguise or training
state is supplied.

Before the change the player marker stayed a blue circle, including on
turn 512. The corrected marker was a blue triangle on 511 and a red
triangle on 512. Opening timing may vary. Other players are covered by
the isolated renderer and native probe only. Full framebuffer comparison,
selection highlighting and exact outline blending remain open.
