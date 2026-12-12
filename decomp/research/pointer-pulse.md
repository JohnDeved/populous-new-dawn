# Active pointer hover (#214)

The [display loop](../generated/004a4450.c) increments
`sprite_animation_counter` before drawing. The
[polygon dispatcher](../generated/004673b0.c) invokes
[00475860](../generated/00475860.c) in case 23. With an active ID, the
ordinary two-layer bracket pulse uses the absolute difference between the
unsigned counter modulo 12 and twice its remainder modulo 6. The four-layer
acknowledgment is a separate branch on even frames.

Run `python -B scripts/check-native-pointer-brackets.py EXE` with the
verified D3D executable, AL and palette. The probe supplies bounds, active
and acknowledgment IDs and frame numbers. It intercepts final line
submission. It checks 1,024 cases against the port including unsigned wrap,
and separately exercises the five visits of 004b0080.

For the mounted path, serve the game with the local Vite configuration
and run `POPULOUS_URL=http://127.0.0.1:4338 node scripts/check-browser-pointer-pulse.mjs OUTPUT`.
The check enters stock Mission 2 through All missions, settles the opening
and hovers over the live Shaman. The camera is centered and the scene clock
is stepped by 1/24 second at normal speed. Neither the picker nor the
animation frame is replaced. The expected opacity bytes come from the
existing native fixture. The test checks the actual SVG path over two
cycles, including 24 presentations in 12 game turns, and saves both extrema.

The [initial observation](https://github.com/JohnDeved/populous-new-dawn/issues/214#issuecomment-7649951594)
also compared all 26 sampled frame values directly with 00475860.
The audit counts presentation visits under the browser clock convention.
It does not establish original wall time, paused behavior, pixel-identical
rasterization, acknowledgment lifetime or the original picking route.
