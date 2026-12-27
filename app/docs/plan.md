# Building plan for phase 3: playable in the browser

This page joins the four documents next to it: `interface.md`, `controls.md`, `picture.md`, `platform.md`. They hold the numbers. This page says how the parts fit together, who decides where they disagree, and who builds what in which order. Where it disagrees with them, this page wins. `PLAN.md` wins over all.

**Marks.** **[T]** tried for this plan. **[D]** tested by the author of the named document. **[P]** a proposal nobody has tried.

**Words.** A **turn** is one step of the rules, 12 per second. A **tick** is one picture of the original, 40 per second. A **picture** is one drawn frame of our display, at any rate. A **unit** is one pixel of the original at 640 x 480.

## 1. The plan in short

1. **Everything runs on the main thread.** In Chromium a typical turn takes 0.1 ms or less, the slowest under 1 ms after the first [T]. A worker would gain nothing and would take direct access away from mods (chapter 5).
2. **The game runs 40 ticks per second like the original, and fewer where the original slows itself down (chapter 5). The display shows it blended, one tick late,** at its own rate. This one rule covers people, camera flights, view changes, message tabs and menus.
3. **C decides, TypeScript shows.** What reads or changes the game's memory and has no pixels stays converted C. What draws, sounds, or talks to the browser is new TypeScript. This keeps the original's behaviour and saves thousands of lines.
4. **Every element of the interface is a list of draw items.** The original gives us the same list for the same moment. A test compares the two lists in Node, without a browser.
5. **One way to change things, for mods and for us:** a named place with `before`, `after` and `replace`. It works the same for rules, interface, keys, sounds and shaders.
6. **The game can start without the emulator.** Only 59 named ranges of memory differ in a way that matters from what lies in the program file. With them all 25 missions run like the original memory, also with random orders [T, chapter 6].
7. Expected size: about 16,000 lines of TypeScript. The limit is 25,000.

## 2. Folders, files and who may import whom

```
original/            the rules in C, names.json, build.py, wasm.py, documents
judge/               the original in the emulator, and all comparisons with it
game/                the connection to the rules. No browser, no React, no Three.js
app/
  main.tsx           starts everything and runs the loop. The only file that knows all parts
  parts.ts           types only: what the parts offer each other (chapter 4)
  screen.ts          size of the window, the one scale, place of the world view
  files/             packs, reading game files
  picture/           Three.js: land, models, people, effects, sky, globe, map
  interface/         painted: panel, messages, menus, star map, encyclopaedia
  windows/           React: new windows that the original does not have
  controls/          mouse, keyboard, touch, camera under the player's hands
  sound/             voices, ambience, music
  saves/             saves, options
  mods/              finds, loads and removes mods
  developer/         mission list, spells, speed test, judge view
mods/example/        one small mod that uses every kind of access
tools/               pack.ts (game files), types.ts (types from names.json)
```

| Folder | May import |
| --- | --- |
| `game/` | nothing outside `game/` |
| `app/parts.ts` | types from `game/`, `react` and `three` |
| `app/screen.ts`, `app/files/` | `game/`, `parts.ts` |
| `app/picture/` | `game/`, `parts.ts`, `screen.ts`, `three` |
| `app/interface/` | `game/`, `parts.ts`, `screen.ts` |
| `app/windows/`, `app/developer/scenes.tsx` | `game/`, `parts.ts`, `screen.ts`, `react` |
| the rest of `app/developer/` | `game/`, `parts.ts`, `screen.ts` |
| `app/controls/`, `app/sound/`, `app/saves/`, `app/mods/` | `game/`, `parts.ts`, `screen.ts` |
| `app/main.tsx` | everything |
| `judge/*.ts` | `game/`, and the parts it tests |
| a mod | nothing. It gets everything as an argument |

**The parts never import each other.** The picture does not know the interface, the sound does not know the picture. They meet through `parts.ts`, and `main.tsx` hands them over. One short test reads all import lines and fails on a breach.

### Size

| Part | Lines, about | | Part | Lines, about |
| --- | ---: | --- | --- | ---: |
| `game/` | 1,800 | | `app/saves/` | 300 |
| `app/main.tsx`, `parts.ts`, `screen.ts` | 500 | | `app/mods/` | 450 |
| `app/files/`, `tools/` | 500 | | `app/developer/` | 350 |
| `app/picture/` | 3,900 | | tests and `judge/*.ts` | 1,600 |
| `app/interface/` | 5,200 | | styles | 100 |
| `app/controls/` | 800 | | **Together** | **about 16,000** |
| `app/sound/` | 550 | | | |

### What step 0 settled

- **The interface keeps nothing for itself that the original keeps in memory:** open tab, held button, page of the encyclopaedia, scrolling. A layout reads only the memory and the screen. So tests can start from any saved moment, saves hold everything, and mods find it.
- **The control panel runs on the original's tables.** `buttons` holds all live buttons with place, state, and the function that draws them. The functions that open panels, press buttons and count their steps (`step_hud`, `press_button`, `open_panel`, `create_button`, `init_hud`, the tabs) decide, so step 8 converts them to C. The events for them go away.
- `layouts.add(name, layout, { instead: ['draw_tribe_icon'] })`: `instead` names the original's functions, or addresses such as `4a1e90`, exactly as in the lists of `judge/picture.py`. `node judge/lists.ts` compares.
- The interface is `.ts` files, only React components are `.tsx`, because Node runs the tests without a build.
- `pnpm run dev` serves `.tools/game` under `/game/`, the built rules under `/rules/` and the reference scenes under `/reference/`. `?scene=box` shows a saved moment, `&run` lets it go on. `node tools/page.ts` takes a picture of the page.

## 3. What the documents say differently, and what counts

