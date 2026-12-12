# Mission 3 Vault facing and stop

Related to #75 and #1543. This covers the on-foot command 33 Shaman task.
It leaves the footprint, Temple training and Stone Head controllers unchanged.

## From input to display

On 313ff106175bf4b22c8e42620052f6101a8335a5, start All missions → Mission 3.
After the opening message and Shaman readiness, clear selection, select the
portrait and click the temple reward Vault. In Chromium at 1440 × 1000 with a
controlled camera centered on Vault 92 the exposed point was (820, 374.5625).
The pointer issued command 33 for Shaman 46. The live movement order in
world-turn.ts calls processVaultTask. The old face action wrote only the unit
heading. Physics then faced the last route endpoint. On turn 834 the display
was facing zero, but by turn 852 both the person and display faced 616.
At camera angle 1155 that selected sector 6 instead of 1 in animatePerson.
The request was also the standing object 424. At turn 1372 the closing
Shaman still walked at speed 68, 106 units past the outside point in Y.

Use a side view (camera 512) to see the prayer pose. Click open ground at
the departure point to interrupt, reselect the portrait, click the Vault,
save during prayer from Game menu → Save Game → Save checkpoint, advance,
then Load Game → Load checkpoint. Compare the command, phase, facing,
position, animation, speed, progress and footprint owner each turn. The
menu clears the active selection on Load. Wait through opening, entry,
reward and departure. The reward graphic can obscure the closing Shaman.
The supplied camera and clock control observation, with no supplied actors,
routes or checkpoints. No closed-body intersection was seen on this route.

## Original boundary

Run `python -B scripts/check-native-vault-facing.py EXE` with the verified D3D
executable and bank 2 objects and shapes. See the script for all three hashes.
The oracle executes 0043c7a0 including 0040a980, 004ea460, 004d4040 and,
on first closing, 004d4ee0. Only audio is intercepted. Entry to prayer zeros
speed and faces the wrapped building interior. The prayer visit requests
row 3 of the model table, object 744 for the Shaman. Closing stops movement,
selects the standing object and turns toward the interior again.

The 384 cases supply first visits, goals, bank poses, direction flags, an
unreferenced classic route and frame zero. No animation clock or complete
original campaign is executed. A separate difference surfaced when starting
phase 8 without flags2 bit 0x10000. The original applies this bit and flags4
selection changes in phases 4–8. Here the bit is supplied as it would be
after phase 7. Selection, interruption while inside, and native visibility
flags require a separate caller comparison.

## Timing

In the deterministic Mission 3 test, prayer still begins on turn 536. The
door opens on 972. Starting the walk facing the interior reaches phase 5
on 989 instead of 990. The subsequent two 24-visit waits are unchanged.
The first closing visit shifts from 1061 to 1060, and descent starts at
1100. The comparison in check-native-vault-retirement.py still checks the
entire 276-visit retirement, including the 40-visit morph, occupation,
sounds and removal. Its start turn is supplied by the port. These absolute
turns belong to the test route, not a timing claim for the original game.
