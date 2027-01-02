# Making mods

A mod can hook every function of the engine, and add or change elements of the interface, keys, sounds, pictures, models, shaders, missions, settings and windows. What it adds goes away with it. [mods/example](../../mods/example/main.js) uses each kind once, in one file.

**A mod is a program.** It can do whatever the page can: read and delete saved games, and use the network. There is no wall around it, because hooks need full speed. The game asks before it takes one from a file or an address. Only add mods whose maker you trust.

## 1. The first mod in five minutes

Start the game as the [README](../../README.md) says. Then make a folder in `mods/` with two files. The folder has the name of `id`.

`mods/rich/mod.json`

```json
{ "id": "rich", "name": "Rich", "version": "1.0", "game": 1 }
```

`mods/rich/main.js`

```js
/** @param {import('../types.ts').Api} api */
export default function (api) {
  api.hook('add_mana', {
    before(call) {
      if (call.tribe.address === api.game.player.address) call.args[1] *= 5
    },
  })
}
```

Open `http://localhost:5173/?mission=1&mods=rich`. The mana fills five times as fast. A change of the file loads the page again.

The line with `@param` gives your editor all names: functions with their parameters, records, elements. `pnpm run check` finds wrong ones.

Without `?mods=` a mod runs when the player switches it on: Options, page Mods.

## 2. What is in a mod

```
mod.json
main.js      its code, not needed if files/ is enough
files/       files of the game, by their paths, such as files/data/hfx0-0.dat
```

| In mod.json | Is |
| --- | --- |
| `id`, `name`, `version`, `game` | needed. `id` has small letters, digits and `-`, and never changes. `game` is 1. It counts up when old mods stop working |
| `by`, `about` | shown in the list |
| `main` | another name for `main.js` |
| `needs` | `{ "boats": "1.2" }`: mods that must run before this one, with their lowest version |
| `after` | `["boats"]`: comes behind it, if it is there |
| `missions` | `{ "200": "The Ring" }`: names of missions in `files/`, for the button that plays them |
| `files` | all files of the mod, only for one that is added by the address of its mod.json |

**To give it to others,** pack the folder as a zip file. The player drops it on the page, or picks it on the page Mods. A folder works too, and so does the address of a zip file or a mod.json, if that server allows other pages to read it (GitHub Pages does). A mod from there must be one JavaScript file: bundle several. Mods that come with the page, in `mods/`, can import others beside them. The browser keeps what the player has added.

**Order:** by `id`, but behind what it needs. Hooks on one function run in this order too, and a higher `priority` runs first. A mod that is switched on later comes last until the page is loaded again.

**When:** files count before the program starts. `main.js` runs right after, so all tables of the game are in memory, but no mission. The page waits for a promise, but only 20 seconds, then the mod is off. So never wait for a mission in it: none starts before. Use `api.on('mission', ...)`. Models, textures of the land and level files are read when a mission starts, so a change of them shows in the next one.

## 3. What a mod can do

All types are in [parts.ts](../parts.ts), at `Api`. The short examples stand inside `export default function (api) { ... }`.

### Engine

```js
// before: change the arguments, or skip the function. after: change the result
api.hook('birth_work_needed', { after: call => (call.result >>= 1) })
// replace: in place of it. `original` is the next mod's version, or the game's
api.hook('shield_applies', {
  replace: (original, tribe, person) => (tribe === 3 ? 0 : original(tribe, person)),
  priority: 10,
})
// Events: all that the engine shows or plays, and `mission` and `tick`
api.on('mission', () => console.log(api.game.state.landscape_bank))
// A number in a table, until the mod goes
const spells = api.game.list('spell_table', 'spell_type')
api.change(spells[2], { cost: 1000 })
```

- Arguments and results are numbers. An address becomes a record with `api.game.view('person', address)`, whose fields can be read and written. Arguments with a known name are there as such: `call.tribe`, `call.building`.
- `api.game` also has `player`, `tribe(n)`, `each(visit, class)`, `object(id)`, `globals`, `state`, `text(number)`, `order`, `action` and `engine.call('name', ...)`. See [bridge/README.md](../../bridge/README.md).
- Names of elements, actions and cues are the same for all mods. Begin yours with the `id` of the mod, or two mods take each other's place.
- `api.game.hooks` and `api.game.events` do the same as `api.hook` and `api.on`, but what they add stays when the mod goes. So does what you write into memory without `api.change`.
- The same game must come out of the same orders. Take random numbers from the game, not from `Math.random`, or recordings and saved games go other ways.

### Interface

