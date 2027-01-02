# The original program

`names.json` is the one place for names of functions, globals and records in `d3dpoptb.exe`. `docs/original/` explains each system: how it works and what is easy to miss.

`converted/` holds the engine as converted C, one function per file. That includes the parts of the interface that decide something: what a click or key means, which people a box catches, when a message appears, how the camera moves by itself. What only draws or plays sound is not converted. Some functions of the original take a step and draw it, such as `draw_hud`, `draw_globe` and the reward flights. Here they only take the step. The functions of the program's start (`init_all`, `init_lang`, `load_game_sprites`, `start_campaign`, `create_campaign_record`) leave out windows, video, fonts and network, and `init_all` files on disk. `load_game` and `read_level_save` leave out what nothing asks for: place 0, the land and models behind the star map, and states of older versions. The code was made once from the decompiled program and is now edited by hand. Clean C++ replaces it file by file, in folders per topic beside it. [STYLE.md](STYLE.md) says how it is written, `records/` has its records.

    python engine/build.py
    python engine/build.py wasm
    python tests/original/calls.py .tools/game NAME --mission 5
    python tests/original/swap.py .tools/game --mission 5 --turns 300 --seed 1 --narrow
    python tests/original/invented.py .tools/game boats --mission 5
    python tests/original/prove.py .tools/game NAME
    python tests/original/prove.py .tools/game --since origin/main
    python tests/original/mutate.py .tools/game NAME --topic boats
    python tests/original/input.py .tools/game --mission 5 --ticks 300 --seed 1
    node tests/turns.ts --mission 5 --functions 12
    python tests/original/picture.py .tools/game --out help.png --do "mission 1; intro; key f1; frames 3"

The first command compiles everything for the emulator, the second for the browser (see [bridge](../bridge/README.md)). Both compare the records and globals of the C++ with `names.json`, and the second compares its functions with `converted/original.h`. `all.py ours` plays all recorded games and demos in ours alone and compares them with the sums that the original has left in them, in seconds. GitHub does the same for each pull request that changes the engine. `calls.py` repeats real calls of single functions in the original and in ours, and shows how much of each function ran. `invented.py` does the same in states that no game reaches, such as half-done searches or full boats. `prove.py` plays nothing: it shows for all inputs that the machine code of a function does the same as the original's, or says why it cannot. `mutate.py` puts small mistakes into a copy of our C++ and says which of them the comparisons notice. `swap.py` puts all functions into the running original, plays both games side by side with random orders, and traces a difference to the function that causes it. With `--vehicles 30` the player also has boats and balloons to use. `browser.py` does the same with the engine in WebAssembly. `input.py` plays random keys, clicks, drags, buttons and menus in both, and compares the interface too, picture by picture. `--opening` starts with the tour of the mission. A normal run hardly reads the encyclopaedia, so after a change there also run it with `--more help=30,script=3 --ticks 700` and a few seeds. `turns.ts` measures how long turns take, which functions take the time and what the dearest turn does. `picture.py` lets the original draw any situation and lists every sprite, text and triangle batch; `--all FOLDER` makes the reference pictures for the interface. The one for the browser compiles only files that have changed, or that take in a changed header. It compares contents, not times.

## Where the two may differ

In these places the original uses memory it never set, so its result is chance, or it stops with an error. Ours uses 0 or keeps the sensible value. Where it stops, ours does too, unless the player has chosen improved gameplay.

**Improved gameplay** is a choice of the player (`SessionFlag2::improved`, a bit that the original never reads). What repairs a bug that a game can reach asks for it, so without it ours does the same as the original, also where that stops. The judge plays without it. It also makes orders happen at once, but that is no change here: `app/controls/at-once.ts` calls the same functions earlier.

**A crowd** (`SessionFlag2::crowd`, another bit that the original never reads) is room for thousands of people: 24,575 objects in place of 1,999. `game.crowd` in the bridge sets it before a mission starts, and the judge plays without it. The objects from number 2000 on lie behind the memory of the original, and so does `object_by_id`, which is longer: `MOVED` in `wasm.py`. Everything that looks a number up there finds them. Only `clear_effect_cell`, an effect that no game makes by itself, counts from the first object instead, so it must not be used in a crowd. When an object asks for an order in its step, such as somebody who wants to fight or to rest, it does not take one of the 800 orders but one of 6,552 more. They have the numbers from 24,505 on, because there `ghost0_mem` lies behind the others, a table for what the original draws and nobody uses here. So whoever finds an order by its number finds these too. Whoever goes through all orders uses `each_order`. The 160 short-lived objects and the 400 routes stay as many as they are.

