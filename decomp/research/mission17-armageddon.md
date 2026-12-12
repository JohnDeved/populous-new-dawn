# Mission 17 Armageddon native findings

Scope: Mission 17 acquisition and the model-18/effect-86 arena controller in the
SHA-256 `3a5065c7…dfbe4f` desktop executable. The registered Ghidra exports are
evidence, not recovered source.

## Acquisition and cast

Authored trigger 440 (class 6/model 6, owner 0) links one-based object 443.
Object 442 is class 6/model 2, owner 255 at world `(3,117)` with payload
`[11,18,3,1]`. The generic reward completes after 82 visits. Model 18 has mode
2, cost 999999, flags 31, range 8192 (32 browser-world units), one normal shot,
rate 60, and primary effect 86. Ground and water targets are valid. A cast
spends the shot even if class-11/model-18 allocation fails.

Run:

```sh
.tools/decomp/oracle/bin/python scripts/check-native-mission17-armageddon.py EXE
```

The check verifies executable/level hashes, authored linkage, reward delay and
stock cap, target results, descriptor fields, successful cast allocation, and
the failed-allocation stock result. Allocation, state leaves, and audio are
intercepted.

## Arena owner

`00477060` starts only with at least two active tribes and no existing result.
It snaps the center to the native 2x2-cell center, enables game-state bit 2,
sets level flags `0x02500000`, acquires modal input, assigns active tribes
directions in ascending order, prunes the world, rebuilds bounded rosters, and
starts effect 86's controller `004772e0`.

The roster contains one Shaman plus Brave, Warrior, Preacher, Spy, and
Firewarrior counts. When the largest tribe has at least 121 people, every
positive class count is scaled by `floor(0x78000 / largest) / 4096`, with a
minimum of one. Rank zero is the Shaman; positive ranks are Warrior, Brave,
Preacher, Spy, then Firewarrior. Existing `004783a0` and `00478820` exports
establish the formation and boundary helpers.

Controller timing is:

- terrain countdown 128; the exact 24×24 height table interpolates during the
  final 64 visits;
- staging gate 24, then state-39 batches every fourth turn;
- settle delay 100;
- central battle-order delay 38, then ordinary combat orders;
- a recurring RNG interval of 32–63 turns for battle/Shaman activity.

Generic `00418e30` remains the result owner: player population zero sets defeat
`0x04000000`; player alive with every enemy eliminated sets victory
`0x02000000`. `00477780` clears special mode/flags, releases state 39, restores
input/view ownership, and deletes the center effect. Checkpoints therefore need
the controller phase/timers, direction and staging arrays, terrain, participants
and their live combat state, RNG/turn, special flags, stock, and result state.

## Port boundary

`app/armageddon.ts` owns the missing live effect controller while reusing
`special-battle.ts`, existing native terrain queues, ordinary melee, generic
outcomes, and structured-clone checkpoints. Exact Shaman automatic spell
selection, camera interpolation, and original HFX/audio presentation remain
open. The unresolved state-31 byte at person offset `+0x85` was not invented.

Registered supporting exports: `00477060`, `004772e0`, `00477780`, `00477890`,
`00477b90`, `00477d50`, `004780e0`, `004781d0`, `004782d0`, `00478500`,
`00478610`, `00478860`, `00478990`, `004af0a0`, and `004d9420`.

## Armageddon lowers the reincarnation stones (#1558)

`python scripts/check-native-armageddon-stones.py EXE` exercises the original
D3D functions on the executable identified above. The probe supplies a
phase-zero arena, flat terrain, four tribe records, 32 standing stones and
a pool. It runs the original outer traversal with unrelated processors
intercepted. It routes the arena, effects and stones to their respective
processors. Terrain reshaping, land notifications, sprite assignment, sound
playback and final deletion are intercepted. The test observes the requests.

- On the first visit `004772e0` calls `004781d0` once. `00419480` excludes
  inactive tribes and signed defeat timers of 97 or more. Bit 16 at tribe
  offset `0x93d` skips the request. Each admitted owner in ascending order
  requests a class 7 model 77 effect at zero with its tribe in the payload.
- `004ed8a0` captures the current class counter then increments it.
  `00509c10` takes the model-minus-one case `0x4c`. It restores the tribe
  from the payload, sets slot 7 and selects **state 63**. The state dispatch
  in `0050a750` takes case `0x3e` and runs `00515110`.
- The new effect first runs on the next object turn. Each time the incremented
  byte is divisible by eight, the controller visits one tribe stone ID
  at `0xa0d + 2 * slot` and decrements the slot. The IDs are populated
  by `0050c690` for scenery model 12. Empty slots still take a visit.
  Live stones enter substate 2 with the entry flag set.
- Older stones run later in the same pass. `004a6480` calls `004a7eb0`,
  which samples ground once, requests sound 197 and model 51 dust,
  and doubles the dust life from 20 to 40. The stone descends eight
  native height units per visit and requests removal on visit 32.

With supplied counter 19, owners 3, 2, 1 and 0 begin on phase visits
3, 4, 5 and 6. The test also covers counter wrap, signed defeat timers
and excluded tribes. This establishes relative timing given the initial
counter. Original mission-wide allocation history, pool exhaustion, terrain
notification and cleanup of flagged people in `004781d0` remain separate.

In New Dawn the first turns and sampled heights persist with the world.
The visible stones and placement and replanting checks share removal timing.
Run `node --test tests/armageddon-stones.test.mjs` and the rendered
`scripts/check-browser-mission17-armageddon.mjs` check. The latter supplies
worshippers and followers, accelerates prayer, casts through the HUD, saves
and loads both at admission and during descent, and forces a victory after
checking automatic targets. The visible mesh heights, sound requests and dust
lifetimes are sampled. Original pixel and audible output equality remain open.
