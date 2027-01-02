# The engine in the browser

This folder runs the converted engine (`engine/converted/`) as WebAssembly. It is the one connection between the engine and everything else. The interface, the picture, the sound, the controls and mods all use the class `Game`.

    python engine/build.py wasm                                                             builds engine/out/wasm/
    node tools/pack.ts                                                                      packs the game's files into packs/
    node --test                                                                             tests of this folder
    python tests/original/browser.py .tools/game --mission 5 --turns 300 --seed 1           compares every turn with the original
    python tests/original/input.py .tools/game --mission 5 --ticks 300 --seed 1             the same with keys, clicks and the control panel
    python tests/original/menus.py .tools/game --seed 1                                     the menus before a game, from the start of the program
    python tests/original/demo.py .tools/game                                               the Rolling Demo, every turn of all recorded games
    node tests/page/rolling.ts                                                              Rolling Demo and Coming Soon in the page, with real mouse and keys
    node tests/page/page.ts                                                                 plays missions in Chromium and in Node, and compares the memory
    pnpm exec vite build --mode game                                                        dist/: the page with engine and packs, for any folder of a static host
    node tests/player/games.ts                                                              plays whole games as a player would, and writes them to tests/player/recordings/
    python tests/original/saves.py .tools/game --mission 5                                  saves and loads in the original and with the engine, and compares files, memory and turns
    node tests/saves.ts                                                                     a loaded game goes on exactly like the saved one, in all missions; --page in Chromium
    node tests/original/replay.ts                                                           plays recorded games again, and compares the state with what was recorded
    python tests/original/replay.py .tools/game tests/player/recordings/mission-2.gz        the same game in the original, every tick compared

The page records every mission while it is played. A recording holds what reached the engine and checksums of the state. One that begins with a save, in a campaign or after another mission also holds the memory of the mission at that moment, as a save does; no other part of the original. The reports of players have one in them, see [tests/README.md](../tests/README.md).

| File | Holds |
| --- | --- |
| `game.ts` | Start of a mission, turns, ticks, orders, reading and writing the state, mods |
| `boot.ts` | What the program does before the main menu |
| `demo.ts` | What the page has to know of the Rolling Demo in advance |
| `image.ts` | Reads and writes copies of the memory |
| `save.ts` | Saved games: what is in one, and how it goes on |
| `copy.ts` | A copy of the mission in memory, for recordings, after an error and for matches |
| `ahead.ts` | Whether something comes within the next turns: it plays them without a trace |
| `input.ts` | Pointer, keys and mouse buttons for the engine, and the codes of the buttons |
| `situation.ts` | What the engine shows now: which screen, a page over the world, what is in hand. And the numbers for that: screens, menus, missions, bits of flags, options. If more than one file needs such a number, it stands here. Numbers of objects, cells, pictures, texts and actions are not here, but with the code that reads them |
| `hooks.ts` | What a mod can do with a function of the game |
| `events.ts` | Everything the engine asks the outside to show or play |
| `library.ts` | Files, texts and memory for the engine |
| `shared.ts` | Two routines of the original that several parts of the page need: headings, and the rows of pictures |
| `views.ts` | Records in memory as objects with named fields |
| `engine.ts` | The WebAssembly module, its memory and its slots |
| `match.ts` | A match of several players: turns, orders, guesses and going back |
| `match-start.ts` | How a match begins: map, seats, teams |
| `match-orders.ts` | Which orders count in a match, for the pages and the server |
| `match-memory.ts` | What of the memory is the player's screen, and stays when a match goes back |
| `match-choice.ts` | Shows at once whom the player has chosen, though his order waits for its turn |
| `match-deaths.ts` | Shows no Shaman dead before it is certain |
| `match-drawn.ts` | What the original changes in the match while it draws, for the games that are not drawn |
| `match-frames.ts` | The match after some of its turns, so that who watches it from a file goes back at once |
| `match-glide.ts` | Where people are drawn after a correction, so that nobody jumps |
| `match-watch.ts` | Somebody without a seat: his hands do nothing, and he sees through the eyes of a player |
| `match-heard.ts` | Tells each sound and effect once, though its turn is played again |
| `match-sum.ts` | The number that must be the same for all players after a turn |
| `match-file.ts` | What it takes to play a match again: its plan and its orders, for reports |
| `match-log.ts` | What one player saw of a match and did: breaks, corrections, lost orders, presses, sums. For the same reports |
| `match-minute.ts` | The same of each minute in a few numbers, for the records of the server |
| `built.ts` | Reads the built files and the packs, for tests in Node |