| Question | Said | Checked | Decision |
| --- | --- | --- | --- |
| Are the functions behind the controls missing in C? | `controls.md` 6.4 and `platform.md` list them as missing | They are in `game`'s branch (commit `6e54fb993`): box selection, orders, `find_follow_angle`, `unlock_next_levels`, `selection_voices`, `load_model_bank_files`, `read_levels_const`, `update_cell_shading`. Still missing: `load_game_sprites`, `handle_input`, `handle_key`, `handle_mouse_button`, `match_key_binding`, tooltip texts, camera shake | Use the C. Convert the missing ones as in chapter 10 |
| Who turns a click into an order? | `controls.md` 6.5: new TypeScript for `process_cmd`, `issue_click_order`, box, groups, tools | All of them are converted and gave the same state as the original in random clicks and keys [D, core] | C. TypeScript says what is under the pointer and which button or key changed |
| Who owns the key table? | `controls.md` chapter 5 lists it; `interface.md` wants tables copied into TypeScript | The table sits in the game's memory: `default_key_bindings`, 188 rows, 165 actions, 34 small test functions [T] | Read it from memory. Convert the test functions to C. Our file only holds the extra keys and the player's own |
| Tables for buttons, menus, messages, sound cues, draw types | `interface.md` 15: a script writes them into a TypeScript file | They are part of the memory the game starts with | Read them from memory by name. No copies. A mod can change them there |
| Who moves the camera? | `controls.md`: all new TypeScript. `game/`: converted C | Both work. One hook on `step_camera_input` lets our own movement in and keeps the rest of the C, such as "a key ends a flight" [T] | Hands (keys, edge, middle mouse, touch): TypeScript, per picture. Flights, following, view changes, globe, opening, result, scripts: C, per tick, blended. See chapter 5 and the owner's question 1 |
| 40 ticks always? | `interface.md`, `picture.md`: always. `original/docs`: 24 in script flights, 20 while a reward flies, 14 in the demo | The bits are in `game_state.frame_limiters`, and the C sets them. 40 is the start value of `frame_rate_limit` | The clock follows these bits. `frames_last_second` gets the same number. Steps that are counted from it change too: a message box that opens in a script flight takes 4 steps, not 8 |
| Who gets a click on the panel? | `interface.md` 14 and an earlier version of this page: real, invisible `<button>`s. `parts.ts`: `Interface.press` | Both at once would run a click twice. The original acts on the press, in a fixed order. `PLAN.md` drops accessibility extras | One way only: `controls` listens on the window and asks `Interface.press` first. The interface is painted into the world's canvas, so nothing lies in between. No `<button>`. Clicks in the new windows of `app/windows/` stay there |
| Pictures lost when slow | The original loses turns below 12 pictures per second | | We catch up to 0.25 s, then drop the time. The game never sees it |
| Fall of message tabs, growth of the message box | `interface.md` gives the formulas | `step_messages`, `step_message_box` and `picture()` in `game/` already do it | C moves, the interface reads and blends |
| Campaign rules | `platform.md`: 40 lines of TypeScript | `unlock_next_levels` and `store_level_in_campaign` are in C | C. `campaign.json` becomes a test |
| Scale of panel and world | `interface.md`: `k`. `picture.md`: `S`. `app/README.md`: half steps | `k` and `S` are the same number for every window | One number, in `screen.ts` (chapter 7) |
| Fine land, 32 texels | `picture.md` asks the owner | `PLAN.md` already says "the original's own high landscape detail" | 32 is standard. 16 only for weak devices and one test |
| Does a loaded game go on exactly? | `platform.md` asks the owner | `PLAN.md`: "a save is a copy of the state" | Yes |
| What happens when a hook fails? | `game/`: report and call it again next time. `platform.md`: switch it off | A hook can run 300 times per turn | Off after its first error. The mod is off after its third |
| Arguments of hooks | `game/`: a list of numbers. `platform.md`: by name | About half of the 1,650 functions have names for all their arguments. `rules.json` does not hold the names yet | Both: `call.args[0]` always, `call.vehicle` where the name is known. The names come from `params` in `names.json`, not from the C text, so cleaning a function cannot change them |
| Random numbers of sounds | the original draws them from `cosmetic_random` | | The sound has its own. The bit "a sound is playing" stays 0 (`platform.md`) |
| Name `picture()` in `game.ts` | means a tick | It would be confused with `app/picture` | Rename it to `tick()` |

`original/docs/interface.md` and `drawing.md` get the corrections of `interface.md` 17, `picture.md` 2, `controls.md` 1 and `platform.md`. That is part of step 0.

## 4. The connection, in types

### Rules: the class `Game`

It exists and works. These are the changes.

```ts
// game/game.ts
class Game {
  static async create(program: Program, options: Options): Promise<Game>  // memory as after program start
  start(mission: number, how: 'campaign' | 'single'): void
  tick(input: { turn: boolean; controls(): void }): void                  // today: picture()
  turn(): void                                                            // for the judge
  readonly tickLength: 25 | 41 | 50 | 71                                 // milliseconds, from frame_limiters: normal, script, reward, demo

  // Reading. All names and types come from original/names.json
  read<N extends GlobalName>(name: N): number
  write<N extends GlobalName>(name: N, value: number): void
  view<R extends RecordName>(record: R, address: number): Records[R]
  list<R extends RecordName>(global: GlobalName, record: R): Records[R][] // tables: menus, sound_cues, messages
  object(id: number): Records['object'] | undefined
  each(kind: ObjectClass, visit: (object: Records['object']) => void): void
  text(number: number): string                                            // from the language file, mods included
  readonly player: Records['tribe']

  // Doing
  order(command: number, first?: number, second?: number): void
  action(number: number, first?: number, second?: number): void
  key(code: number, down: boolean): void                                  // new: the original's key table, in C
  point(pointed: Pointed): void
  pressBoxButton(place: number): void

  // Saving
  save(): Image
  restore(image: Image): void
}
```

- **State views.** `tools/types.ts` writes `game/names.d.ts` from `names.json`: one interface per record, the names of all globals and functions. The file is made before every check and is not committed. A wrong field name is then a type error, also in mods.
- **Speed.** A view is fine for a few hundred reads per turn. The picture reads all objects per turn, so it asks once for the offsets (`rules.offset('object', 'x')`) and reads with the `DataView`.
- **Never keep a view of `rules.bytes`.** The memory can grow. Ask again each tick.

### Hooks and events

