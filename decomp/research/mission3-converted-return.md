# Mission 3 Yellow returns converted followers to base

In All missions, choose Mission 3 and dismiss the opening notices and
introduction. Leave Blue idle. On 1e137fad, Yellow had 13 marked converts
at turn 253. Producer 10 ran twice by turn 318 without requesting a
return. Both visits left the marks intact. This reproduces the
[page 54 audit](../../engineering/function-audit-p54.md) in Chromium.

## Original task

Run `python -B scripts/check-native-m3-return.py D3DPopTB.exe` with the
configured native tools. The script verifies SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
It supplies a linked Yellow roster, handles, task slots, person state,
marks, clock, seed, origin and synthetic map and animation inputs.
No called routines are intercepted. The dispatcher has one active task.

[004e58b0](../generated/004e58b0.c) first checks
[004627f0](../generated/004627f0.c) for bit 5, no duplicate and more
than four free slots. The 004f5f40 scan needs at least one marked owner
list member. Six cases distinguish these checks. The dispatcher at
004623e0 calls 004c8070. Seven runs cover the ordinary group, contention,
an unselectable convert, the stored origin, a late mark, a lost mark and
a thirteen-person group.

- Phase 0 or 2 waits for the selection lock. Phase 3 walks the list
  again at 004c80ba. It consumes 0x40000 even if 0x100000 at +0c
  prevents entry into state 14. It writes command delay 20.
- Phase 4 advances to 5. [004f6020](../generated/004f6020.c) reads
  the construction base or the stored starting cell. At 004c8135 the
  task queues order 3. It releases the lock, commits once at 004c814e
  and finishes selection. The base cell 0x52de yields (56960, 21120).
  Supplied fallback 0x60da yields (55936, 24704).
- Phase 6 retires the task. The order retains one reference per
  selected follower. Native paths, arrival, post-command state and
  scheduler timing remain unverified.

## Browser and model checks

Run `node --experimental-strip-types --test tests/mission3-converted-return.test.mjs tests/checkpoint-active-selection.test.mjs`.
With the local game server running and POPULOUS_URL pointing to it,
run `node scripts/check-browser-m3-return.mjs OUTPUT`. The latter
uses fixed ticks and a diagnostic camera. It saves and loads from
the game menu at 258. No people, marks or commands are injected.

| Displayed turn | Observation |
| --- | --- |
| 157 | First mark on Brave 2495 in Classic or 3413 in Scalable |
| 253–254 | Thirteen marks, then a type 5 in slot 2 after the response request |
| 255–258 | Slot 2 acquires selection and consumes the marks |
| 261 | Thirteen people in state 14 with no move yet |
| 264 | One order with thirteen references and the lock released |
| 267 | Task retired and ten references left |
| 318–338 | Three references, then zero |

The first menu replay lost the pending order. [Successful Load](active-selection-on-load.md)
clears both transient selection bits across tribes, unlike a passive
checkpoint read. To keep the current-save continuation contract, the
owning computer task restores the command bit for eligible state-14
members when it issues its move. Finishing selection clears it again.
This preserves the player selection reset. A full original save and
reload between task phases is unverified.

## Later play

Returning the group changes the available builders and subsequent
simulation. The first Yellow Hut finishes at 3054 instead of 2912.
The regression retains the 3000-turn replay and checks both worlds
through the last delivery. In the ordinary Blue Preacher route, the
old departure ten turns after Vault selection returned allowed the
Yellow defender to leave before recruitment. Wait 60 turns instead.
The automatic sermon route also waits 36 turns before escort. These
are player input timings in the checks. No gameplay clock was changed.

The conversion regression checks the actual victim, replacement,
RNG, sound, flash and checkpoint continuation. The automatic sermon
must still convert someone, run out of listeners and complete the
queued waypoint. The controlled 839-turn case separately checks the
cutoff. Other missions and the original full campaign remain open.

For the separate defense check, send the Preacher to (-17, -108)
24 turns after training. Immediate departure and a 12-turn wait
both missed recruitment. With the two-second wait, the normal
response selects defender 4104 at 3016, then orders and moves him
at 3025. The check compares a further 120 turns against replay.
