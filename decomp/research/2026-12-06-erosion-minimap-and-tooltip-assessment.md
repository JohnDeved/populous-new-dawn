# Erosion minimap repaint and ordinary Tree tooltip fill

Runtime pin: `31277b5e195ee2025c24f5935610390b045e140a`. These are separate presentation paths; no gameplay or rendering code was changed.

## 004206d0: ordinary Erosion triggers a real terrain minimap repaint

Original Erosion `00510000 → 004983a0` calls `0044f2f0` from `0049895c` with mode bit 1. At `0044f30c` this reaches `004206d0`, which sets mask 2 at `0064f470`. The draw path tests that bit at `00420071`, enters the rebuild at `00420084`, and consumes the bit after fill at `00420831`.

In Mission 3, Shaman #46 uses the ordinary click command on head #101; the matched control omits only that command. Both produce the same initial 256 × 256 terrain RGBA submission at T595. At T596–599 the Erosion arm changes 44, 41, 39 and 38 height cells, respectively. Each turn advances the real land version once and yields one new `putImageData` terrain surface across two calls to the actual minimap draw. All four new submissions differ. The control changes no heights or versions and yields no additional terrain submission. The test calls the real terrain update, scene minimap and CPU compositor; Canvas and WebGL surfaces are instrumented. No native-process or GPU/browser pixel comparison, dirty-flag representation, other producer, or all-terrain-effects claim.

## 00516a00: ordinary English Tree tooltip window fill

On the exact original x86 component, the ordinary tooltip controller `0044a2f0` reaches the Window wrapper and the actual solid-quad leaf before the captured submission at `0047d980`. For the ordinary English Tree text at an exact 1080 × 800 viewport, it submits one untextured quad with inclusive corners (414,416) to (681,461), size 268 × 46, and ARGB `0xffbf6f17` on all four vertices. Palette index `0x98` supplies RGB (191,111,23). The late capture leaves the original palette lookup and Window function running; it is not the earlier harness that stubbed the Window function.

In sandboxed Chromium at the same viewport and exact source pin, enter Mission 1 through its menus, dismiss the campaign message and clear the initial Shaman selection with Escape. Hover the authored tree #19, a confirmed real pointer hit near (491,278) at T117. Its visible English tooltip at T132 has the expected Tree text, a 268 × 46 CSS box and 260 × 38 inner canvas. Computed background is RGB (191,111,23); the visible interior pixel (5,5) also has that RGB. No page errors or world writes. This is the ordinary filled rectangle only, not absolute placement, border artwork, alternate renderer, native edge rasterization, font lookup equivalence, or screenshot parity. Different diagnostic values for A and space do not justify adding a separate font assessment when both shipped values are equal.