```js
const { items } = api
api.layout.add('mine clock', (game, { width }) => [
  items.text('f00t3-0', String(game.state.turn), Math.floor(width) - 60, 8),
])
api.layout.hook('panel.mana', { after: call => call.result.forEach(item => (item.opacity = 0.5)) })
```

- An element is a function that gives a list of items, after every tick (40 a second). It gets the screen in units: 480 or more from top to bottom. Places must be whole numbers.
- `items` has `sprite`, `text`, `centredText`, `frame`, `glass`, `area`, `outline` and more, see [items.ts](../interface/items.ts). `api.layout.add` with a name of ours takes our place.
- A new element shows on all screens. `game.globals.interface_state` is 2 in a mission, 7 in the menus, 10 on the star map.
- The names of all elements: `interfaces.layouts.names()` in the console.

### Keys

```js
api.action.add('mine boost', (game, down) => down && game.engine.call('add_mana', game.player.address, 5000))
api.action.key('mine boost', { label: 'Boost', key: 'Ctrl+B' })
```

A key is a letter, a digit or a `KeyboardEvent.code` such as `F6`, with `Ctrl+`, `Alt+` or `Shift+`. If the game or another mod uses it already, the action has no key, and the console says so. To do something else in place of an order of the game, hook `process_cmd`. The player finds the action on the page Controls and can choose another key. The game leaves J, K, O and U free, and most keys with `Ctrl+` or `Alt+`. With `always: true` it also works in the menus. With `withShift: true` it also works while Shift is held, and `group` gives it a heading of its own on the page. Our own extra keys are the actions `find`, `shaman`, `spell 2` to `spell 21` and `building 1` to `building 17` (their numbers in the original), and can be hooked.

### Sounds

```js
const horn = await api.sound(api.read('horn.ogg')) // WAV, MP3, OGG, or a Float32Array
api.cue.hook('25', { after: call => (call.result = horn) }) // instead of a sound of the game
api.cue.add('mine horn', () => horn) // a cue of your own
api.hear('mine horn', person.address) // from a place in the world, or from everywhere without it
```

Cues of the game have numbers, the rows of `sound_cues`. To find one: `game.events.on('play_sound', (object, cue) => console.log(cue))`.

### Files, pictures, models

```js
api.file('data/constant.dat', before => changed(before)) // or the new content itself
api.pictures('hfx0-0', { 510: picture }) // another picture for a number
api.pictures('mine', [one, two]) // a file of your own: items.sprite(0, x, y, { file: 'mine' })
api.picture.tile(92, tile) // a texture of the models, 32 x 32, in full colour
api.model(13, ({ points }) => { // whenever a mission loads the models
  for (let i = 1; i < points.length; i += 3) points[i] *= 2
})
```

- `await api.picture.read(png)` makes a picture out of a PNG file (8 bits, not interlaced). A picture is `{ width, height, pixels }` with red, green, blue and opacity.
- Pictures in files get the nearest of the 107 colours that all landscapes share, and are there or not, without half opacity. Tiles keep all colours.
- Formats of the files: [platform.md](platform.md), chapter 1. Models: `docs/original/drawing.md`. `tools/pack.ts` takes the game apart into `.tools/game`, where you can look at them.

### Things and shaders in the world

```js
api.picture.layer(({ kit, thing, whereIs }) => {
  const ball = thing(new kit.SphereGeometry(40), 0xff0000)
  return {
    draw({ turnPart }) {
      const place = whereIs(1, turnPart) // where object 1 is seen now
      if (place) ball.place(place.x, place.y, place.height + 300)
    },
  }
})
api.picture.shade('land', (colour, { tsl }) => colour.mul(tsl.vec3(0.8, 0.9, 1.2)))
```

- `kit` has the part of Three.js that is in the page, and `kit.tsl` its shader language: [kit.ts](../picture/kit.ts). Bring no Three.js of your own; two do not work together.
- `thing` stands in the world like a model: 256 wide is a cell. The map has 65,536 units and goes around. For a material of your own use `add(mesh)` and `onScreen(place)` in its `vertexNode`.
- In 2D-HD a thing with a number as its colour has the light of the day. A node, or the `fragmentNode` of your own material, gets only the haze. What adds light shows there, but clouds are drawn over it before the sky. A material without a `fragmentNode` gets no haze.
- A layer can also have `mission`, `tick` and `turn`. It is made again when the graphics card was lost, so make everything inside.
- `shade` changes `land`, `models`, `sorted` (people, trees, effects), `sky` or `world` (all of it, at the end). Layers and shades are not in the world view, but `world` is.

