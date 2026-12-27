# The browser part

Notes for phase 3 that the original program cannot tell us. They come from the old version (commit `77228bbf`) and were not measured again.

## Extras we keep

They help on modern machines and leave the rules alone.

| Extra key | Does | In the original |
| --- | --- | --- |
| W, A, S, D | forward, left, back, right. A switch brings back the original keys | S shows statistics, now on I. D scatters, now on R. A is a cheat tool |
| Q, E or right mouse drag | turn | Q stops the arrow keys, E is free; a right press inspects, its release deselects |
| Mouse wheel, keypad + and - | nearer or higher view | the wheel is ignored, + and - are in the row of the digits |
| F | the full screen, in and out, on every page and during films | free |
| T | go to the first selected person, or home if there is none | a cheat tool |
| 7, 8, 9, 0 | take Firestorm, Earthquake, Tornado, Magical Shield in hand, if available | 7 and 0 are cheat tools |

**Size of the interface.** The original stretches the panel to the screen, X and Y separately. We scale both by one factor, at most `min(width / 640, height / 480)`. The automatic size rounds this down to a half step, from 1 to 2.5, and the player can choose a fixed size.

## Modern screens

- **Colours are raw screen values.** The original filters, lights and blends palette colours as they are, without gamma steps. In Three.js: palette textures without a colour space, no output conversion, no tone mapping, no mipmaps. Otherwise light and half transparent parts come out wrong.
- **Sprites stay data.** A browser that decodes a PNG with alpha changes the colours of see-through pixels.
- **Wide views, presets 0 and 3:** the drawn part of the land ends inside the picture. Widen only the x values of its corners. Moving the near or far edge fills the picture with false ground from behind the camera. Far out, the curvature term overflows 32 bits. Limits: `widenGroundBounds` in the old `app/viewport-bounds.ts`.
- **Round views, preset 2 and zooming (and preset 3 at 640 x 480):** add the cells next to the edge that can still reach the screen (`DisplayGroundFootprint`, same file).
- **Sky:** it ends at the horizon row. Continue its lowest pixel row to the bottom, or gaps beside the land show the clear colour.
- **Menu backgrounds** are 640 x 480. Cropping them to fill very wide screens was tried and rejected: the face becomes a close-up with the title on it.
- **Moving the window to another monitor** changes the pixel ratio without a resize event. Check it every frame.
- **Speed:** one draw call per sprite layer cost 12.7 ms per frame with 215 selected people on an Apple M5. Batch them. The constant depth per command makes that possible without changing the order.

## Browser traps

- Sound may start only after the first click or key. If the browser refuses sound for the opening film, play it muted.
- A stopped Web Audio source reports its end late. Free its voice at once, or a burst goes over the limit.
- In fullscreen the browser takes Esc to leave. Ignore Esc in the game for about 250 ms, or it also opens the menu.
- Headless Chrome draws in software. It is good for pictures and useless for speed.
