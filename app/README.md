# The browser part

[docs/plan.md](docs/plan.md) says how it fits together, and [docs/mods.md](docs/mods.md) how to make a mod. The other pages in `docs/` have the numbers: [interface](docs/interface.md), [controls](docs/controls.md), [picture](docs/picture.md), [platform](docs/platform.md) with files, sound, saves and mods, [match](docs/match.md) with several players.

## Extras we keep

They help on modern machines and leave the engine alone.

| Extra key | Does | In the original |
| --- | --- | --- |
| W, A, S, D | forward, left, back, right. A switch brings back the original keys | S shows statistics, now on I. D scatters, now on R. A is a cheat tool |
| Q, E | turn. Down and up in free flight, see [controls](docs/controls.md#27-free-flight) | Q stops the arrow keys, E is free |
| Mouse wheel, keypad + and - | nearer or higher view | the wheel is ignored, + and - are in the row of the digits |
| F | the full screen, in and out, on every page, during films and the Rolling Demo | free |
| T | go to the first selected person, or home if there is none | a cheat tool |
| 7, 8, 9, 0 | take Firestorm, Earthquake, Tornado, Magical Shield in hand, if available | 7 and 0 are cheat tools |
| the key below Escape, held, with 0 | cheats on and off. Then with 1 mana, 2 free spells, 3 all spells, 4 all buildings, 5 charge all spells | Tab with F11 and a word, then Tab with F1 to F5 |

The page Controls of the settings changes the original's keys. `?cheats` in the address opens a window for the cheats of the original and for the time and weather of 2D-HD, see [settings.md](docs/settings.md), chapter 5. Shift with the key below Escape folds it.

## Browser traps

- Sound may start only after the first click or key. A film before it plays without sound.
- A stopped Web Audio source reports its end late. Free its voice at once, or a burst goes over the limit.
- In fullscreen the browser takes Esc to leave. Only Chromium lets the page keep it (`keyboard.lock`).
- While one mouse button is held, another one gives `mousedown` but no `pointerdown`.
- A browser that decodes a PNG with opacity changes the colours of half transparent pixels.
- Moving the window to another monitor changes the pixel ratio without a resize event. Look in every picture.
- Chromium without a graphics card draws in software. It is good for pictures and useless for speed.
- `Response.arrayBuffer()` and `json()` throw an error of their own when the stream inside fails. Read it piece by piece to know why (`readAll` in `files/line.ts`).
- Safari has no `for await` for streams.
- On Android with WebGPU Three.js compares depths itself (`hasCompatibility`), because many cards there do it wrongly. A shader that asks the card all the same does not compile, and its mesh is missing with nothing but an error in the console. Any browser that names itself Android gets the same shaders.
- Firefox cannot work out `mix` or `smoothstep` when all its numbers are fixed. The shader does not compile, and its mesh is missing with nothing but an error in the console. So choose between fixed numbers in TypeScript, not in a node. `naga`, the tool that Firefox uses, says so for a shader in a file.
- A page on its way out often runs no more callbacks. So the save at that moment writes without reading first.