## How it works

- **Same addresses.** Every global sits where the original has it, except `object_by_id`, which is longer here and lies behind the original's memory. So names, addresses and record layouts all come from `engine/names.json`, a save is a copy of the memory, and the judge compares byte by byte.
- **Slots.** Every call from one game function to another goes through a variable that holds the function to call. A mod replaces its content. Each call first asks whether the slot still holds the game's own function, and then calls that directly. A call through the slot takes longer: a turn needs 20 % less time this way. So functions without a hook stay fast.
- **Pointers to functions.** Tables in the program hold addresses of the original's functions, for example what computer tribes can plan, the tracks of a flyby or the settings. The memory keeps these addresses. A call through a pointer goes to `call_address`, which finds the function that belongs to the address, and its slot. So nothing is translated when a mission loads.
- **A crowd.** `game.crowd = true` before a mission starts gives it room for 24,575 objects. Whoever goes through all objects asks `game.objects` for the end, and tables by number have `MOST_OBJECTS` places. Such a mission cannot be saved, because its objects do not fit into the state of the original, and a recording of it does not play again; the page makes none. The orders that people there give themselves lie in the place of a table for what the original draws, which is emptied when a level begins. Its turns are played in parts: a tick plays the first one, and each picture until the next tick another (`game.turnParts`, `game.goOn()`), so that no picture has to wait for all of it. The turns are shown a tick later for that (`late` in `clock.ts`). `game.finishTurn()` plays the rest at once. Matches, demos and loaded games never are one.
- **Outside.** What only shows something is not converted. The engine calls it, and the call becomes an event. A few functions must give an answer, such as the time. They are in `Game.answers`. Tables name such functions too, for example what a row of a menu does; these calls become events the same way.

## One second

The original draws at most 40 pictures and plays 12 turns per second, in the Rolling Demo 14 of both. Parts of the interface, the camera, trees and effects count in pictures. Each of these pictures is a tick here. `clock.ts` says when a tick is due and if it has a turn, and faster screens blend between two ticks.

    game.point({ screen: { x: 320, y: 200 }, ground: { x, y }, person: 12 })
    game.tick({
      turn: true,
      controls() {
        game.key(0x1f, true) // S, the statistics
        game.mouse(MOUSE.left, true)
        game.mouse(MOUSE.left, false)
      },
    })

`point` says what is under the pointer: ground, person, thing, an info panel and its entry, a link or button of the encyclopaedia, a row of a menu. `key` and `mouse` pass on what the player does. The engine decides what that means: it finds the button of the control panel under the pointer, knows when a tooltip shows, which key fits first, what a box around people catches and whether a building fits. The interface only reads the result: `panels` and `buttons`, `tooltip_text` and `tooltip_shown`, `help_topic`, `menu`, the reward flights.

- The place of the pointer counts in pixels of 640 x 480, whatever the window has.
- `pressButton(38)` presses a button of the control panel without the mouse, in the next tick. The ids are in `fixed_panel_buttons`. The press is lost while the input is locked, the menu is open or the panel is hidden, like a click. With the help pointer, the encyclopaedia or the statistics open use `point` and `mouse`: a click then shows the help page of the button, or closes the statistics, and `pressButton` does not.
- `action(number)` runs one action directly. The numbers are the cases in `process_cmd`; `docs/original/interface.md` describes them.
- The interface lays out texts, so it tells the engine three results: `message_box_places` (as on a screen of 640 x 480, whatever the window has), `help_scroll_end` and the last picture place of a reward (`reward_flight_start_point`, which a hook can replace). It also answers `draw_credits_text` after each step of the credits: when no line shows any more, it lets them begin again.
- `pressBoxButton(0)` presses the first button of the message box without the mouse, in the next tick.
- With the option of scrolling tooltips the interface counts `tooltip_scroll_wait` down and then moves `tooltip_scroll`. The engine only sets both back.
- After `left` turns true the engine has asked for another screen, for example with Space after a result. `leave()` ends the mission. `interface_state` then says which screen is on: 7 the menus, 10 the star map, 12 the credits, and `begins` that it is not set up yet. `tick` takes their steps too. `app/flow.ts` does all of this in the page, and loads the files of each screen.
- `shake` is what an earthquake adds to the camera in this tick. The camera in memory does not have it.

