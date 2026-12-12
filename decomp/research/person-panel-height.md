# Person panel height at inspection

## Original caller

Run `python3 scripts/check-native-person-panel-height.py "$POPULOUS_EXE"` on
the D3D executable in `decomp/exports.json` (SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`).
The probe pins the VFRA, VELE and HSPR files and supplies the loaded frame
links, element records, sprite dimensions, class-1 actor and panel storage.
It calls `00509000` with draw 14. The type-10 branch calls `0045ef70`
without interception. That routine skips layers whose flags have any of
the high twelve bits set and returns the first eligible sprite. The caller
stores its height shifted left three in the panel's signed short at +8.

All 5,472 shipped frame entries agree with the port calculation. Of these,
4,947 differ from using the frame header. These counts describe the
catalog, not the frequency with which a player sees each frame. Loader,
picking, camera projection and a complete original frame are outside the
native check.

## Mission 2 right-click

Choose All missions → Mission 2, dismiss opening messages and clear the
selection with Escape. Focus Blue Shaman 54. The Chromium replay freezes
the simulation for inspection, aims the camera along the actor's heading
and right-clicks the visible unit. No unit, animation or panel is supplied.

At `091c456930eb8f5b8740ae888a19a2acc96ff6e2` and 1440 × 1000, the
(821,386) click reaches compact frame 988, original VFRA 2554. The header
height is 33. The first layer is a four-pixel shadow with flags 516. The
first eligible piece is HSPR 6895, height 31. The panel offset changes
from 264 to 248 and the projected top from 349.125 to 352.188 CSS pixels.
The sprite still publishes header height 33 for effects and scaling.
At the opening camera bearing, frame 2544 has header 34 and piece height
33. The equal-height controls 3933 and 3934 retain offsets 208 and 216.

Run `node --test tests/person-panel-height.test.mjs tests/person-panel.test.mjs`.
The supplied DOM check uses a real campaign roster and the panel open
handler. It also checks that looking up the existing panel does not change
the captured offset and that inspecting a foreign actor cannot create one.