```ts
interface Call { args: number[]; result: number; skip: boolean; [name: string]: ... }  // exists, plus names. Pointers give a view, made only when read
interface Hook {
  before?(call: Call): void
  after?(call: Call): void
  replace?(original: GameFunction, ...args: number[]): number | void
  priority?: number
}

mod.hook('init_person', { after: ({ args: [at] }) => { game.view('person', at).life *= 2 } })
mod.hook('add_mana', { before: call => { call.args[1] *= 2 } })          // or call.amount
mod.on('play_sound', (object, cue, flags) => ...)
```

Events are the calls that leave the rules. `game/events.ts` lists them with their arguments. A few more come from the loop, with the same `on`:

| Event | When |
| --- | --- |
| `mission` | a mission stands and is about to run |
| `tick`, `turn` | after each |
| `outcome` | won or lost, with the tribe |
| `restored` | a save was loaded: forget everything you remembered |

### Hooks and clean C++

Today every function is its own file, so every call goes through its slot. Clean C++ puts many functions into one file. Then clang copies small ones into their callers, and the hook is never called. I tried it with the flags of `wasm.py`: from one test file **all** calls between its functions disappeared [T]. So, before the first C++ file:

- **Every rule function is `extern "C"` and weak** (`[[gnu::weak]]` in its declaration). With it all calls stayed [T, one test file, not yet the whole build]. `-fno-inline` is not enough: a function that always returns 1 was still dropped [T].
- **A function takes and gives only numbers, `enum class` values, pointers and references.** A small record such as a cell, passed by value, becomes a pointer in WebAssembly [T]. The mod would get an address where it had a number. Local variables may use such records freely.
- `wasm.py` writes the shape of each function (parameters, result) into a list next to `names.json`. The build stops when a shape changes without a change of that list.
- `static` helpers have no name for mods. That is right, because the original does not have them either.

**Functions of the original that we write in TypeScript** have no slot. "Hook every function by name" must still lead somewhere. So each of our places says which originals it stands for: `layout.add('messageBox', draw, { for: ['some_text_rendering_2', 'lay_out_message_box'] })`. `api.hook('some_text_rendering_2', ...)` then fails with the message "now `interface.layout` messageBox". The developer menu shows the whole list. It is also the list a reviewer needs.

### The parts

`app/parts.ts` holds only types. The lead owns it. A change needs one message to the lead, not a discussion.

```ts
/** What the main loop calls. */
interface Part {
  mission?(): void            // a new mission or a loaded save stands in memory
  tick?(tick: Tick): void     // after game.tick
  draw?(moment: Moment): void // once per picture
}
interface Tick { turn: boolean; seconds: number }          // seconds: length of this tick, 0.025 as a rule

/** One picture. All parts use the same numbers, so nothing slides against anything else. */
interface Moment {
  dt: number                  // seconds since the last picture
  tickPart: number            // 0 to 1 between the last two ticks
  turnPart: number            // 0 to 1 between the last two turns
  camera: Camera              // with fractions
  screen: Screen
}
interface Camera {
  x: number; y: number; angle: number
  curvature: number; scale: number; pitch: number; centreX: number; centreY: number; horizon: number
  preset: number; globe: number               // 0 ground, 1 globe
  shake?: { x: number; y: number; angle: number }
}
interface Screen { width: number; height: number; scale: number; pixels: number; panel: number }  // units; pixels per unit

interface Picture extends Part {
  project(x: number, y: number, height: number): { x: number; y: number } | undefined   // units on the screen
  pick(x: number, y: number): Omit<Pointed, 'onPanel'>
  /** For the sound: triangles in the near half, and who is in view. */
  readonly heard: { all: number; sea: number; low: number; high: number; trees: boolean; shield: boolean; weak: number[] }
  mapAt?: { x: number; y: number; width: number; height: number }   // units; the panel sets it, chapter 8
  over?: (card: Card, moment: Moment) => void       // the interface draws over the world, in the same picture
}
interface Interface extends Part {
  at(x: number, y: number): string | undefined      // name of the element there
  press(x: number, y: number, button: number, down: boolean): boolean   // true: the click is used up
  over(card: Card, moment: Moment): void            // hands its sheets and flights to the card, from back to front
}
interface Controls extends Part {
  actions: Places<Action>                            // named, with keys, run and what a mod adds
  hands: { x: number; y: number; angle: number }     // movement since the last tick
}
interface Sound extends Part { play(cue: number, object?: number, flags?: number): void; volume(...): void }
interface Files { load(...packs: string[]): Promise<void>; read(path: string): Uint8Array | undefined }
```

### What a mod gets

```ts
export default function (api: Api) { ... }

interface Api {
  game: Game                                      // state, orders
  hook(name: FunctionName, hook: Hook): Undo      // rules
  on(event: EventName, listener): Undo
  files: { set(path: string, content: Uint8Array): Undo }
  picture: { sprites; tiles; models; land; lights; effects; passes; shade(place, change): Undo }  // render.md 13
  interface: {
    layout: Places<Layout>                        // change what an element draws
  }
  windows: {                                      // new windows over the game, made with React
    add(name: string, component): Undo
    react(): Promise<React and useGame>           // ours. A second React in the page breaks its hooks
  }
  actions: Places<Action>
  sound: Places<Cue>
  own(path: string): Uint8Array                   // a file of the mod
  data: { read(): unknown; write(value): void }   // kept in the save
  three; tsl                                      // our own copies
}

/** The same three words everywhere. */
interface Places<T extends (...given: never[]) => unknown> {
  add(name: string, content: T, options?: { for?: string[]; priority? }): Undo   // for: functions of the original
  hook(name: string, hook: { before?; after?; replace?; priority? }): Undo
}
```

Example: one line more in every message box.

```ts
api.interface.layout.hook('messageBox', { after: call => { call.result.push(text('Mod', 201, 20, 'f3')) } })
```

- `api` remembers what a mod added. Switching the mod off takes it all back.
- **Our own parts register in the same way,** under the id `game`. `app/interface` calls `layout.add('messageBox', ...)`, `app/controls` calls `actions.add('group.store', ...)`. So every element of ours has a name, and a mod can reach it. Nothing is built twice.
- `Places` holds functions only. A cue is one too: it gets the request and answers which sample to play, or none.
- `game/places.ts` holds the class `Places`, about 80 lines. `Hooks` for the rules keeps its own code, because it has to go through WebAssembly slots.

