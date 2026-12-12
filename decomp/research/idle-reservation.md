# Resting counter for a reserved follower

Choose Mission 1 from All missions and dismiss the opening messages.
No player orders are needed. Red's marker task selects Brave 38,
sets computerAssignment to 99 and sends him to his marker. At turn 7
he reaches state 19. His reservation is still active.

On e6c18f04, the resting adapter always supplied false to the occupancy
check. In both Classic and Scalable the counter was 0, 1, 2, 3 at turns
7 through 10. The early increment also persisted through the real menu
save at 133. The adjacent unreserved Red follower 32 advanced normally.

## Original caller

Run `python -B scripts/check-native-idle-reservation.py D3DPopTB.exe`
with the native environment. The probe checks executable SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
At 004d73f2 the state-19 controller calls
[004f2480](../generated/004f2480.c), which zero-extends the byte at
person +0xaf. A nonzero value jumps over the increment. If it is zero,
bit 0x800 at +0x10 independently suppresses the increment of the
16-bit field at +0x87. Other uses of +0xaf include
[defense recruitment](mission3-defense-task.md).

The new probe runs all 256 byte reads and 1,536 complete calls through
004d73e0. It varies the independent bit and starts the counter at 0,
123 or 65535. It compares all 179 bytes after each return. The person
and coincident goal are supplied with +0x0c bit 2 set to take the
short overlap branch after the increment. No calls are intercepted.
The broader check-native-idle.py comparison supplies the occupancy
result and separately tests the rest of the controller.

## Regression route

Run `node --experimental-strip-types --test tests/mission1-idle-reservation.test.mjs tests/mission1-housing.test.mjs`.
The actual marker reservation freezes the counter, while the
unreserved follower continues to advance. The controlled release
case retains the independent bit, then clears it and checks wrap.
A store checkpoint and restart both use current game data.

With the local game server running and POPULOUS_URL pointing to it,
run `node scripts/check-browser-m1-type3.mjs OUTPUT`. The existing
housing check opens Mission 1, advances through fixed ticks, uses the
game menu to save and load at 133 and checks the occupants through 189.
The added observations read the reserved and free counters in that
same world. No people or orders are injected.

Only the live state-19 counter is covered. This has no demonstrated
visual effect. Reservation production, release, the Preacher order
path and whole original mission timing require separate evidence.
