# Regular fights in globe overview (#1494)

## Player path

All Missions → Mission 23 → Game settings → Options → Browser compatibility
and help → 2× speed. Use the minimap to look at (53,−67), select Blue
Brave 216 and click open ground in the cell at (69,−9). Once the Brave
enters regular combat, press Enter to view the globe. This route uses
authored followers and ordinary controls. The observer reads the turn,
fight record and 2D calls and forwards the original calls.

At a72dac1bf2ce97d74b12565146ef6d9de0c6a41c the first regular fight
was 1057 with Red 40 at turn 856. None of the 63 globe frames from turns
888 through 920 drew HFX 59. In the corrected run Red 42 met the same
Brave at turn 841. That fight had counter 1 on its first observed turn.
The overlay drew the icon in 33 of 65 frames at turns 870–902. The first
draw was at (608,543) with its bottom center at (617,557). All eight
phases were observed. Travel duration and the opposing follower can vary.

## Evidence from the supplied executable

- SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
  [P132](../../engineering/function-audit-p132.md) traced both model 8
  producers. 004ed8a0 reads the class 10 seed at 0096eacb, cleared during
  setup at 0042bfe7. The descriptor at 005a684f is 0x30, so allocation
  does not advance this seed. The regular initializer sets state 8 and
  0051860d sets flag 0x10 in byte +0x35.
- 004ec7fe processes encounters ahead of 004ec877 and the primary
  traversal at 004ec898. A newly converted fight on that list receives
  the +0x2e increment at 004ec8b3. A fight created during a later
  person visit starts at zero until the next traversal. The browser
  stores this byte on the fight. Absent means zero. A supplied value
  must be an unsigned byte. Checkpoint restore preserves the phase.
  This change leaves combat choices, movement and RNG untouched.
- 0041deb0 routes regular fights past fog to 0041e460, which projects
  the actor and queues bucket 9. 0041ebbc tests bit 2 of the local
  counter. 0041ebce draws HFX 59 last, using half the width and the
  full height for its anchor. The minimap at 004205ac instead tests
  0089d184 and uses half the height. These are separate callers.
- The supplied HFX0-0.DAT SHA-256 is
  `681eb1734fd73f86a6a52a8540415ec69a241a378161b60e9c9da1263d4ee0bf`.
  The browser already has its 19×14 frame in the HUD atlas at (93,375).

The probe supplies a free slot, the view, an already visited cell, HFX
dimensions and the number of visits. It executes the allocator, primary
loop from 004ec898 to 004ec8cb, cell controller and painter. Only the
final 005162e0 submission is intercepted. Model 9 is a negative dispatch
control on the same actor. Across 264 visits including wrap, 528 cases
matched, with 132 sprites. Output SHA-256
`bb50fe321f9aaa32c065961ff072f6b7cc0f7a332d94ce58eb7b6d7ad12d8c0e`.
The original unmodified campaign, mixed-cell traversal order, suppressed
initialization, outer map traversal and final native pixels remain unverified.

## Reproduction

```sh
python -B scripts/check-native-globe-fight.py "$EXE"
node --test tests/globe-fight.test.mjs
node scripts/local-render/harness.mjs --mission 23 --port 4299 --timeout 600000 \
  --scenario scripts/local-render/mission23-globe-fight.mjs \
  --browser "$CHROMIUM" --output "$FRESH_OUTPUT"
```