| Function | The original |
| --- | --- |
| `step_guard_orders` | A guard who joins with an old place number gets a goal from beyond the table of places |
| `step_shaman_guards` | When the last guard loses his order in the same turn, it divides by 0 and stops. With improved gameplay ours goes on |
| `step_building` and all that go along the queue of a school | What has taken the record of a deleted trainee can have a number of 2000 or more where people keep the next one. The original reads behind the end of `object_by_id` and stops. With improved gameplay the queue ends there, see `next_in_queue` |
| The same functions | What has taken that record can also have the number of somebody before it in the queue, or its own. The original then goes in a circle and never stops. With improved gameplay the queue ends before it comes back, see `end_queue` |
| `leave_building_slot`, `leave_building` | Who is thrown out of a school, by a Blast or by an enemy who went in, keeps his place in its list. They look for the school only in the cell where he is now. If he dies at another building, the school keeps his number, and when its training ends it takes whatever has got that number for somebody who comes out. That thing can then be in the lists of two cells, and who goes along one of them never comes to an end. With improved gameplay he leaves the building that has him, and a school forgets who is not inside (`forget_strangers`), which an older save can have |
| `update_person_health` | When the ground sinks below a building, the people inside drown in there. They are in the list of no cell then, but their first step takes them out of the list of their cell all the same. That breaks it, and it can become a circle, so that the turn never ends. With improved gameplay they leave the building first |
| `deliver_reward` | A lasting reward that is no building, mana or spell is counted under a number left by chance. Ours does not count it. No level has one |
| `step_hud` | A repeating button, such as the map of the control panel, does nothing when it is down for exactly 6 ticks: too long for one press, and too short to repeat. With improved gameplay it repeats one tick earlier |
| `order_forced_attack` | `b` of the order is never set, but `step_attack_order` reads it to group people on the march |
| `start_cell_search`, `next_search_cell` | A search goes in rings or in squares. With a third kind it leaves part of its record as it was, and answers with what an earlier call has left. Ours takes any other kind for rings. All 34 calls in the program ask for rings |
| `menu_key` | At a grey choice it reads a variable that it has never set, so chance decides whether the cursor keys stop there. Ours goes past it. Only its own options, which the page replaces, have grey choices |
| `init_hut_annex` | An annex without the arguments that name its hut gets a shape from memory that was never set. In a game only `set_up_building` creates one, and it gives them. Level files cannot have any. Command 0x86, a cheat that puts any object on the map, gives none |
| `append_obstacle_path` | With a third follower, or a path of more than 256 nodes, it copies over other memory, and byte by byte in another order than ours. The only call, in `solve_person_path`, asks for follower 0 or 1, and `search_person_path` takes the most nodes from a byte |
| `available_fight_slot` | With a wild person in the fight it writes one byte before its array and damages a register of its caller. `select_combat_target` then loses a target |

Here ours does something else on purpose:

| Function | Ours |
| --- | --- |
| `remove_person_order` | Who is sent from tree to tree keeps his wood in the original, and works at the second tree for nothing, because he can carry no more. With improved gameplay he puts it down before he goes on, as in version 1.5 |
| `visit_follower` | While only people nearby count, a right click on the portrait of the Shaman does nothing in the original when she is far away, until it has shown her once since the mission began or she came back to life. Other functions say that she always counts. With improved gameplay the camera goes to her |
| `main_loop_inner` | All objects draw from one row of random numbers. In a match ours gives each object numbers of its own in each turn. Or an order that comes late would change what all people do after it, and each of them would jump on the screen of somebody far away |
| `rebuild_object_lists`, `clear_objects_and_cells`, `create_object` | With a crowd they also give out the objects behind those of the original |
| `main_loop_inner` | The same. With a crowd the page plays it in parts instead, by `begin_turn` and `go_on_with_turn`, which are ours. Only what happens between two parts, such as a click, can change the turn |
| `allocate_person_order` | With a crowd people who ask for themselves get one of the orders behind those of the original, and none when nearly all of these are in use. So the 800 are there for the player |
| `cancel_invalid_orders`, `set_dismantling`, `step_guard_orders` | With a crowd they also go through those orders |
| `start_combat_response`, `start_firewarrior_response` | With a crowd who sees enemies from the same cell, as far as others and as ready as they are, gets the order that they have. It says only where and how far to attack, so nobody can tell the difference, and there are not enough for thousands |
| `select_combat_target`, `select_firewarrior_target` | With a crowd they look from the middle of a square area outward and stop after 20 targets. All who attack by themselves have such an area. The original looks row by row and takes up to 64 |
| `find_resting_slot` | With a crowd it remembers which cells were full, and goes past them for the rest of the turn |
| `reusable_person_route` | With a crowd it looks at no more than the 100 newest routes |
| `plan_person_destination` | With a crowd no more than about 40 people of a tribe who go after an enemy by themselves get a new route in a turn. The others go straight on, and ask again |
| `find_idle_work` | With a crowd each has up to 63 turns more patience, by his number. Thousands who come to rest in the same turn would else look for work in the same turn again and again, each through all objects |
| `insert_by_distance` | With a crowd it ends at the 100th place of the list. The original writes behind it from the 102nd person on whom it puts in. Up to 200 people that is a small piece of memory, with thousands a large one |
| `list_saves`, `delete_picked_game` | The list to load also has the automatic saves and the quick saves of other tabs. If there are some, empty places are left out, so a row is not the number of a place |
| `step_star_map` | A click counts where the pointer has only just come. The original finds the button under it after the click |
| `menu_key` | A button can be grey, too, and the cursor keys go past it. The original knows only grey choices |
| `init_help_history` | Room for one more topic: after the 64th the original writes behind the end |
| `load_picked_game`, `pick_game_to_load` | The original shows the last picture again until the game comes. The page does that by itself |
| `get_unit_name` | The names are in our code, so the same texts have other addresses |