### C or TypeScript?

Ask in this order:

1. Does it change the game's memory, or decide something from it, such as "may this be clicked", "which text", "does this order work here"? **C.** Convert the original's function.
2. Does it need pixels, browser events, sound buffers or files? **TypeScript.**
3. Both? Cut it: C gives the numbers, TypeScript shows them.

**Reward flights are C** (`step_reward_flights` and its three kinds, `start_reward_flight`). They look like drawing, but at the end they set the reward's timer to 1, so they decide in which turn the player gets it. They also hold a bit of `level_flags_1` while they run. C counts in the 640 x 480 picture and we draw the same path to the real place of the button. So the size of a window never changes the game. Without them a reward still comes, after 82 turns.

C that writes a layout into memory for buttons with pixels (`lay_out_message_box`, info panel sizes) is not needed. TypeScript lays out, and `game.answers` tells C what it asks for, as `pressBoxButton` does today.

## 5. Main thread, loop and blending

### Why no worker

| | Main thread | Worker |
| --- | --- | --- |
| Cost of a turn | median 0.1 ms or less, 99 of 100 under 0.3 ms, worst 0.9 ms after the first turn (7 ms, once). Missions 1, 5, 12, 1,200 turns each without player orders, Chromium 159, this machine idle [T]. The author of `game/` measured 0.3 to 1.3 ms in Node on a busy machine with orders [D] | the same, plus a copy of the state: 0.2 ms [T], and as much again to read it |
| Loading a mission | 8 to 20 ms, files already in memory [T] | hidden, but there is a loading picture anyway |
| Mods | call and change game functions at once, like HarmonyX. A hook on `step_object`, called 60 to 320 times per turn, leaves the average turn under 0.1 ms [T] | every hook would have to live in the worker, away from interface and picture |
| Hover and clicks | ask the rules in the same picture | one round trip later |
| Shared memory | not needed | needs special headers from the host |

`rules.wasm` (1.15 MB) starts on the main thread in 18 ms to compile and 2 ms to set up [T].

**In workers:** decoding music, unpacking files, compressing saves. They never see the rules.

If the later mode with many thousands of followers needs more, that is a decision for then. Picture and interface read the memory directly, so the rules could only move together with shared memory.

### The clock

`game/clock.ts`, about 90 lines, no browser. It gets the time and says what is due.

```ts
const due = clock.advance(now, () => game.tickLength)     // [{ turn: false }, { turn: true }, ...]
```

- A tick takes 25, 41, 50 or 71 ms, and a turn is due every **83 ms**: the original divides 1,000 by 40, 24, 20, 14 and 12 and cuts off (004a4450, 004a5590). A turn runs in the first tick after its time, so at most one tick late.
- The tick length may change from tick to tick. The delay of the display changes with it, so shown time would jump back 16 ms when a script flight starts. Never let it: `shown = max(last shown, now - tick length)`.
- More than 0.25 s behind, or the page was hidden: forget the missing time.
- Pause, message box and speed setting need nothing here. The C handles them. Ticks go on in pause, because blinking and menus do.

### One picture

```ts
function draw(now: number) {
  screen.check()                                     // size and pixel ratio, every picture
  const due = clock.advance(now, () => game.tickLength)
  controls.move(dt)                                  // the player's hands, with fractions
  for (const tick of due) {
    camera.before(game)
    game.tick({ turn: tick.turn, controls: () => controls.deliver(game) })   // waiting clicks and keys
    camera.after(game)
    for (const part of parts) part.tick?.(tick)
  }
  const moment = clock.moment(camera.at(clock.tickPart), screen)
  for (const part of parts) part.draw?.(moment)      // picture, interface, sound
}
```

**Clicks.** A press or release is picked **at once**, on the picture the player sees, and waits with its result for the next tick. There `game.point(...)` and the action run where the original reads its input. So no click misses because something moved, and none waits longer than one tick. Hovering is picked once per tick.

### Blending

Everything is shown as it was **one tick ago**. So the end of every step is always known, and nothing has to be guessed.

| What | Shown |
| --- | --- |
| People, buildings, shots, waves | from the turn before to the shown turn, by `turnPart`. **Copy places in `turn()`, not in `tick()`:** a turn runs up to one tick after its time, and its places may count only when the shown time gets there, or everything stops for a moment with each turn. The clock calls `turn()` then, and the memory still holds that turn. List of what blends and what jumps in `picture.md` 9 |
| Camera from C, all view fields, globe | the last two ticks, by `tickPart` |
| Message tabs, box growing, reward flight, credits | the last two ticks, by `tickPart` |
| Pictures of an animation, blinking, opacity steps | jump with the tick, as in the original |
| The player's own hands | at once, no delay |

### The camera

One file, `app/controls/camera.ts`, about 180 lines. It keeps three numbers per axis: the place after the last tick, what C added in that tick, and what the hands have moved since.

```
before a tick   keep place P0. Give C the whole units of the hands' movement; the rest waits
after a tick    P1 = place in the tribe record.  step = P1 - P0 - given
                more than 2,100 units in one tick: a jump, step = 0      (the fastest flight makes 2,048)
shown           P1 - step * (1 - tickPart) + hands since the tick
```

- The hands use `Hands` and `Glide` from `camera.mjs`, about 90 lines, already compared with the original [D].
- They go in through hooks on `step_camera_input`, `move_camera_forward`, `move_camera_sideways` and `turn_camera`. The C still sees the keys, so it ends flights, follows and script tours as it should. I tried this with `step_camera_input`: our movement arrives in the record, a flight runs on its own, and a key ends it [T].
- **First step without hands:** the C does everything, 40 times per second, and is blended. That is exact from the first day. Then the hands replace the part where a delay can be felt.
- The rest of `camera.mjs` (flights, following, view presets) is not needed. The C has it.
- The record always holds whole numbers. A recording for the judge holds the hands' movement of every tick.

## 6. Data

### Files

