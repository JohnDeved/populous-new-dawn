# How the browser part fits together, and what is left of phase 3

`PLAN.md` wins over this page. The documents next to it hold the numbers of each part: `interface.md`, `controls.md`, `picture.md`, `platform.md`, `settings.md`, `match.md`. `mods.md` is for makers of mods. `bridge/README.md` describes the connection to the engine.

**Words.** A **turn** is one step of the engine, 12 per second. A **tick** is one picture of the original, 40 per second. A **picture** is one drawn frame of our display, at any rate. A **unit** is one pixel of the original at 640 x 480.

## 1. In short

1. **Everything runs on the main thread.** A turn takes 0.1 ms or less as a rule, the slowest under 1 ms.
2. **The game runs 40 ticks per second like the original, and fewer where the original slows itself down.** The display shows it blended, one tick late, at its own rate.
3. **C decides, TypeScript shows.** What changes the game's memory, or decides something from it, is the original's converted code. What needs pixels, sounds or the browser is new TypeScript.
4. **One canvas for all that the original has.** Three.js draws the world on it, and the painted interface over it in the same picture. React is only for new windows of our own.
5. **Every element of the interface is a list of draw items.** The original gives the same list for the same moment, so a test compares the two in Node.
6. **One way to change things, for mods and for us:** a named place with `before`, `after` and `replace`.

## 2. Folders, and who may import whom

| Folder | Holds | May import |
| --- | --- | --- |
| `engine/` | the engine in C and C++, `names.json`, `build.py` | |
| `docs/original/` | documents about the original program | |
| `tests/` | `original/` has the original in the emulator and all comparisons with it, `player/` plays by itself, `page/` tries the running page | `bridge/`, and the parts it tests |
| `bridge/` | the connection to the engine. No browser, no React, no Three.js | nothing outside |
| `app/parts.ts` | types: what the parts offer each other | types only |
| `app/screen.ts` | size of the window, the one scale | `parts.ts` |
| `app/late.ts` | gets program files that are only needed later, and waits for those that are not there yet | |
| `app/zip.ts` | reads and writes zip files, for mods and reports | |
| `app/start/` | what the page shows and does before the program has come. The build puts it into `index.html` | nothing |
| `app/main.tsx` | starts everything and draws each picture. The only file that knows all parts | everything |
| `app/flow.ts` | which screen is on, from the title page to the credits; runs the ticks and loads files | `bridge/`, `parts.ts` |
| `app/settings.ts`, `app/own-settings.ts` | what the player has set, and what the browser keeps of it; our own settings besides those of the picture. See `settings.md` | `bridge/`, `parts.ts`, `full-screen.ts`, `frame.ts` |
| `app/full-screen.ts` | the one way into the full screen and out | |
| `app/frame.ts` | where the game is in the window: all of it, or 4:3 with black bars | |
| `app/front.ts` | whether another window is in front | |
| `app/files/` | fetches packs, also over a bad line, and gives out the game's files | `parts.ts` |
| `app/notes.ts`, `app/careful.ts` | what the page itself says and shows, such as a lost line; an error costs only the part that made it | `files/line.ts`, `parts.ts`, `late.ts` |
| `app/picture/` | land, models, people, effects, sky, globe, map, star map | also `three` |
| `app/interface/` | panel, messages, menus, star map, encyclopaedia, result, credits, films | |
| `app/controls/` | mouse, keyboard, touch, the camera under the player's hands, own keys | |
| `app/sound/` | voices, ambience, music | |
| `app/match/` | the room of a match of several players, and the line to it. See `match.md` | |
| `app/saves/` | saved games, the automatic one | |
| `app/mods/` | finds, loads, orders and removes mods, and makes the `Api` that each gets. See `mods.md` | |
| `app/windows/` | new windows, made with React, such as the settings. The card for a new version in `update/` does without it | also `react` |
| `mods/` | a folder for each mod that comes with the page | [types](../../mods/types.ts) only |
| `app/developer/` | missions, performance display, speed test, recordings, reports of players, viewer of scenes | `scenes.tsx` also `react` |
| `tools/` | `pack.ts` (game files), `types.ts` (types from `names.json`), `page.ts` (a picture of the page), `looks.ts` (the film for new players), `speed.ts` (the speed test without a window), `speed-compare.ts` (two of its reports), `keep.ts` (old files in a new release) | |

