# Lightning and the last registered follower

## Registration through the death visit

In Mission 13, a lethal strike on the final Yellow follower can move the
Balloon Hut unlock by an entire 16-turn interval. [The main loop](../generated/004ec6f0.c)
processes [defeat](../generated/00418e30.c) and [objectives](../generated/004e4f40.c)
before the current turn's object visits. [The tribe rebuild](../generated/004ecac0.c)
still counts a registered ordinary follower at zero life. See the separate
[Ghost Army rule](defeated-ghosts.md) for flagged people.

| First visit in state 44 | State 3, still counted | Kill credit and unlink | First defeat credit and unlock |
| ---: | ---: | ---: | ---: |
| 29 | 46 | 47 | 48 |
| 30 | 47 | 48 | 64 |
| 31 | 48 | 49 | 64 |

The [person dispatcher](../generated/004d32b0.c) visits state 44 eighteen
times. On visit 18, [004d2740](../generated/004d2740.c) draws a random
speed and clears the substate and timer. The ordinary branch of
[004d5c70](../generated/004d5c70.c) clears
speed, life and target and sets `flags2 & 0x110000`. The person remains
class 1 and linked to its cell. On the following visit,
[004d5cf0](../generated/004d5cf0.c) calls `004a3960` for the kill and
`004d4b50` for removal. A corpse is a separate class-10 object. In the
middle case the turn-48 outcome has already run when the person leaves.

### Repeat the comparison

Use the verified D3D executable, SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`,
with the adjacent original level data and constants.

```sh
.tools/decomp/oracle/bin/python -B scripts/check-native-defeat-registration.py "$POPULOUS_EXE"
node --test tests/defeat-registration.test.mjs tests/mission13-objective-balloon-hut.test.mjs tests/defeated-ghost-cleanup.test.mjs
```

The [original probe](../../scripts/check-native-defeat-registration.py)
supplies linked people, flat ground, free slots and frame counts. It runs
selected visits in order through turn 80, including the Lightning controller
and a count-only rebuild. Only sound is intercepted. The executable allocates
the bolt, effects and corpse. For each ordinary model 2–6 it checks the three
timings above and the middle timing with a second Yellow Brave. That survivor
keeps the count at one and prevents defeat and the unlock.

A fifth case per model supplies additional damage before state 3 and a
second strike by Green just before removal. Life resets to zero. The speed
draw advances the random state from `0x26f80001` to `0x4c030fc2`.
[00511f70](../generated/00511f70.c) records Green as the attacker before
checking the state lock, so the person stays in state 3. Green gets the
kill. Blue still gets the campaign defeat credit at turn 64.

The [port regression](../../tests/defeat-registration.test.mjs) starts
Mission 13, supplies the remnant and invokes the live strike at Brave 223.
It compares uninterrupted play with new stores loading current-format saves
immediately before state 3, in state 3 and after removal. It checks the
physical cell, body, kill, defeat timer, credit, unlock and a valid site
through the placement handler. [The live adapter](../../app/live-people.ts)
retains the actor during cell reconciliation. [Turn cleanup](../../app/world-turn.ts)
defers only those people who just entered this branch. The existing saved
state carries the next visit.

These are controlled cases. They leave ordinary combat, airborne or mounted
death, ghosts, hypnotised followers, Shaman reincarnation, presentation and a
naturally played campaign outside this comparison. Both death functions
remain partially implemented.