- `files.read(path)` answers at once from memory. The C loaders, the picture, the interface and the sound all use it. Mods answer first.
- `tools/pack.ts` checks each game file against its known hash and writes the packs of `platform.md` 1 with an `index.json`. In `pnpm dev` it runs once and Vite serves the result.
- Order of loading: rules, `core`, `menu`; then in the background star map and levels; the land of a mission when it is chosen.

### The memory at program start

The emulator is not needed. The memory the original has after its start was compared with the bare contents of the program file, and every difference that does not matter to the rules was removed. **59 named ranges** are left; everything else may stay as it is in the file. With them the state after loading and after 100, 200 ... 600 turns is identical in all 25 missions, with twelve different series of random orders [T]. The last two ranges turned up only in the sixth and eleventh series, so a few more may be missing. One of them is a single byte at 0060870e, in the background picture of the star map: mission 17 reads past the end of some table there. Which one is not known.

A first count with missions 1 and 12, short and without orders, gave 34. With only those 34, 23 of 25 missions went wrong within 200 turns [T]. So a test without orders proves nothing here. List and test: `design/start_ranges.json`, `design/start_ranges.mjs` in the scratch folder.

| What must be set | From |
| --- | --- |
| people, building, vehicle, scenery, movement and spell tables; mana, births, training costs, conversion, and the numbers of single spells such as Hypnotise, Bloodlust, Shield, Firestorm (about 30 ranges, 005a70d4 to 005aa5dc) | `read_levels_const` (in C) with `constant.dat`; movement types and the like from set-up code |
| `shapes` | `load_shapes` (in C) with `shapes.dat` |
| `vstart_related` | `vstart-0.ani`, `vfra-0.ani` |
| `vconfig_dat_mem`, `mwsearch_mem`, `level_table`, `objective_table`, `smoke_offsets` | `vconfig0.dat`, `mwsearch.dat`, `levlspc2.dat`, `objectiv.dat`, `smoke.txt` |
| `first_object` and its five neighbours, `object_by_id`, `creation_args_top`, `resting_circles`, `resting_points`, `sermon_seats`, `pal0_mem`, `game_state` | small set-up functions of the original, some not in C yet |
| `level_flags_2`, `turns_per_second`, `frames_last_second`, `globe_coord_centre_y` | default options and fixed values |
| four path texts | fixed text: here everything lies in one folder |

