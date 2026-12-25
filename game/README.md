# The rules in the browser

This folder runs the converted rules (`original/raw/`) as WebAssembly. It is the one connection between the rules and everything else. The interface, the picture, the sound, the controls and mods all use the class `Game`.

    python original/build.py wasm                                        builds original/out/wasm/
    node tools/pack.ts                                                   packs the game's files into packs/
    node --test                                                          tests of this folder
    python judge/browser.py .tools/game --mission 5 --turns 300 --seed 1 compares every turn with the original

| File | Holds |
| --- | --- |
| `game.ts` | Start of a mission, turns, ticks, orders, pointer, reading and writing the state, mods |
| `boot.ts` | What the program does before the main menu |
| `image.ts` | Reads and writes copies of the memory |
| `hooks.ts` | What a mod can do with a function of the game |
| `events.ts` | Everything the rules ask the outside to show or play |
| `library.ts` | Files, texts and memory for the rules |
| `views.ts` | Records in memory as objects with named fields |
| `rules.ts` | The WebAssembly module, its memory and its slots |
| `built.ts` | Reads the built files and the packs, for tests in Node |

## How it works

- **Same addresses.** Every global sits where the original has it. So names, addresses and record layouts all come from `original/names.json`, a save is a copy of the memory, and the judge compares byte by byte.
- **Slots.** Every call from one game function to another goes through a variable that holds the function to call. A mod replaces its content. Functions without a hook stay as fast as before.
- **Pointers to functions.** Tables in the program hold addresses of the original's functions, for example what computer tribes can plan, the tracks of a flyby or the settings. The memory keeps these addresses. A call through a pointer goes to `call_address`, which finds the function that belongs to the address, and its slot. So nothing is translated when a mission loads.
- **Outside.** What only shows something is not converted. The rules call it, and the call becomes an event. A few functions must give an answer, such as "is the pointer on the control panel?". They are in `Game.answers`.

## One second

The original draws at most 40 pictures and plays 12 turns per second. Parts of the interface, the camera, trees and effects count in pictures. Each of these pictures is a tick here. `clock.ts` says when a tick is due and if it has a turn, and faster screens blend between two ticks.

    game.tick({
      turn: true,
      controls() {
        game.point({ ground: { x, y }, person: 12, screen: { x: 320, y: 200 }, onPanel: false })
        game.action(0x7e) // the click that gives an order
      },
    })

`point` says what the picture has under the pointer. The rules decide what a click there means, what a box around people catches and whether a building fits. The numbers of the actions are the cases in `process_cmd`; `original/docs/interface.md` describes them.

## A mod

    const mod = game.mod()

    // Mana comes twice as fast
    mod.hook('add_mana', { before: call => void (call.args[1] *= 2) })

    // Braves have double life
    mod.hook('init_person', {
      after({ args: [address] }) {
        const person = game.view('person', address)
        if (person.model === 2) person.life *= 2
      },
    })

    // The Shield spell passes over tribe 3
    mod.hook('shield_applies', {
      replace: (original, tribe, person) => (tribe === 3 ? 0 : original(tribe, person)),
    })

    mod.on('play_sound', (object, cue) => console.log('sound', cue))
    mod.remove() // takes everything back

`before`, `after` and `replace` work like Prefix, Postfix and a replacing patch in HarmonyX. Several mods can hook the same function. An error in a mod is reported, and the game goes on.

## Starting

    const files = createFiles(name => fetch(`packs/${name}`)) // app/files
    await files.load('core', 'mission 5')
    const game = new Game(program, { readFile: files.read })
    game.boot()
    game.start(5, 'single')

`boot` sets the memory up like the original does before its main menu (004a4450). The start has two parts:

1. **The tables of the program,** from `start.bin`. `tools/pack.ts` cuts them out of `d3dpoptb.exe`: the sections `.rdata` and `.data`, and two small tables that lie between the code. No code of the program is in it.
2. **The original's own start,** converted: options (`apply_default_options`), texts (`init_lang`) and everything else (`init_all`). As in the original, mission 1 is started once on the way, unseen. That leaves traces: without it, the computer tribes keep a spell in the first campaign mission that they should lose.

`start(mission, 'single')` is the original's menu for single missions, `start(mission, 'campaign')` its star map: Blue knows what he has learned, and gets two extra spells in some missions. A new campaign begins with `game.rules.call('start_campaign')`. Both load the mission with the original's code, which asks `readFile` for its files by name and at once. So the packs must be there before. `start` throws an error with the name of the first file that is missing; load the packs and call it again. The names of all packs, their files and hashes are in `tools/files.json`; `mission 5` stands for the packs that mission needs besides `core`. `start` works again at any time, for the next mission or the same one.

Compare a start without any help of the emulator with the original:

    python judge/browser.py .tools/game --start single --mission 5 --turns 600 --seed 1
    python judge/browser.py .tools/game --start campaign --mission 5 --after 4

After loading, the whole state and all globals that the rules use must be the same, and everything they point to: texts, models, shapes, animations, the lists of sprites. `OUTSIDE` in `judge/browser.py` lists the exceptions: the control panel, the star map and other things for the picture and the interface. Then every turn must be the same.

A saved game is a copy of parts of the memory with their addresses, see `restore`.