## A match

`Match` runs a match of several players. It gets and gives bytes, and knows nothing of lines, rooms and pages; those are in [server/README.md](../server/README.md). The game runs ahead of the server, so an order happens at once. It goes back when the others have done something that it did not foresee.

What a player can rely on, above all in a duel of Shamans:

- **His orders count in the turn in which he sees them,** as long as his line is steady. An order that would reach the server too late is shown, and counts, a turn later. Whom he has chosen shows at once all the same, also when the server gives the order a later turn. When its turn comes, it leaves his hand alone: the press, the box, the tool and the people that he has now. With a cast that waits the Shaman calls out at the click, and there is a shot less on the button (`announceCast`).
- **The picture is hardly farther ahead than his orders need.** All that is ahead is a guess about the others. An order comes back with the number of turns that the server had told by then. So the page knows by when it was there, also if the answer was slow on its way back (`follow`).
- **Hits and pushes show at once.** Nothing is held back there, so the flight of another Shaman can still change.
- **No Shaman is shown dead who then lives.** In a guess she keeps a life of 1, floats, walks through Swamp, and stands still after Lightning. Her death shows when it is certain: 85 ms later at a ping of 30, 165 at 60, 250 at 150 and 335 at 250.
- **A late order changes only whom it is about.** `play` sets the random number of each turn, and the engine gives each object its own numbers from that, see `own_random` in `engine/objects/turn.cpp`. With one row of numbers for all, as in the original, one more draw changed what a third of all people near a fight did next.
- **Nobody jumps after a correction.** They are drawn where they were seen, and glide to their place: half of the way in three turns, but no more in a turn than one walks, and from more than a cell away in seven. That comes on top of their own steps, so for a moment somebody can look twice as fast. Slower looks calmer, but then a Shaman who keeps turning in a duel is never drawn where she is. A click takes whoever is seen there, and most spells then follow him. Only somebody who is farther away than he can have walked in the turns that were a guess, at least five cells, is put there at once: something has moved him, such as a Teleport.
- **A server that stands still costs only that time.** Half a second after it goes on, the match goes back to the turn that is due, and orders do not wait for long. The page is not sure before, because after a hole in the line news can come in parts. For up to a second and a half they can wait for those that he has given meanwhile.

`tests/duel.test.ts` proves this with duels over bad lines. `MATCHES=long` adds two that take longer. `node tests/duels.ts` makes long tables of how a duel feels.

    const match = new Match(game, { map: 133, seat: 0, empty: [3], teams: [1, 1, 1, 1], seed: 0, names: ['Ann', 'Bob', 'Cleo'] }, {
      send: bytes => socket.send(bytes), // 15 bytes are an order, 8 a sum
      ended: result => {},               // 'won' or 'lost'
      out: seat => {},                   // this tribe is beaten, or its player has left
      died: ({ id, seat, model }) => {},
    })

The packs `core` and those of the map must be there before. Of a name count 15 letters, and what the fonts of the original do not have becomes the letter without its sign, or `?`. Everybody plays the improved game. What `ended`, `out` and `died` tell is certain. So are the messages of the engine, and `WON` and `LOST` in `session_flags`; they come later than the picture by the way to the server.

