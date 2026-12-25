# The rules in the browser

This folder runs the converted rules (`original/raw/`) as WebAssembly. It is the one connection between the rules and everything else. The interface, the picture, the sound, the controls and mods all use the class `Game`.

    python original/build.py wasm                                        builds original/out/wasm/
    node --test                                                          tests of this folder
    python judge/browser.py .tools/game --mission 5 --turns 300 --seed 1 compares every turn with the original

| File | Holds |
| --- | --- |
| `game.ts` | Turns, pictures, orders, pointer, reading and writing the state, mods |
| `hooks.ts` | What a mod can do with a function of the game |
| `events.ts` | Everything the rules ask the outside to show or play |
| `library.ts` | Files and texts for the rules |
| `views.ts` | Records in memory as objects with named fields |
| `rules.ts` | The WebAssembly module, its memory and its slots |
| `built.ts` | Reads the built files, for tests in Node |

## How it works

- **Same addresses.** Every global sits where the original has it. So names, addresses and record layouts all come from `original/names.json`, a save is a copy of the memory, and the judge compares byte by byte.
- **Slots.** Every call from one game function to another goes through a variable that holds the function to call. A mod replaces its content. Functions without a hook stay as fast as before.
- **Pointers to functions.** Tables in the program hold addresses of the original's functions, for example what computer tribes can plan, the tracks of a flyby or the settings. The memory keeps these addresses. A call through a pointer goes to `call_address`, which finds the function that belongs to the address, and its slot. So nothing is translated when a mission loads.
- **Outside.** What only shows something is not converted. The rules call it, and the call becomes an event. A few functions must give an answer, such as "is the pointer on the control panel?". They are in `Game.answers`.

## One second

The original draws at most 40 pictures and plays 12 turns per second. Parts of the interface, the camera, trees and effects count in pictures. Call `picture()` 40 times per second, 12 of them with `turn: true`, and blend between two states for faster screens.

    game.picture({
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

## Starting a mission

`load(number)` starts a mission from the game's own files, with the original's loading code. It asks `readFile` for them by name, all at once, so the browser has to fetch them first: `levels/levl2NNN.dat`, `.hdr` and `.ver`, `cpatrNNN.dat` and `cpscrNNN.dat` (computer tribes), the landscape's `data/pal0-X.dat`, `fade0`, `ghost0` and `anibl0`, and `objects/objs0-N` with `facs0`, `pnts0`, `aniob0` and `morph0`. The state after loading is the same as in the original.

`start_campaign_level(number)` does the same the way the star map does it, with the two extra spells.

Both need the memory as it is when the program has started. Today `restore` gets it from the emulated original. To make it without the emulator:

1. **Tables of the program.** Copy the sections `.rdata` and `.data` of `d3dpoptb.exe` to their addresses, and the few tables in `.text` from 0x580000 on. No code of the program is needed.
2. **What the program loads at its start** (004a4450 to 004a4586): the balance values from `levels/constant.dat`, the texts, the shapes of buildings (`load_shapes`, converted), the sprites with the lengths of all animations (`vstart`, `vfra`, `vele`; `load_game_sprites`, not converted), and the options (`set_startup_defaults`, not converted).

A saved game is the same as `restore`: parts of the memory with their addresses.
