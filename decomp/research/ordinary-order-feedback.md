# Immediate Move, Attack, Stone Head and tree feedback

On Mission 2 the browser used to draw a nine-second dark strip with a star
and “Your followers are on the move.” or “Your followers march to battle.”
in addition to the ground marker or target acknowledgement and voice.
This addresses those two successful releases in [#457](https://github.com/JohnDeved/populous-new-dawn/issues/457#issuecomment-7690384729).

## Original game

Run `python -B scripts/check-native-order-feedback.py GAME/d3dpoptb.exe`
with Python 3.13.14 and Unicorn 2.1.4. The verified input SHA-256 values are

| Input | SHA-256 |
| --- | --- |
| d3dpoptb.exe | `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f` |
| objects/objs0-2.dat | `e1af6bdf050608d7c1832700826bece72ca592abdff3ee9c2138c50ed8a8607d` |
| objects/shapes.dat | `ae1188129d84c266d91a1e9e75d960e99e80cdfd573f85d524742e970a0b2849` |

The probe supplies the enabled bit, resolved target, one selected actor of
each model 2–7 alone or paired with a Brave, the map and player state.
It crosses Move (3) and person Attack (28) with both Shift and selection
retention values and corresponding disabled contexts. This gives 192 cases.

- [004aab80](../generated/004aab80.c) action 0x7e reaches
  [004aa8b0](../generated/004aa8b0.c). Enabled contexts submit through
  00479cf0. The emitted packet at 00897997 is passed directly to
  [00444f60](../generated/00444f60.c). Its recipient path allocates one shared
  order, counts one or two users, and applies retention to each selection.
  The disabled controls refresh selection without a packet, marker or sound.
- The ground branch requests class 7, model 61 at (0x2100, 0x2100)
  for cell 0x2020, and sets lifetime 4. The person branch retains target
  index 30. Both set the pointer counter at 0089bc1e to 5 and request
  sound 106. The subsequent unit voices include 25 for a solo Shaman.
- Every run watches all 32 × 45 bytes at 00683b92 for writes, as well
  as entries to 00499d90, 00430bd0, 00430e40, 00430e60, 00430f30,
  004af440 and 004af630. The tested paths never request a notification,
  allocate a slot, write one temporarily or enter a popup.

The check intercepts marker allocation (004edbd0), sound (0048a050),
pointer updates (004fca00) and unit bookkeeping (004ed640, 004ed6f0 and
004e9b40). It stops before later simulation and screen drawing.
The separate eligibility and command-target probes cover the supplied
context boundary. The original sometimes requests multiple voices or
class-specific cues 59 and 63. The browser's existing group voice selector
is unchanged. This check makes no claim about later error notices,
the hardware mixer or pixel identity with a running Windows session.

## Stone Head feedback

The same probe runs a separate 192 cases for the
[Stone Head report](https://github.com/JohnDeved/populous-new-dawn/issues/457#issuecomment-7695264046).
It supplies a class 5 model 9 Head at index 30 with a class 6 model 6
trigger at index 31 linked through +0x20. It varies the trigger byte
at +0x6d, a direct hit or a hit on the same ground cell, models 2–7,
a second selected Brave, Shift and retention.

00437010 resolves the enabled Head to model 27, target 30 and an enabled
command in both hit cases. Disabling the trigger leaves model 3, no target
and the command disabled. The enabled cases then submit the actual 0x57
packet through 004aa8b0 and 00444f60. Only direct hits leave index 30
in the pointer acknowledgement. Indirect hits request the ground marker.
The same sound and notification watches cover both routes and all
disabled controls. There are no notification calls or slot writes.
This comparison ends before arrival, worship progress or any rewards.

## Tree orders

The [tree report](https://github.com/JohnDeved/populous-new-dawn/issues/457#issuecomment-7697431706)
covers ordinary Brave orders on visible resource trees. Another 128 cases
cross class 5 models 1–8, one or two selected Braves, direct and ground
hits, Shift and retention. The target cell contains a single supplied
scenery record. The original resolver (00437010) produces context 0x19
for models 1–6, with a direct-hit operand of 1 or 0. A shared Gather order
uses model 7. A direct click acknowledges object 30. A ground click
uses the marker instead. The requests are 106 and 55 for both group
sizes. The model 7 and 8 stump controls leave context 1 and no enabled
action. Neither path writes a notification. As for the Head cases, the
probe supplies the hovered index and cell. Harvest and carrying happen
later and were outside this observation.

## Browser behavior

The battlefield release in `app/scene-input-runtime.ts` reaches
`dispatchOrdinarySceneRelease` or `command`, then `dispatchCommand` in
`app/live-command.ts`. After an ordinary dry Move, direct person
Attack or accepted immediate Stone Head order, Home keeps the text in
a persistent, visually hidden status region. An order sequence number renews repeated announcements, including
two in one turn. The next ordinary banner clears that number. This lets a
queued Move or Vault keep its own presentation even with identical words.
The order sequence survives a current save and Load. Older current-format
saves without it retain their existing message. Load rejects an invalid
sequence, non-string message or non-finite expiry in an order announcement
without changing storage or campaign progress.
Home prioritizes a route warning and hides status while the menu is up.
Screen reader output is a browser adaptation.

Run `node --test tests/ordinary-order-feedback.test.mjs tests/melee-attack-pointer-input.test.mjs tests/stay-selected-scene-composition.test.mjs tests/shrine-command-message.test.mjs`.
Use the local render harness with
`--scenario scripts/local-render/ordinary-order-feedback.mjs`.
The scenario chooses Mission 2 from All missions, focuses the Shaman,
zooms out, clicks dry ground, observes movement, then uses the minimap
and Shift + left click on the visible green Shaman. It records real hit
tests, click and voice requests and the marker or target on release, before
the transient feedback can expire. It forwards the original sound callback
and does not inject a target, order or clock. An accessible status remains
available through the same nine-second window. The replay saves during
the attack, loads that checkpoint through Game settings and checks that
the announcement expires on schedule. There is no new pointer owner. The DOM check does not exercise a physical screen reader.

For the Head route, use `--scenario scripts/local-render/bridge-feedback.mjs`.
Choose Mission 1 from All missions and send the Shaman to Stone Head 29
using the minimap and a normal battlefield click. Check that the Shaman
has work 29, cell 57091 is retained, and the requirement is present in
the accessible status without a visible order banner. Continue through
the four-shot reward, refused water target and successful Land Bridge.
The browser change affects presentation after acceptance only. Alt,
queued input, Vault orders, unavailable command slots and later guidance
keep their existing behavior.

Use `--scenario scripts/local-render/tree-feedback.mjs` for the Mission 1
tree route. Hover a visible tree before selecting a Brave. Select the
Brave and click the same tree. Observe the actual release, target,
sound requests, movement and the accessible status through expiry.
The generic order confirmation no longer draws a strip for this direct
Brave order. Queued and Alt input, mixed parties, loose logs and other
command models keep their previous presentation. The [right-button
release test](tooltip-release.md) covers both mouse and keyboard entry
into Hut placement over a tree.