| When | Call |
| --- | --- |
| Every frame | `clock.advance(match.time(now), ...)` in place of `clock.advance(now, ...)`, with a new `Clock` for the match. It runs up to 15 % faster or 8 % slower, and after a freeze up to three times as fast, to be in time. `tick` as always; a tick of a match can be one without a new turn |
| In `controls` of `tick`, after each thing that can give an order | `match.give()`. During a match `hurryOrder()` is the same. Two orders in one turn need two calls. It ends a box around people too, see `stepBox` |
| Bytes from the server | `match.hear(bytes)`, also those that come before the first tick |
| `pong` | `match.measured(ms)`: the way there and back. Orders that come back measure it too |
| `{differs}` | `match.again(differs)`. It plays everything again behind the picture. Until that is done, about 2 seconds for each minute of the match, the match goes on as it is |
| The line is broken | `match.reconnected()` before the next one opens, and there `have=` with `match.closed`. Own orders that have never come there go out with its first message, but none that is four seconds old, and none after a long gap |
| The page was loaded again | A new `Match` and `have=0`. The server tells everything from the start |
| The page is hidden, or a curtain is up | `match.work(20)` again and again: so many milliseconds of catching up. A tick alone does 3, and 6 after a long gap |
| The match is over for this page | `match.end()` before another mission starts. That one is no network game any more, and has the gameplay that the player has chosen |

To draw: `game.asides` has, by the number of a person or vehicle, how far from his place in the game he is drawn: x, y and height to add. It changes with each turn, and without a match it is undefined. `Things.take` in app/picture/objects.ts adds it, and so the whole picture has it. What takes a place from the engine itself has to add it too: the camera that follows somebody, and panels that hang on him.

To read: `trip` is the way to the server and back in milliseconds, as an order needs it, time for a sign above 250. `turn` is the one on the screen, and can go back after the server has stood still, `closed` the last one of the server, `certainTurn` how far the certain game is. `behind` counts closed turns that the player has not seen. Above `GAP` (24, two seconds) orders are not taken and the picture stands still until it is there: time for a curtain. After a shorter freeze, of the page or of the line, the clock runs up to three times as fast until the picture is in time again, and no turn is left out. Until then his orders wait for their turn: 0.8 seconds after a freeze of the page of 0.7, and 1.2 after one of 1.5. `waits` says that nothing has come from the server for 40 turns, a bit more than three seconds, and the game stands still. For somebody who watches it is 26. `result` and `out` say who has won and who is out.

