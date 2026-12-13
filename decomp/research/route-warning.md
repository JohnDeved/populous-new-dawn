# Destination warning for a failed route

[Mission 1 reproduction](https://github.com/JohnDeved/populous-new-dawn/issues/457#issuecomment-7675404660)
on tree `cd3681bd30a2b0b8902fb37cf97f1e044e51febc`: a Shaman order to the
disconnected middle island (packed cell 62471) entered state 33. Home displayed
English 603 in a starred Arial banner. A nearby click could instead produce the
Land Bridge suggestion without entering route recovery. Only the former
request belongs to this tooltip.

## Evidence

Use the verified EXE `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
The [static evidence from the UI draft](https://github.com/JohnDeved/populous-new-dawn/tree/88ea1da9c2b957a0ae6bf0a7734aeafdfd3d5393/decomp/research/route-tooltip)
supplies the input hashes, disassembly, normal blend assumptions and wrapping examples.
Rechecked the 40 native and blend manifest entries, 9,040 rows with executable
bytes and the frame table at 005caae8. Re-decoding the eight HFX tiles and 448
F00T3/4 glyphs against the existing border and HUD sheets gave zero mismatches
in 54,485 RGBA pixels. No imported artwork changed.

Run `python scripts/check-native-tooltips.py <verified-exe>` with the native
oracle environment. The mode 9 comparison supplies eligible globals, a
last-order cell at 0089bc26 and a frame rate. It executes 00499d90 with
0x200000 and 603 through 00499f40 into [0044d7f0](../generated/0044d7f0.c).
The formatter receives the synthetic language pointer 603. Audio 0048a050
receives (0,225,1). Both calls return through intercepts. No tutorial-history
bit is consumed. Changing the command cell after the request leaves the
copied destination intact. Four destinations at 12, 24 and 60 Hz matched
the browser helper across 1,164 [countdown](../generated/0044db60.c) visits
including expiry and the next visit. The probe does not run pathfinding,
general input gates, actual audio, text formatting or a native frame.

## Live mapping

- [004aa8b0](../generated/004aa8b0.c) writes the packed destination at
  004aa97e alongside the order turn. The browser records it on the existing
  accepted command path. A recent local failure in `initializeRouteRecovery`
  requests mode 9. The shared tooltip controller captures the request by
  identity, replacing earlier warnings and yielding to later forced requests.
- The [renderer](../generated/0044a2f0.c) centers the packed two-unit cell,
  moves 128 at view angle +512, resamples height, projects wrapped coordinates,
  rejects clip mask 0x1e and clamps the text inside the screen. The frame
  extends four pixels left/up and three right/down, so the outside border
  can clip at the screen edge. 004a24c0 uses HFX 591–598. The nearest red
  in four-byte pal0-c is index 139, RGB(255,37,0). F00T4 is used through
  screen height 600, F00T3 above it. At 1024×768 the two centered lines
  occupy 276×38 inside a 283×45 canvas.
- The browser uses its existing 24 Hz presentation clock. Ordinary pause
  allows the warning to expire in 72 eligible visits without advancing Hut
  inspection records. Game menus suspend it. The [placement reset](tooltip-release.md)
  releases both pending and acquired requests before UI publication. A spell
  cancellation or drag leaves this warning alone.
  The live region remains accessible. A new scene reacquires a pending
  current-format request with a fresh presentation lifetime. Optional absent
  or invalid destinations remain hidden. Recovery operates on the cloned world.
- Replay `node scripts/local-render/harness.mjs --browser <Chromium> --port 4432 --output <fresh-directory> --scenario scripts/local-render/route-warning.mjs --timeout 155000`.
  This uses the campaign, portrait, camera keys and mouse, compares screenshot
  pixels to a separate composition, then saves, reloads and checks Load Game.
  The adjacent `route-notice-modal.mjs` and `route-notice-replacement.mjs`
  scenarios use controlled publications and a controlled frame clock for
  menu, selector, F9, restart and stale callback coverage.

Other message types, special blend or scrolling states, original frame
throttling, all order dispatch paths and hardware rasterization remain open.
The native sound request is an observation only. The existing browser recovery
sound behavior is unchanged.
