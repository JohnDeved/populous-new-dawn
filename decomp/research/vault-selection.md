# Command 33 selection, #1545

In stock Mission 3, select the Shaman portrait, click Vault 92 and wait for
the Shaman to enter. On 67ceb532ccda3ca3b6b34488a8d57098381d610f she stayed
selected and Escape followed by a portrait click selected her again on turn
1254, phase 5. The same happened on 1343 during closing. The portrait uses
select and setSelection, which already read flags4 bit 128. Command 33
never set it. No change to generic selection or portrait handling is needed.

## Task order

Run `python -B scripts/check-native-vault-selection.py EXE` with the pinned
D3D executable. The probe observes 004458d0 within 0043c7a0 without replacing
it. It supplies non-entry task visits, the linked target and trigger, a zero
frame index, flags, position and timer. It compares all four flag fields, the
resulting phase and browser roster membership, including unrelated high bits.
The native input path is outside this comparison.

The branch follows phase 1's immediate dispatch but precedes the switch for
phases 2–9. The last phase 3 visit therefore still permits selection. The
first phase 4 visit clears the person's selection and the same roster ID.
Phase 8's final visit retains the restriction even when phase 9 is queued.
Eligibility returns on the phase 9 visit or task completion, without restoring
selection. markPersonSelected owns the two native selection fields. The
generic person state initializer already restores the Shaman flags when
another state replaces the task.

## Player checks

Use a fresh browser context and wait for the startup selection gate. Try
the portrait inside and during closing. Do not press Escape with an empty
selection, since that opens the menu. Save and reload via the Game menu
while inside, check the same portrait again, then compare the next four
visits. Wait for departure and click again. The controller must leave the
Shaman unselected until that final click. The test clock and camera are
controlled. No injected actor, command or checkpoint is required.

The portable test also holds a Brave in the selection across admission and
checks the same selection array on a second visit. Removing the Vault model
is a supplied invalid-target control. This scope excludes full original
campaign input, scripted takeovers and unrelated spell eligibility.

## Campaign regression routes

At the fixed Mission 3 start on turn 256 the Temple unlocks on turn
1328, two visits before the end of closing. Attempting to select the
Shaman immediately leaves an empty roster. A successful command return
alone does not prove that the Shaman received an order.

The CPU defense check waits for command 33 to end. The rendered defense
and sermon checks share a turn-256 acquisition route. That route waits
for selection eligibility and advances ten ordinary turns during departure
before sending the Shaman home. Both verify actual selection. The wait
keeps an authored listener, natural conversion, a moving replacement with
changing flash height and a separate interrupted control on the same route.
The conversion control now runs for 206 turns from 2930 through 3136.
No actor, task, timer or random state is changed to obtain this route.

The Mission 6 marker test still earns Convert on 566 and targets 219.
With the closing stop, the Shaman is at (39.17578125, -85.16796875)
on conversion at 578, previously (38.671875, -84.9921875) at 580.
The raid still appears on 6767. Green Shaman 9 allocates Bridge on
7189 instead of 7252 and the terrain settles 71 turns later in both
runs. These are deterministic browser model timings. This comparison
does not measure original campaign timing or change the Convert AI.
