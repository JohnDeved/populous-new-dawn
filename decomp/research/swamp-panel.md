# Owned Swamp inspection (#1535)

A neutral right press (action `0x72`) reaches `0047ae00(1,1)`. After the
object and building misses, `0049a220` considers the newest local trap in
range. The trap center uses even cells. The cursor keeps both low cell
bits, including at the wrapped three-cell limit. Reuse the Shift-right
lookup, leaving deletion to that separate release action.

The D3D probe supplies a single class 7 model 18 object, draw 52. With
the cursor at `0x195d`, `00504060` requests a secondary object (10,3),
initializes kind 12 at phase -1 with a 16-frame hold and zero offset,
then the caller requests a marker at the trap center. The probe intercepts
allocation, marker submission and terminal drawing calls. It does not
verify physical slot allocation, audio playback or the full original game
loop. The browser uses its existing panel and secondary reservation limits.

`00504bc0` draws ten HFX81 marks. The first N are solid with a shadow
for N victims. The rest are faded. The row spacing uses HFX75. The native
size fields read 96 by 62, but the second row puts the 34-pixel HFX52
tail at y=56. Keep the 96 by 90 submitted extent in the browser canvas.
The existing HFX81 alpha mask supplies the palette-172 variants.

## Reproduce

Run the local renderer with `POPULOUS_URL` set to its origin. Use a
disposable browser context and an empty output directory.

```sh
node scripts/check-browser-swamp-panel.mjs "$OUTPUT"
python scripts/check-native-swamp-panel.py "$EXE" "$OUTPUT/pixels.json"
```

The Mission 14 check focuses charging with Ctrl-right, waits for a shot,
casts at (87, -33), clears selection and holds right over exposed ground
two cells west. The camera and clock are controlled. Units, mana, spell
stock and victims come from play. At four kills, compare the live canvas
to the four-kill layout, then compare all eleven layouts to the original
draw calls and HFX pixels with the shared one-byte alpha tolerance.
Check expiry, menu Save / Load and four turns of continuation, then
reinspect and remove with Shift-right. The ten-kill draw is a boundary
control because the simulation retires a spent trap.

D3D SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
HFX0-0 SHA-256 `681eb1734fd73f86a6a52a8540415ec69a241a378161b60e9c9da1263d4ee0bf`.