A part imports from `bridge/`, `parts.ts`, `screen.ts`, `late.ts`, `zip.ts` and itself. **The parts never import each other.** They meet through `parts.ts`, and `main.tsx` hands them over. `app/imports.test.ts` fails on a breach. The interface is `.ts` files; only React components are `.tsx`, because Node runs the tests without a build.

`pnpm run dev` serves the packs, the built engine and the reference scenes. The address chooses what the page shows:

| Address | Shows |
| --- | --- |
| nothing | the title page, as in the original |
| `&welcome`, `&nowelcome` | a new player chooses graphics and gameplay before all else, also with a mission or a match in the address. The first asks everybody, the second nobody, for programs that test |
| `?mission=5` | a mission |
| `?mission=5&campaign` | the star map of a campaign in which all missions before this one count as won. The campaign goes on from there |
| `?watch=speedrun-1`, `?watch=/work/report.zip` | a recorded game, also from the report of a player |
| `?missions`, `?levels` | a row with all missions; the original's own list of them |
| `?scene=box` | a saved moment of the original. `&run` lets it go on, `&part=0.4` shows it between two turns |
| `&crowd=4000` | each mission begins with a battle of so many more people of two tribes, on the widest field of its map, and the camera goes there. Others come for those who fall, so it goes on. With more than about 15,000 a smaller share fights, because orders and places for fights run out. Without `mission` it is mission 16, which has the widest. Without saves and reports |
| `&exact`, `&webgl`, `&world` | the look of the original's card, the second backend, the world without the interface |
| `&state`, `&performance`, `?speedtest`, `?speedtest=HD day,HD night` | numbers. The speed test can play some of its scenes only |
| `?mods=example`, `?mods=off` | with these mods in place of those that are on, or without any |
| `?match=CODE` | the room of a match, see `match.md` |
| `?viewer` | the original's pictures of all scenes next to ours |

## 3. C or TypeScript?

Ask in this order:

1. Does it change the game's memory, or decide something from it, such as "may this be clicked", "which text", "does this order work here"? **C.** Convert the original's function.
2. Does it need pixels, browser events, sound buffers or files? **TypeScript.**
3. Both? Cut it: C gives the numbers, TypeScript shows them.

- **No part keeps for itself what the original keeps in memory:** open tab, held button, page of the encyclopaedia, scrolling. So tests can start from any saved moment, saves hold everything, and mods find it.
- **Tables stay in the game's memory:** keys, buttons, menus, messages, sound cues. Read them there by name, do not copy them.
- **Reward flights are C.** They look like drawing, but at the end they decide in which turn the player gets the reward. C counts in the picture of 640 x 480, and we draw the same path to the real place of the button.
- **Layout is TypeScript,** also where the original's layout writes into memory. `game.answers` tells C what it asks for, such as the places of the buttons in a message box.

## 4. The connection

- **`Game`** (`bridge/game.ts`): start of a mission, ticks, orders, input, reading and writing by name, saves. `tools/types.ts` writes the types of all records, globals and functions from `names.json` before every check. So a wrong name is a type error, in mods too.
- **Reading fast:** a view of a record is fine for some hundred reads per turn. Code that reads all objects asks once for the offsets. Never keep `engine.bytes`: the memory can grow.
- **Hooks:** every function of the engine has a slot, and a mod puts `before`, `after` or `replace` into it. A hook is off after its first error, the mod after its third.
- **Events:** calls that leave the engine, listed in `bridge/events.ts`, and `mission`, `tick`, `turn`, `restored` from the loop.
- **`Places`** (`bridge/places.ts`): the same words for layouts, actions and sound cues. Our own parts register there too, so a mod reaches every element of ours. `instead` says which functions of the original a layout stands for; `tests/original/lists.ts` compares it with what these drew.

### Hooks and clean C++

Today every function is its own file, so every call goes through its slot. Clean C++ puts many functions into one file, and then the compiler copies small ones into their callers, where no hook sees the call. So, before the first C++ file:

- Every rule function is `extern "C"` and weak (`[[gnu::weak]]` in its declaration). With it all calls stayed, in a test with one file. `-fno-inline` is not enough.
- A function takes and gives only numbers, `enum class` values, pointers and references. A small record passed by value becomes a pointer in WebAssembly.
- `wasm.py` writes the shape of each function into a list next to `names.json`, and the build stops when a shape changes without a change of that list.
- `static` helpers have no name for mods. The original does not have them either.

## 5. Loop and blending

**The clock** (`bridge/clock.ts`) gets the time and says what is due.

- A tick takes 25, 41, 50 or 71 ms: normal, a flight led by a script, a reward that flies, the demo. The bits are in `frame_limiters`, and the C sets them. A turn is due every 83 ms and runs in the first tick after its time.
- More than 0.25 s behind, or the page was hidden: the missing time is forgotten. The original loses turns then; ours never sees it.
- Pause, message box and speed setting need nothing here. The C handles them.

**One picture** (`main.tsx`, `flow.ts`): the hands move the camera; each tick that is due tells the engine what is under the pointer, runs `game.tick` with the waiting keys and clicks, and then the `tick` of all parts; last comes the `draw` of all parts with the same moment. A click is picked at once, on the picture that the player sees, and waits for the next tick.

**With improved gameplay a click brings its tick with it** (`Controls.hurries`): the next tick runs whole in the next picture, up to a tick before its time, and so do its sound, its mark and the look of the panel. At most one tick is ahead, so the game is no faster. Which ticks there are and which of them have a turn stays the same, also in a recording. The shown time stays the same too: `tickPart` begins below 0, on the way to the tick before, and what is blended goes on from there. Turns show exactly when they always do. Clicks on the world that come while a tick is ahead need none: `Controls.hear` gives them to the engine between two ticks (`controls.md` 6). One case waits for its time: a tick with a turn, while the turn before is not shown yet. That can only be while ticks are long.

**Everything is shown as it was one tick ago.** So the end of every step is known, and nothing has to be guessed.

| What | Shown |
| --- | --- |
| People, buildings, shots, waves | from the turn before to the shown turn. Take places over in `turn()`, not in `tick()`: it comes when the shown time gets there |
| Camera from C, globe, message tabs, a box that grows, rewards that fly, credits | between the last two ticks |
| Pictures of an animation, blinking, steps of opacity | jump with the tick, as in the original |
| The player's own hands, also the corner of a selection box | at once |

**The camera** (`app/controls/camera.ts`): flights, following, changes of the view, the globe and tours are C, 40 times per second, and blended. The player's hands are TypeScript for every picture. They go in through hooks, so the C still sees the keys and ends flights as it should.

**The screens** (`app/flow.ts`): `interface_state` says which one is on: 2 a mission, 7 the menus, 10 the star map, 12 the credits. The engine asks for another one. The flow loads its files, tells all parts that it begins, and runs its ticks. A film stands over all of it, and the game waits.

## 6. Data

- `files.read(path)` answers at once from memory. The C loaders, picture, interface and sound all use it, and files of mods come first. `tools/pack.ts` checks each game file against its known hash and writes the packs. `platform.md` 1 has the rest.
- **The memory at program start** needs no emulator: `start.bin` holds the tables of the program without its code, and the original's own start is converted. `bridge/README.md` says how.
- **A save** is a copy of the parts of the memory that change, and goes on exactly. See `platform.md` 3.

## 7. Screen

```
own    = min(width / 640, height / 480)      real pixels per unit, not rounded: the interface always has this size
scale  = own / seen                          the world. `seen` is 1, or up to 2 if the player wants to see more of it
units  = window size / scale                 so 853 x 480 on a 16:9 screen
view   = everything right of the panel (100 units)
```

- World and interface have the same scale, unless the player wants to see more of the world. More land shows at the sides.
- **The panel can be gone:** after the end of a mission, in the demo, and on all screens without a world. Read `screen.panel`, never write 100.
- Lay out in whole units and multiply once.
- C keeps thinking that the screen is 640 x 480. `controls` gives it the pointer so that it scrolls only at the real edge.
- **Nothing of the world is drawn behind the left panel.**