The other tables (the interface's, sounds, sky) come with the program's data sections. `tools/pack.ts` cuts them out of `d3dpoptb.exe`: `.rdata`, the filled part of `.data`, and named ranges behind 0x580000. It leaves out all program code. The result, `start.bin`, is about 0.4 MB and belongs to the pack `core`. Later, with clean C++, these tables become named arrays, one topic at a time.

The right column is read from names and code; only the list of ranges was tried. Not in the test: ticks with input, spells the orders did not reach, the tutorial. The comparison covers only the rules. Texts, fonts and the tables of the interface are not in the comparison.

### Saves

As in `platform.md` 3: the state, the four places outside it, the about 25 further places, the campaign record, and data of mods. Own clock, stops in pause. `restore` on a mission that is loaded from its files first, because models and animations are not in the save.

## 7. Screen

```
own    = min(width / 640, height / 480)      in screen pixels, not rounded: the interface always has this size
scale  = own / seen                          the world. seen is 1, or up to 2 if the player wants to see more of it
units  = window size / scale                 so 853 x 480 on a 16:9 screen
view   = everything right of the panel (100 units)
```

- **The panel can be gone:** in the menu during a game, on the statistics after winning or losing, and in the demo. Then it takes 0 units, the view starts at the left edge, and the middle of the world, the glass and all centred text move 50 units. Read the width each tick (`session_flags` & 4), never write 100.
- All layout is done in whole units and multiplied once.
- The world has the interface's scale unless the player wants to see more: the original's 540 x 480 view stands in the middle of the view, and more land shows at the sides. With a smaller panel the world fills the free space.
- C keeps thinking the screen is 640 x 480. The pointer goes to C in units from the top left. On wide screens x would pass 639 long before the real edge, and C would scroll. So `controls` gives at most 638 until the pointer is really at the edge.

## 8. Picture and interface

### Picture

As in `picture.md`: land, models and people each in one or two draw calls, one constant depth per triangle, a sorted list for everything half transparent. Differences to that document:

- `pick` lives in `app/picture/pick.ts`, because it needs the drawn rectangles, the model points and the buckets. C finishes the result (`resolve_pointer_target`).
- Splashes and dust: a small C function per tick, called from `game.tick`.
- `step_animated_tiles` also belongs into `game.tick`. Today nothing calls it.
- Land tiles: the first painter is TypeScript. It keeps the first step (`base`) per cell, so a footprint only repeats the cheap steps. The whole map takes about 0.9 s at 32 texels in TypeScript [D], so it is painted during loading, near cells first. The C version comes with step 13.
- **One canvas for everything.** World, map, interface and what flies are drawn into it in one picture. **The map** is drawn at its place; the panel above has a round hole there. **Models over the interface** (picture pane of the encyclopaedia, rewards that fly) are items of a layout with `flies` and are drawn between the painted parts. Nothing is copied out of the canvas. The star map is a screen of its own and uses the whole canvas.

### Interface

**A layout is a function: state in, list of items out.** The items have the same kinds and fields as the lists of `judge/picture.py`.

```ts
type Item =
  | { kind: 'sprite'; file: string; picture: number; x; y; width; height; opacity?; colour?; shape_only?; clip?; repeat?; mirror?; blend?: 'shade' }
  | { kind: 'text'; text: string; font: string; x; y; opacity?; colour?; clip? }
  | { kind: 'window'; pictures: number[]; x; y; width; height; opacity? }
  | { kind: 'area' | 'outline'; x; y; width; height; colour; opacity? }
  | { kind: 'triangles'; points; colour; opacity? }      // circle and arrow of the map, brackets

type Layout<State> = (state: State, screen: Screen) => Item[]
```

- `element.ts` keeps the last list of a layout, compares the new one with it, and paints only the part that looks different. The painted parts, called sheets, lie on one texture; each is a rectangle of whole screen pixels, and all of them are one draw over the world. React has no part in it.
- **Why not a second canvas, or many:** the numbers are at the top of `interface.md` ("How it gets on the screen").
- **Crisp at any size, without seams:** the shader doubles the pixels of a sheet hard to the next whole scale above ours and blends them to the real size. At scale 2.25 it starts from 3. So frame pieces meet exactly, all strokes have the same width, and no browser decides how it looks.
- Opacity belongs to the single item, never to a parent element.
- What stands on the world (info panels, brackets, health bars, order picture) moves in every picture. Its sheet stays as it is, only the rectangle moves.
- Text, frames, glass and line breaks: one file each, straight from `interface.md` 3. `formulas.py` becomes the first test.
- Menus before a game are painted in 8 bits at 640 x 480 (`interface.md` 8.1) and use the same enlarging.
- **React** is for new windows that the original does not have (`app/windows/`): over the canvas, loaded with the first one.
- The mouse pointer is the browser's own cursor with the picture from `point0-0.dat` at our scale. So it never lags. What hangs beside it (order picture, number, "no" sign) is an element. **Limit [from memory, not tried]:** Chrome shows the system arrow instead when a cursor larger than 32 x 32 would reach over the edge of the page. The arrow is 17 x 17, so this starts at scale 1.9, at the right and bottom edge, just where the screen scrolls. There, and in the opened encyclopaedia and the menus with their larger arrows, hide the cursor and draw it as an element.
- Touch areas may be larger than the pictures. That is a rule in `Interface.near`, not an element.

## 9. Tests

| Test | Compares | Needs the game | Runs |
| --- | --- | --- | --- |
| `node --test` | clock, blending at 40, 60, 144 and uneven rates, hands against recordings, line breaks, voices, campaign cases, mod order and errors, imports | no | `pnpm run check` |
| `judge/browser.py` | our turns with the original, byte by byte | yes | every change in `original/` and `game/` |
| `judge/replay.py` (new) | a recorded game: ticks, hands, clicks, keys, packets. Played in both, byte by byte. Grows out of `corework/uiw.py` | yes | before a merge that touches input |
| `judge/lists.ts` (new) | our draw lists with the original's, scene by scene: same picture numbers, places, sizes, texts, opacity | yes | every change of the interface; in Node, a few seconds |
| `judge/look.ts` (new) | pixels of the world in Chromium, exact mode, limits of `picture.md` 16 | yes | every change of the picture |
| one browser run per main screen | no error, no empty picture, at 640 x 480, 1920 x 1080 and 3440 x 1440 | packs | before a merge |

- **Same memory.** `judge/picture.py` gets `--memory`: it also saves the memory at the start of the picture, with the heap low enough for WebAssembly. `lists.ts` and `look.ts` start from it. So a difference is always our drawing, never the game.
- **Allowed in lists:** nothing at 640 x 480, except entries of a short list with a reason each. Compare places and pictures in groups with one `by`; do not compare the order of things that do not touch.
- **What pixels show and lists do not:** blend order, shape of letters, the known squeeze of the three tab pieces. So a few interface scenes also run in `look.ts`.
- Reference pictures and memories lie in `.tools/reference`, not in the repository. One command makes them again.
- The judge always runs without mods and extras.

## 10. Order of work

**Rules for all steps**

- One owner per step. **He edits only the files named there.** Tests lie beside them.
- `original/` and `judge/*.py` have one owner in total: **Rules**, unless a step names a file there. Others ask for a function; Rules converts it. Steps 1, 8 and 13 all need Rules and would wait for each other. So a second agent takes 8 as soon as 1 has merged its start-up functions: one function is one file, and only `names.json` is shared. Changes to `names.json` go in at once, alone and small. `app/main.tsx`, `app/parts.ts`, `app/screen.ts`, `game/`, `package.json` belong to the **lead**, unless a step names a file.
- Each step ends with something to see in the browser, or it says why not. A page address such as `?mission=1&camera=...` or `?scene=box` shows single things from the first day.
- Every step needs its independent review against the original.
- Emulator, WebAssembly build and browser take turns: `flock /tmp/populous.lock <command>`. One agent builds the rules; the others copy `original/out/wasm`.
- A step that does not fit into a day is split, not stretched.

### Step 0: Ground (lead, alone, before all others)

Merge `6e54fb993` (small conflicts in three files). Write `app/parts.ts`, `app/screen.ts`, `game/clock.ts`, `game/places.ts`, `tools/types.ts`, `app/main.tsx` with the loop and empty parts. Rename `picture()` to `tick()`, add `step_animated_tiles` and the changing rate. Import test. **The memory of every reference scene:** `--memory` for `judge/picture.py`, and `judge/lists.ts` with one example. The 95 pictures and lists exist, but a list without its memory cannot test a layout, and steps 3, 4, 5, 9, 11, 12, 14 and 16 all start from one. An empty file with its agreed exports for every file named in steps 1 to 19, already listed in `picture.ts` and `interface.tsx`, so that later nobody has to touch a common list. Add `three` 0.188.0 and `playwright-core`. Correct the two documents.
**Done when** the check passes, the page shows a running tick counter, and one scene restored in Node gives the state of the original.

### First goal: Mission 1 runs

Steps 1 to 6 start together. Until step 1 is done, 3, 4 and 5 work from saved memories, as the trials did. Steps 11, 12, 14 and 20 need only step 5 or 3 and the saved memories. Start them when an agent is free; they do not have to wait for step 7.

| # | Step | Owns | See it | Done when |
| ---: | --- | --- | --- | --- |
| 1 | **Start without emulator.** Tables from the program file, start-up, packs, files, `start(mission, how)`. Missing start-up functions to C | `original/`, `game/boot.ts`, `game/library.ts`, `tools/pack.ts`, `app/files/` | mission number, turn and number of people count in the page | all 25 missions, 600 turns with ten series of random orders: the same as with the emulator's memory |
| 2 | **References.** All scenes made again with fine land, `look.ts`, viewer page that lays ours over the original; scenes that are missing: chapter 12 | `judge/picture.py`, `judge/display.py`, `judge/lists.ts`, `judge/look.ts`, `app/developer/scenes.tsx` | original pictures in the viewer, ours beside them as they appear | `look.ts` gives the numbers of `picture.md` 16 for the trial's four scenes |
| 3 | **Land.** Projection, land, water, sky, palette | `app/picture/view.ts`, `land.ts`, `bake.ts`, `sky.ts`, `colours.ts`, `picture.ts` (renderer, passes) | the land of any mission; camera by address | four trial scenes within the limits, wide screens without holes |
| 4 | **Models and people.** Tables, one draw call each, sorted list, blending. Uses the names `worldPoint`, `bend`, `paint` of `view.ts`; starts with those of the trial. The object record has the fields for hover, stage, tilt and two shapes from the start, and the sorted list takes entries from others, so that steps 9, 13 and 15 add content and not structure | `app/picture/models.ts`, `sprites.ts`, `banks.ts`, `objects.ts` | village on empty ground, people walk | rectangles and order of people equal to the original's list; models within the limits |
| 5 | **Interface tools.** Pictures, frames, glass, text, line breaks, `<Element>`, enlarging; the fixed part of the control panel as first use | `app/interface/items.ts`, `paint.ts`, `fonts.ts`, `element.tsx`, `interface.tsx`, `panel/fixed.ts` | control panel at any size | `lists.ts`: fixed part equal; sharp and without seams at 1, 1.5, 2.25, 3 |
| 6 | **Camera, first form.** C moves, we blend; keys straight to C bits; jumps and shake | `app/controls/camera.ts`, `keys.ts` | numbers and a grid | flights and view changes: every tick equal to C; even motion at 60 and 144 |
| 7 | **Join** (lead, after 1, 3, 4, 6) | `app/main.tsx` | **Mission 1 with land, models, people and the original's camera, from the globe down to the village** | 5 minutes without an error; missions 1 to 25 by address |

### Second goal: select, move, build, cast, panel, messages

| # | Step | Needs | Owns | See it | Done when |
| ---: | --- | --- | --- | --- | --- |
| 8 | **Input in C.** `match_key_binding` with its 34 tests, `handle_key`, `handle_mouse_button`, held keys, middle mouse, globe mouse, tooltip texts, camera shake, **reward flights** (chapter 4). `game.key` | 1 | `original/`, `game/input.ts` | nothing new; it is the base for 9 to 12 | random keys and clicks: same state as the original |
| 9 | **Picking and marks.** `pick`, `project`, white blinking models, brackets, selection box, placing preview, range of a spell | 3, 4 | `app/picture/pick.ts`, `overlays.ts` | things light up under the pointer | 200 random points per scene: same target as the original |
| 10 | **Mouse and keys.** Devices, waiting clicks, pointer capture, edge, extra keys, own keys, focus loss, hands without delay | 6, 8, 9 | `app/controls/` | **select, move, build and cast** | the 25 recorded clicks give the same packets; hands within the errors of `controls.md` 2.8 |
| 11 | **Control panel.** Three tabs, followers, mana, portrait, tribe icons, clicks, picture of the reward flight; the map comes from step 14, until then an empty hole | 5, 8 | `app/interface/panel/` | the whole panel works | all panel scenes equal in `lists.ts` |
| 12 | **Messages.** Tabs, box with growing, tooltip, status and question lines, countdown, line "Level Complete / Press Space Bar" | 5, 8 | `app/interface/messages/` | **the message box as in the original, glass and all** | all box, tab and tooltip scenes equal |
| 13 | **Living picture.** Splashes and dust in C, tile painter in C, shadows, halo, swamp, lightning, tornado, debris, footprints, flash of the sky when a tribe dies | 4 | `original/` (Rules), `app/picture/effects.ts` | spells look right | effect scenes within the limits |
| 14 | **Map and globe** | 3 | `app/picture/map.ts`, `globe.ts` | round map in the panel; world view | map dots and globe scenes equal |
| 15 | **Models, second part.** Building stages, damage, morphs, ground following, blast, animated tiles | 4 | `app/picture/models.ts`, `objects.ts` | buildings grow, burn and fall | stage scenes within the limits |
| 16 | **Info panels and pointers.** Panels over things, order picture, number of people, spell and building in hand | 5, 9 | `app/interface/world/` | panels over huts and people | panel and cursor scenes equal |
| 17 | **Sound effects.** Voices, stereo, ambience | 1, 3 | `app/sound/`, `app/picture/heard.ts` | you hear it | recorded requests give the same voices; loudness as in `platform.md` |
| 18 | **Recordings.** Record in the page, replay in both | 8 | `judge/replay.py`, `judge/replay.ts`, `app/developer/record.ts` | button "record" in the developer menu | a game of 10 minutes played by hand matches byte by byte |
| 19 | **Join** (lead) | all | | **Mission 1 can be played and won.** Until step 24, `Space` after the result leads back to the list of missions | the owner plays it |

Take 8, 9, 11, 12, 14 and 17 first, six at once; then 10, 13, 15, 16 and 18. No two steps of a group share a file. 11 and 12 can draw their elements before 8 is done, and add the clicks after it.

### Third goal: the campaign

| # | Step | Needs | Owns | Done when |
| ---: | --- | --- | --- | --- |
| 20 | **Menus.** 8 bit painter, title page, main menu, options, lists, questions, page "No multiplayer services", loading picture; what the rows do: question 9 | 5 | `app/interface/menus/` | menu pictures equal pixel by pixel |
| 21 | **Menu in the game**, pause, options that act | 12, 20 | `app/interface/game-menu/` | its scenes equal, fade included |
| 22 | **Saves and options.** Slots, automatic save, campaign record | 1 | `app/saves/`, `game/save.ts` | after loading, 200 turns in all 25 missions are identical |
| 23 | **Star map** | 14, 20 | `app/interface/star-map/`, `app/picture/stars.ts` | its scenes equal; 182 campaign cases pass |
| 24 | **Result, statistics with found rewards, credits** | 11, 12 | `app/interface/result/` | scenes equal; a reward changes the state in the same turn |
| 25 | **Encyclopaedia** and help pointer | 5, 15 | `app/interface/encyclopaedia/` | its scenes equal |
| 26 | **Music and films** | 17 | `app/sound/music.ts`, `app/interface/film.tsx` | drums follow the mood; film plays and can be skipped |
| 27 | **All missions.** Long random games, by the judge and in the page; developer menu | 19 | `judge/`, `app/developer/` | 25 missions, 1,000 turns with orders; no error in the page |

After this the owner can play from the main menu to the end.

### Fourth goal: tablets, options, mods

| # | Step | Owns | Done when |
| ---: | --- | --- | --- |
| 28 | **Touch** as in `controls.md` 8 | `app/controls/touch.ts` | played on a real tablet by the owner |
| 29 | **Mods.** Loading, order, errors, list, example with a hook, an event, a sound, a panel and a new model | `app/mods/`, `mods/example/` | removing it leaves nothing behind; a broken mod does not stop the game |
| 30 | **Speed.** Speed test, levels for weak devices | `app/developer/speed.tsx`, `app/picture/quality.ts` | numbers from the owner's PC |
| 31 on | **Modern options,** one per step, in the order of `picture.md` 12 | one file each in `app/picture/modern/` | off: the standard pictures are unchanged |

Hooks and events for mods work from step 0. `Places` is used by every step, so step 29 only adds finding and loading.

### What can go wrong

| Risk | Early sign | Answer |
| --- | --- | --- |
| Shaders behave differently on real cards | steps 3 and 4 were only seen in software | the owner opens the page on his PC after step 7, not at the end |
| Canvases shrunk by the browser look soft in Safari or Firefox. In Chrome they are good [T] | step 5, at scale 2.25 | draw the interface with one shader; the item lists stay |
| Land painting too slow at 32 texels | step 3 on a laptop | step 13 first |
| Too many small canvases on tablets | step 11 | one canvas per layer; the item lists stay |
| Names in `names.json` change under others | type errors after a merge | only Rules renames, and says so |
| A hook stops working when its function becomes C++ | a test mod that hooks every function counts fewer calls than before | the rules in chapter 4. Run that count in the judge before and after each cleaned file |
| The pointer changes into the system arrow at the edges | step 10, at scale 2 and more | draw it as an element there |

## 11. Decisions for the owner

**Needed now**

1. **Camera.** Decided: automatic movement is the original's C, the player's hands are TypeScript.
2. **The original files** are not committed, because the repository is public. Every build downloads them from the known address and checks their hash (`judge/get_game.py`); the owner keeps a private copy.
3. **Preview address.** Decided: yes, on the owner's Cloudflare account. The owner sees the workflow first.

**Can wait until it can be seen.** We start with the recommendation.

| | Question | We start with |
| ---: | --- | --- |
| 4 | Large screens: one scale for everything, so the same part of the world, larger, with more at the sides. The original instead shows more land with tiny people and tiny text. The message box then also keeps its size and line breaks of 640 x 480 | one scale |
| 5 | Sides of the menus on wide screens: wall mirrored and darkened, or black | mirrored |
| 6 | Keys: W, A and S are extras, but S is the statistics key of the original | **Decided:** W, A, S, D move from the start; a switch brings back the original keys |
| 7 | Smooth edges of models and land | on, with a switch |
| 8 | An automatic save, and saves as files to keep. The original has no such menu entry; without it an iPad can lose saves after a week | automatic save on; files in the developer menu |

| 9 | Rows of the main menu that have nothing behind them today. All rows stay, or the menu no longer looks like the original | **Multiplayer:** the original's own page "No multiplayer services available". **Rolling Demo** and **Coming Soon** (a trailer for another game): in the original's colour for rows that are not available; demos later. **Quit:** asks as in the original, then the title page, because a page cannot close itself. **Tutorial:** starts, proven in phase 4 |
| 10 | Rows of the options that mean something else in a browser | **Screen Resolution** chooses the size of the interface. **Direct3D Options** opens the modern options. Sky, Footsteps, Landscape Detail, Quick Defaults and Sound quality do what they did |

Already decided by `PLAN.md`: fine land, exact saves. Kept as in the original without asking: no double click, one order per turn. A queue for lost clicks goes on the list of fixes for phase 6. Edge scrolling works in fullscreen; in a window it is an option.

## 12. What was checked for this plan

**Tried**

- The converted rules run on the main thread of Chromium 159: compile, start, load missions 1, 5 and 12, 1,200 turns each, 600 ticks each, a hook on the busiest function. Times in chapter 5. The machine was idle; it has no real graphics card, and none was needed.
- The memory at program start: compared with the program file, and reduced to the ranges that matter, in all 25 missions with random orders (by the reviewer).
- Our own camera movement through one hook, together with the C's flights.
- `start_campaign_level` runs from the memory at program start and gives the same number of objects as the single start. The states are not equal, because `Game.load` does a few steps more after loading. Step 1 has to join the two.
- Merging the core branch into today's branch: conflicts only in `original/README.md`, `select_combat_target.c` and `angel_find_target_in_reach.c`.
- Which functions are converted, and that the key table can be read from memory.

Scripts: `/tmp/claude-0/s/029295391233/scratchpad/design/` (`web.mjs`, `boot.mjs`, `cmpboot.py`, `cam.mjs`, `camp1.mjs`).

**Only read or taken over:** everything marked [D], all numbers of the four documents, sizes in lines, the times for painting land.

**Checked again by a reviewer**

- About 60 numbers of the four documents against the reference lists, the game's files and the code: message box, tabs, tooltips, panel, statistics, menus, star map, encyclopaedia, five view presets, fonts, key table, sound bank, models, landscape of each mission. All right but for those corrected in the documents.
- Hooks with C++: the compiler tries of chapter 4. Small canvases and the copy with both backends. The enlarging of canvases in Chrome.

**No reference picture yet**, so nobody knows if ours is right: info panels of plans, wood, swamp, prison and guards; Magical Shield, Swamp, Tornado, Lightning, Volcano and the other spells; damage and burning buildings; the found rewards in the statistics; a spell or building reward that flies to its button; the glowing mark of the tutorial; scrolling tooltips; held buttons but one; boats at sea and balloons; wide views. Step 2 adds them, and the step that builds the thing asks for the scene first.

**Not tried by anybody:** blending in a real picture, the whole mod interface outside the rules, Safari, Firefox, tablets, real graphics cards, music in a browser.