Keys: the original sorts `default_key_bindings` into lists by key when it starts, and own keys change these lists. Ours reads the table itself, so own keys change its rows. `key_layout` chooses the keyboard: 0x14 American, 6 German, 5 French and so on.

With orders that make no sense, such as leaving a building that is not one, the original can crash in `set_person_occupancy`. Or it takes some other memory for a person, even the background picture of the star map, which we do not load.

## Decompile

`decompile.py` turns the whole program into C, using the names. The result goes to `engine/out/` and is not committed. The first run takes about 4 minutes, later ones under 2.

    python tests/original/get_game.py
    GHIDRA_HOME=... JAVA_HOME=... python engine/decompile.py .tools/game/d3dpoptb.exe

| Needs | SHA-256 |
| --- | --- |
| [Ghidra 12.1.3](https://github.com/NationalSecurityAgency/ghidra/releases/download/Ghidra_12.1.3_build/ghidra_12.1.3_PUBLIC_20260817.zip) | `93a5d11a9ad510622acaaf908c556a7b9b764d338e78a7567f3689bf5081fd54` |
| [JDK 21 for Linux x64](https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.12.1%2B1/OpenJDK21U-jdk_x64_linux_hotspot_21.0.12.1_1.tar.gz) | `ce79869e1307ed8ee1e2baa86a412b1eb5b75d10a01006d788a6f968bcfaee94` |

`--fresh` starts over, `--graph-only` skips the C, `--threads` sets the number of threads. `graph.json` lists who calls whom. `reach.json` lists what a turn and the loading of a level can reach.

Once the engine, menus and drawing are clean C++, this script and Ghidra are no longer needed.

## Names

| `confidence` | Meaning |
| --- | --- |
| `confirmed` | Checked in the code |
| `hint` | Not checked. Mostly a name from the community project [pop3-rev](https://github.com/hrttf111/pop3-rev/tree/60408e4e99b76ab2e5461897c8e1b33756360eaa) |
| `library` | C runtime, recognised by Ghidra |
| `none` | Unknown. Only its group is given |

- The file lists every function of the program. The script removes others that Ghidra guessed, mostly parts of switches.
- A `hint` field next to `name` is the community name we replaced.
- `group` is the system a function belongs to. It is judged from its place in the program and its callers.
- Record fields are `[offset, type, name, note]`. Types: `u8` to `u32`, `i8` to `i32`, `f32`, `f64`, `char`, `wchar`, other records, with `*` and `[n]`.
- `purpose` says what a function or global is for, `params` and `returns` are its types, `size` is in bytes.
- `object` is the common part of all 179-byte object records. All other records of `0xb3` bytes, such as `person`, `building` or `shot`, are the same record with the fields of that class or model.

There is no random number function: the program repeats `r = r * 0x24A1 + 0x24DF`, then rotates `r` right by 13 bits, wherever it draws. `game_state.random` belongs to the simulation, `cosmetic_random` to sound, messages and some effects.

## Other sources, not checked

- [populous-recomp](https://github.com/veritr1x/populous-recomp): the original recompiled for the browser. It expects another build of the program.
- [OpenPopTB-MacOS](https://github.com/iagodemacedo/OpenPopTB-MacOS): the software version, recompiled for Mac.
- [faithful](https://github.com/hrttf111/faithful): land, water and animation in Rust, GPL.
- [Pop World Editor by PopRe](https://github.com/PopRe/Pop-World-Editor): compiler and decompiler for the level scripts.
- [Rendering notes](https://github.com/peterderivaz/populous) by peterderivaz.
- `manual.pdf` and `quick reference card.pdf` in the game folder.
- Our old research by topic: `git ls-tree --name-only 77228bbf decomp/research/` in the private repo `populous-new-dawn-history`. Parts of it are wrong. The documents here win.