## 8. Tests

| Test | Compares | Needs the game's files |
| --- | --- | --- |
| `pnpm run check` | types, style, tests in Node: clock, blending, hands, line breaks, voices, campaign, mods, imports, saves, a recorded game | most tests; without them they are left out |
| `tests/original/browser.py`, `tests/original/input.py` | our turns and ticks with the original, byte by byte, with orders, keys and clicks | yes |
| `tests/original/replay.ts`, `tests/original/replay.py` | recorded games, in ours and in the original | yes |
| `tests/original/lists.ts`, `tests/original/menus.py`, `tests/original/sequence.py`, `tests/original/stars.py`, `tests/original/book.py` | the interface: what is drawn for the same memory, and what each tick does | yes |
| `tests/original/paint.ts`, `tests/original/look.ts`, `tests/page/flight.ts` | pixels: of the painter, of the world, of what flies | yes |
| `tests/original/turning.ts` | the camera turns around every kind of model | yes |
| `tests/original/models.ts`, `people.ts`, `marks.ts`, `camera.ts`, `globe.ts`, `sound.py` | triangles, people, marks, camera, world view, voices | yes |
| `tests/page/round.ts`, `campaign.ts`, `end.ts`, `settings.ts`, `saves.ts --page`, `page-hands.ts`, `fingers-page.ts`, `report.ts`, `full-screen.ts`, `buttons.ts`, `windows.ts`, `lost.ts`, `tabs.ts`, `line.ts`, `release.ts`, `rolling.ts`, `mods.ts` | the running page, with the real mouse, keyboard and fingers | yes |

- **Same memory.** `tests/original/picture.py` saves the memory together with the original's picture, and our drawing starts from it. So a difference is always our drawing, never the game. `tests/original/scenes.txt` lists the scenes.
- The judge runs without mods and extras. [tests/README.md](../../tests/README.md) has all commands.
- Emulator, build, browser and speed runs take turns on this machine.

## 9. What is left of phase 3

| Step | Done when |
| --- | --- |
| **Touch** works, `controls.md` 8 | the owner has played on a real tablet |
| **Weak devices:** which choices of `picture.md` 12 they need | numbers from the owner's devices, see `picture.md` 15 |
| **Light, shadows and water** as choices, one at a time in the order at the end of `picture.md` 12 | off: the standard picture is unchanged |
| **Preview address** on the owner's Cloudflare account | the owner has approved its workflow |
| **Long games** with random orders in all missions | 1,000 turns match in each |

The tutorial starts from the main menu; that it matches to its end belongs to phase 4.

| Risk | Answer |
| --- | --- |
| Shaders behave differently on some real cards | the owner tries new steps on his devices, not at the end |
| Names in `names.json` change under others | small changes, alone, and named in the report |
| A hook stops working when its function becomes C++ | the rules in chapter 4, and a mod in the judge that hooks every function and counts the calls |

**Not tried by anybody:** Safari, Firefox, the tutorial to its end.

## 10. Decisions

**Decided**

- The original's files are not in the repository, because it is public. Every build downloads them and checks their hash (`tests/original/get_game.py`).
- W, A, S, D move the camera from the start; a switch brings back the original keys.
- No double click, one order per turn. A queue for lost clicks goes on the list of fixes for phase 6.
- The original's options are a page of our own, see `settings.md`.
- Rolling Demo and Coming Soon play as in the original. Multiplayer leads to a page of our own, see `match.md`, because the internet service of the original is gone. Quit asks as in the original and leads to the title page.

**What we have now, until the owner says otherwise**

| Question | Now |
| --- | --- |
| Large screens: one scale, or more land with tiny people and texts as in the original | one scale. `View` in the settings shows more of the world, and only that smaller |
| Sides of the menus on wide screens | the wall goes on, `interface.md` 8.1 |
| Smooth edges | on, with a choice of ways; off by itself where pixels are too small to see |
| Automatic save | on: every three minutes, on the star map, and when the page is hidden. Each tab has its own places. Saves as files with `?saves` in the address |
| Edge scrolling | on, with a setting for only in fullscreen, and never |
