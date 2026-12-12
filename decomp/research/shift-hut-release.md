# Shift-click an owned Hut to release one resident

Follow-up to [the controlled hit](owned-hut-shift-eject-gap.md). The scope is a
default Shift-primary press in ordinary play with an empty selection and a
direct hit on a finished, player-owned Hut.

## Original control

Run `python scripts/check-native-shift-hut-release.py "$POPULOUS_EXE"` with the
D3D input in `decomp/exports.json` (SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`).
It reuses the occupancy oracle. No recording flag is required.

* Isolate the default record at `005d6460` and call `00489470` with its real
  predicate `004ff150`. Of 18 modes × 8 masks × 2 edges only mode zero,
  Shift alone and press match. Six invalid target controls reject.
* Supply a picked cell and a player Hut. For all 64 six-slot occupancy masks,
  dispatch action `0x74` through `004aab80`. Check sound request 106, the
  five-tick target acknowledgement and the emitted tribe command at
  `00897997` (opcode `0x2b`, target 100, argument zero).
* Pass that buffer to `0043e8e0`. The removal through `00407490` takes the
  first nonzero slot, clears it, decrements the count, changes the person's
  flags and sets entry delay 12. An empty Hut still acknowledges the press.

The probe supplies the binding list, pick, object records and call boundaries.
It intercepts sound and the occupancy oracle's world consumers including
insertion, height and indicator updates. It does not execute a full original
frame, settle competing custom bindings or test vehicle release on mouse-up.

## Player route

In Chromium choose All missions → Mission 2. Dismiss the opening messages,
set speed to 2× in Options and use Escape to clear the Shaman. Focus Blue Hut
72 and hold Shift. With input unlocked and nobody selected, press the primary
button over its roof around turn 429, hold for about ten turns and release.
The replay positions the camera and locates a visible canvas point via the
scene pick. It sends physical mouse and keyboard events without setting
occupancy, orders or the result of the pick.

At `63f7fca76759193fa01a690cedc946c423d21036`, the hit at (820, 413) starts
a drag. Brave 2200 remains inside in slot zero through turn 467. The earlier
controlled witness used a different resident. The corrected press removes
2200 immediately and registers the same person in the world. The release
does not select anyone or start a second action.

Run `node --test tests/shift-hut-release.test.mjs` for the campaign controls
with a supplied pick. These exercise the scene handlers, Mission 2 checkpoint
continuation through turn 947, three successive releases from Mission 1 Hut
36, an empty Hut and negative input and ownership cases.