- A cast shortly before a hit throws the Shaman comes to `give` one turn late, see `app/controls/at-once.ts`. For the match it is an order like all others. Only her voice and the button tell of it at the click.
- An order that the server does not send back within 4 seconds vanishes from the picture. A new line gives it 4 more.
- Only the orders in `match-orders.ts` go out: none for speed, options, cheats, alliances or the end of a level. Each page also looks whether an order is about something that the player has. All leave out the same ones. A page that leaves says so to the server, which takes the tribe out for all.
- A match begins with the records of the tribes as `boot` has left them (`unusedTribes`). Each level leaves something there that the start of the next one does not clear, and only on this page.
- A tribe without a player is gone for good. In the original its Shaman comes back after half a minute and stands there until the end (`endReturn`).
- A tick changes nothing that counts, but the interface may keep numbers of objects. Whatever a page keeps itself, such as the person whom the camera follows, can be gone after a tick.
- The engine deletes a guard post without an order. The match remembers that, but not when the page is loaded again: then the post is there once more, without any effect on the match.
- `log` writes down for a report what was different on this screen, see "Reports of players" in `app/docs/platform.md`. It only reads. `log.corrected` compares the picture, with people where they were drawn, with the better guess that takes its place: 0.02 ms with 400 people and spells everywhere.
- `log.minute` counts the same for the records of the server, see [Records](../server/README.md#records). The page takes it once a minute, and with that the next one begins.
- A mod that changes the engine must be the same for all, or the games differ.
- `tests/match-memory.test.ts` finds by itself what a match leaves behind when it goes back. What a page adds to the memory of the engine belongs to `SCREEN` in `match-memory.ts`, or to the match for all.
- What a tick changes in the match belongs to `playTicks` in `match.ts` too. Otherwise it comes again whenever the match goes back. `tests/match-ticks.test.ts` looks at that.

### Who only watches

A plan with `seat: -1` is for somebody without a seat. All else of the plan is the same as for the players, and so are the calls above. He sees only closed turns, 6 behind the server, so nothing that he sees is taken back. After a short hole in the line his game runs up to twice as fast, after a long one it jumps. While no turns come its clock runs as always. He sends sums and no orders, and a click in the world does nothing.

| To read or set | |
| --- | --- |
| `watches` | He has no seat |
| `eyes` | The tribe whose panel, colours, messages and voice he has. At first it is the first one with a player. Set another one at any time: it counts from the next tick, and the camera stays where it is. Only before he has seen a turn it flies to the home of the new one. A tribe that is out or empty is not taken. When his own is out he gets the next one. `undefined` is nobody: the panel is gone, no message comes, and he only hears what everybody hears. What the engine has for one player alone becomes the cue of the others or nothing. The colours, the statistics, the invisible people and the smoke of the buildings stay those of the last eyes. Behind the menu nothing changes until it is closed |
| `progress` | 0 to 1, how much of the closed turns has been played. For a notice while `behind` is above `GAP` |
| `winners` | The seats that have won, allies together, or `[]` when all have left. `undefined` until then. The call `over(winners)` tells it once |

- `result`, `ended`, `WON` and `LOST` stay empty: they are for a player.
- Who comes late plays all turns from the start, without their sounds and messages. Call `match.work(20)` in each frame until `behind` is no longer above `GAP`. Half an hour of a match (21,600 turns) takes 1 to 3 seconds in Node on an M5, by the number of people. That is the work of the engine itself. A sum takes about as long as a turn, so while he catches up he makes only those that he sends.
- `waits` says that nothing has come for 26 turns.
- In an Armageddon the camera goes there and the panel closes, as for a player. But he can still move the camera, and it is not taken there again.
- He can look at the buildings and people of all, but the engine selects nobody for him.

## A mod

[app/docs/mods.md](../app/docs/mods.md) is the page for makers of mods. In a mod `api.hook` and `api.on` do what is here `mod.hook` and `mod.on`.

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

`start(mission, 'single')` is the original's menu for single missions, `start(mission, 'campaign')` its star map: Blue knows what he has learned, and gets two extra spells in some missions. A new campaign begins with `game.engine.call('start_campaign')`. Both load the mission with the original's code, which asks `readFile` for its files by name and at once. So the packs must be there before. `start` throws an error with the name of the first file that is missing; load the packs and call it again. The names of all packs, their files and hashes are in `tools/files.json`; `mission 5` stands for the packs that mission needs besides `core`. `start` works again at any time, for the next mission or the same one. `restart()` is Restart Level of the menu over the game, for the mission that runs. `demo()` starts the Rolling Demo; `demo 1` stands for the packs of its first game. A mission or a saved game that starts meanwhile ends it.

Compare a start without any help of the emulator with the original:

    python tests/original/browser.py .tools/game --start single --mission 5 --turns 600 --seed 1
    python tests/original/browser.py .tools/game --start campaign --mission 5 --after 4
    python tests/original/browser.py .tools/game --start single --mission 5 --again

After loading, the whole state and all globals that the engine uses must be the same, and everything they point to: texts, models, shapes, animations, the lists of sprites. `OUTSIDE` in `tests/original/browser.py` lists the exceptions: the control panel, the star map and other things for the picture and the interface. Then every turn must be the same.

A saved game is a copy of parts of the memory with their addresses, see `save.ts` and `app/docs/platform.md`. The engine writes and reads the original's files through `writeFile` and `readFile`; `app/saves` keeps them in the browser.

In the page `play(mission, how)` and `restart()` of `app/flow.ts` do all of this, again and again without a reload. Without anything in the address the page begins with the title page. `?mission=5` starts a mission, `?levels` shows the original's list of single levels, `?missions` shows a row with all of them, and `&state` a line with the turn.
