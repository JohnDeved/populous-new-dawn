# The rules in the browser

This folder runs the converted rules (`original/raw/`) as WebAssembly. It is the one connection between the rules and everything else. The interface, the picture, the sound, the controls and mods all use the class `Game`.

    python original/build.py wasm                                        builds original/out/wasm/
    node --test                                                          tests of this folder
    python judge/browser.py .tools/game --mission 5 --turns 300 --seed 1 compares every turn with the original
    python judge/input.py .tools/game --mission 5 --ticks 300 --seed 1   the same with keys, clicks and the control panel

| File | Holds |
| --- | --- |
| `game.ts` | Turns, ticks, orders, reading and writing the state, mods |
| `input.ts` | Pointer, keys and mouse buttons for the rules |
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
- **Outside.** What only shows something is not converted. The rules call it, and the call becomes an event. A few functions must give an answer, such as the time. They are in `Game.answers`. Tables name such functions too, for example what a row of a menu does; these calls become events the same way.

## One second

The original draws at most 40 pictures and plays 12 turns per second. Parts of the interface, the camera, trees and effects count in pictures. Call `tick()` 40 times per second, 12 of them with `turn: true`, and blend between two states for faster screens.

    game.point({ screen: { x: 320, y: 200 }, ground: { x, y }, person: 12 })
    game.tick({
      turn: true,
      controls() {
        game.key(0x1f, true) // S, the statistics
        game.mouse(MOUSE.left, true)
        game.mouse(MOUSE.left, false)
      },
    })

`point` says what is under the pointer: ground, person, thing, an info panel and its entry, a link or button of the encyclopaedia, a row of a menu. `key` and `mouse` pass on what the player does. The rules decide what that means: they find the button of the control panel under the pointer, know when a tooltip shows, which key fits first, what a box around people catches and whether a building fits. The interface only reads the result: `panels` and `buttons`, `tooltip_text` and `tooltip_shown`, `help_topic`, `menu`, the reward flights.

- The place of the pointer counts in pixels of 640 x 480, whatever the window has.
- `pressButton(38)` presses a button of the control panel without the mouse, in the next tick. The ids are in `fixed_panel_buttons`. The press is lost while the input is locked, the menu is open or the panel is hidden, like a click. With the help pointer, the encyclopaedia or the statistics open use `point` and `mouse`: a click then shows the help page of the button, or closes the statistics, and `pressButton` does not.
- `action(number)` runs one action directly. The numbers are the cases in `process_cmd`; `original/docs/interface.md` describes them.
- The interface lays out texts, so it tells the rules three results: `message_box_places` (or it uses `pressBoxButton`), `help_scroll_end` and the last picture place of a reward (`reward_flight_start_point`, which a hook can replace).
- With the option of scrolling tooltips the interface counts `tooltip_scroll_wait` down and then moves `tooltip_scroll`. The rules only set both back.
- `shake` is what an earthquake adds to the camera in this tick. The camera in memory does not have it.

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
