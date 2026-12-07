# Original function audit P69

Baseline main: `38111b642b7512ef9e4486c13907879862c0084f`.
Baseline app tree: `013f44646219ec77e48c571316060fea56bb007e`.
Original PE: D3DPopTB.exe, SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`; inspected as data, not executed.

## 004f1ed0 — Mission 21 regional effect retirement (Missing)

The original opcode 1199 table slot at `0048e770 + 4*(1199-1028)` enters `0048e2c9`, then `00490ba0` and `004f1ed0`. The latter samples a wrapped stepped grid: `2r+1` positions per axis, steps of two coordinate units and low-byte mask `0xfe`. The two dispatch tables at `004f1fcc` and `004f1fb8` select class 7 models 66, 75, 79 and 85 for retirement without filtering owner.

Mission 21 script `cpscr040.dat` contains six calls (PC 931, 949, 1025, 1043, 1113 and 1131); the three centers are (36,126), (58,190), (92,194), each with radius 5. In a no-input `createWorld(21)` replay, observational logging at the campaign dispatch and the handler recorded the first callback at turn 1983 with (36,126,5). The port checks the operands but performs no retirement. The primary effect list held only Volcano 306 at x29/z−133; secondary effects and clearance decorations were empty. Effect, secondary, clearance and shrine snapshots were unchanged across the handler; fault variable 22 was 2 by turn 2000.

There are 24 matching **authored initial records** in the first square: ten model 85, five model 75 and nine model 79. The port does not instantiate those authored records as live effects. That separate precondition limits this assessment to missing work at the observed callback. It is not evidence that 24 live objects persisted, that original runtime removed 24 objects, or that rendering or the rest of the fault lifecycle differs.

## 004bb290 — Deliver a level-start carrier payload to its own destination (Partial)

The original class-8/model-1 producer `00433a10` writes class/model 7/7 and the nonzero payload-words flag, with site index and target in the payload. On arrival, `004bb141` calls `004bb290`. This helper gates on the payload class at +0x7c; the nonzero +0x7e branch publishes signed words +0x80 through +0x86. It submits class, model, owner and the destination address +0x76 to `004ed8a0`, then copies six bytes at +0x57 and visits `0050a750` if allocation succeeds.

In the port, the level-start runtime carries the separate slot, usable destination and owning site through arrival; it records one stone timestamp, enables that stone's obstacle and adds dust there. In a no-input Mission 2 replay, T36 had carrier 802 (slot 7, destination -26368/24832/128), no stone and no dust. At T37 that carrier was gone, only slot 7 gained a timestamp and obstacle, and dust 823 appeared. At T38 the same dust aged but was not added again; a new carrier served slot 6. Additional no-input Missions 1–3 observed 32/32 arrivals, eight each for four tribe/site combinations including separate Blue and Red sites in Mission 3. No tested slot completed early.

The port fuses forwarding and the downstream consumer. This assessment is only per-carrier destination/slot delivery, not the already-assessed dust and stone behaviors in isolation. It does not cover native trigger-word storage, object ABI, orientation, general spell collision or browser rendering.

## 0056db50 — Submit a changed gain to an existing ambient voice (Partial)

The original constructor route `0048b950 -> 0056ce60` selects vtable `00593e38`. The gain setter reaches `0056ce30` from `0048966f`, placing bit 2 and its value in the descriptor; the virtual call at `00489686` uses +0x14 (`00593e4c`) to reach `0056d9a0`, then `0056db50` for the valid enabled handle. Its bit-2 branch at `0056dcd5` reads +0x30, transforms it through `0056dab0` and issues the per-voice driver call at `0056dceb` through backend slot +0x74.

Running production `Soundscape.updateBackground` and `playSample` against instrumented Web Audio endpoints gave three initial voices. Land cue 29 refreshed the same gain node to 8/127 at t2 without restarting, then changed that node to zero in overview at t3. The overview voice did not receive a refresh at t4. Pausing prevented any writes at t5. This verifies the active-voice sink only, not Windows ABI, native scaling equivalence, other descriptor bits, audible playback or settings persistence.

## 004fd7c0 — Prepare the three English frontend font resources (Partial)

The original loader reads 48-byte descriptor rows from table `005d5b08`, ending at a '#' sentinel. In the English row group, entries 6, 7 and 8 name feft33we, fehi33we and felo33we. The ordinary language path selects the resource at `004fd81b–004fd836`; path/resource load uses `004fd9bd–004fd9d9`, then `004fda38` advances the descriptor. The port atlas import names the same three files; page startup calls `prepareFrontendAssets` and the main menu consumes the resulting font images.

With a file-backed Image adapter calling the real preparation function, all three PNG imports loaded and were retained. Inducing failure of the high font kept only the independent low font; inducing failure of the low font retained normal/high. These are port execution controls, not original file-failure equivalence. The rating does not cover other locale banks, original loader allocation, browser/GPU or text drawing itself.