### Missions

```js
api.level({
  number: 200, // 100 to 255
  name: 'The Ring',
  spells: [2, 17],
  buildings: [1, 7],
  height: (x, y) => 400 - 10 * Math.hypot(x - 64, y - 64), // cells 0 to 127, below 0 is sea
  objects: [
    { class: 1, model: 7, tribe: 0, x: 64, y: 64 }, // Blue's Shaman
    { class: 1, model: 3, tribe: 1, x: 40, y: 64 },
  ],
})
api.play(200)
```

Or bring the original's own files: `files/levels/levl2200.dat`, `.hdr` and `.ver`, with `cpatr` and `cpscr` for the computer tribes. Numbers below 100 belong to the campaign, to the demo (28 to 30) and to the expansion (56 to 78), whose scripts are in `files/levluw/`. `docs/original/missions.md` describes them, and lists what can stand in a mission. Without `scripts` the other tribes do nothing by themselves. A file with a number from 1 to 25 changes a mission of the campaign.

### Settings and windows

```js
let speed = 1
api.settings.add({
  name: 'speed', label: 'Speed', standard: 1, set: value => (speed = value),
  range: { from: 1, to: 5, step: 1 },
})
const { createElement, useGame, parts } = await api.windows.react()
const close = api.windows.add('mine', () =>
  createElement(parts.Window, { title: 'Mine', onClose: () => close() }, 'Hello')
)
```

Settings stand on the page Mods, under the name of the mod, unless `page` names another. [settings.md](settings.md) has the parts for windows.

### Keeping something

`api.kept.set('most', 5)` and `api.kept.get('most')` stay in the browser. `api.saved` is the same for the game that runs: empty in a new mission, and back with a saved game. Both take what JSON can hold. `api.done(() => clearInterval(timer))` takes back what is only yours.

## 4. Finding names

| Where | What |
| --- | --- |
| `engine/names.json` | every function, global and record, with a sentence about each |
| `docs/original/` | how the systems work: people, buildings, spells, orders, the computer player |
| `engine/converted/`, `engine/people/` and so on | the engine as code. What a function calls can be hooked too |
| `engine/out/c/` | the whole program, after `engine/decompile.py` |
| the console | `game`, `picture`, `interfaces`, `sound`, `settings`, `windows`, `mods` |

Good places to begin: `step_person`, `init_person`, `add_mana`, `step_hut_birth`, `cast_spell`, `create_object`, `process_cmd`.

## 5. Finding errors

- **The console** names the mod and the function, and the line in your file. The hook with the error is off from then on, and the game's own function runs. An item that cannot be drawn and a shade that gives no colour count as errors too. After the third error the whole mod goes, the page says so, and the list keeps the reason. Switch it on again there.
- **The mod does not start:** the list says why, such as a mod that it needs. If something in mod.json is wrong, the page says what.
- **Nothing happens:** the function may not run then. `api.hook('name', { before: ({ args }) => console.log(args) })` tells.
- **The page hangs:** a loop in the mod does not end. Close the page. The next start is without mods, and says so. If `main.js` waits for something that never comes, the mod is off after 20 seconds. `?mods=off` does the same at any time.
- **One moment again and again:** `?scene=NAME&mods=rich&run` begins with a saved moment of `.tools/reference`.
- **The game stops with an error:** the window for a report opens. It names the mods that have run, because one of them may have written something wrong into memory, and says how to start without them. From there the last save goes on.
- **A saved game** notes the mods that ran. If one of them is off when it is loaded, the page says so.

## 6. How it works

| File | Does |
| --- | --- |
| `app/mods/mods.ts` | which there are, on and off, the start, errors |
| `app/mods/api.ts` | what a mod gets, with everything noted for its end |
| `app/mods/order.ts` | mod.json, versions, the order |
| `app/mods/source.ts`, `store.ts` | zip files, folders and addresses; what the browser keeps |
| `app/mods/level.ts`, `bank.ts` | writes missions and picture files |
| `app/picture/own.ts`, `kit.ts` | tiles, shades and layers in the picture |
| `app/controls/actions.ts` | actions and their keys |
| `app/windows/mods/` | the list, and the question before a new mod |

Without a mod that is on, the page reads one entry of the browser's storage and loads nothing. The judges, scenes, recordings and the speed test never have mods, unless the address names them. A match has none at all: they rest until the player is back in the main menu (`match.md`).

`node tests/page/mods.ts` tries all of this in Chromium, and `tests/mods.test.ts` in Node.
