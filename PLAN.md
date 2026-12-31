# Deep clean and rebuild

**Goal:** a small, fast codebase that plays exactly like Populous: The Beginning.

The game rules become clean C++, taken from the original program and proven against it. Everything that does not serve the game is deleted.

## Decisions

| Topic | Decision |
| --- | --- |
| Name | **Populous: Stonehead**, after the Stone Heads of the game. The address is `stonehead.app`, the repo `populous-stonehead`. |
| Size | Whole repo from about 1.2M lines to at most 240k, including the C++. The estimate below is 135k. Hand-written TypeScript from about 92k to 25k or less. The C++ has no size limit: it is as long as the original needs. |
| Simulation | The original's own rules, converted to C and later cleaned into small, modern C++ in `engine/`, compiled to WebAssembly. The old core is deleted, not migrated. |
| Judge | The original program, run in a CPU emulator and compared turn by turn. Its files are checked against known hashes. |
| Original code | In this public repo, for the rules only: everything that decides what happens in the game. That includes which people a selection catches, what an order does, and when a message or sound starts. Library code and Windows glue stay out. |
| Exactness | Classic mode matches the original, quirks included. Fixes for original bugs are on by default and can be switched off. |
| Rendering | New, in Three.js with `WebGPURenderer`, which falls back to WebGL2 by itself. The standard picture has the original's look. Modern light, shadows, water, shaders and post effects are options the player turns on. |
| Look "2D-HD" | A preset of its own beside Original, Ultra and Pixel art, after the HD-2D games: **the pixels stay hard, the light becomes modern.** The colours of land, people and sky stay those of the original. Real shadows, also of people; light from shots, spells, fire and lava; glow, haze, water, materials. Blur is gentle in the normal view and strong up close. Day and night begin in the mood of the original's landscape and then move on, about 20 minutes a day, bright enough to play. Weather fits the landscape and changes. It is picture only and never changes the engine. Speed comes first: a fixed budget, a measured price for each effect, three levels that adjust by themselves, and nothing of it costs the other looks. The steps are in `app/docs/2d-hd.md`. |
| Interface | New, painted on canvas from lists of pictures, frames and text, with plain Vite. This is the fastest way to a complete game that matches the original. The original's interface is one canvas over the world; React neither holds nor places it. What the original does not have, such as new windows, tools and windows of mods, is made with React. It must look and behave exactly like the original: frames, spacing, line breaks, transparency, timing. Only two things differ: text and pictures are drawn crisply at any size, and the layout fills wide screens. The version before the big delete was too different in places, for example its message boxes, so it is not the template. |
| Settings | Our own page in place of the original's options, before a game and during one, because most of them mean something else here. It looks as if it belonged to the original, but it is made with React like all new windows, and new settings, also those of mods, are easy to add. The interface always has the size it has at 480 lines. What was the resolution is now how much of the world one sees. First graphics settings: detail of land, buildings and objects up to sharper than the original's highest, all of them with sharp pixels as a style, people and effects that get smaller with distance (the original draws them in one size), kinds of smoothed edges, and a CRT filter. The standard values give the original's look. |
| Extras that stay | Modern displays, extra camera controls and keys, touch controls for tablets. |
| Extras that go | Help and hint texts, invented UI, accessibility attributes the original has no use for. The all-missions list moves to the developer menu. |
| Controls | What the player's hands do (keys, mouse, touch) is new TypeScript with the original's exact numbers, independent of the frame rate. Automatic camera movement (flights, following, world view, tours) is the original's converted code, blended between its steps. Both are tested against the original. |
| Keys | W, A, S and D move the camera from the start. Statistics (S) and scatter (D) get other keys. A switch in the options brings back the original keys. |
| Names of folders | `engine/` holds the engine, that is the rules of the original program, `engine/converted/` what is still converted C, `docs/original/` the documents about the original, `bridge/` the connection to the engine, and `tests/` the comparisons with the parts `original`, `player` and `page`. The class is called `Game`. `game.rules` stays as a second name of `game.engine`, for mods that exist. |
| Preview | A separate address on the owner's Cloudflare account shows the newest state. The owner sees its GitHub workflow before it goes in. It builds only what has changed, which takes about 20 seconds instead of two minutes. |
| Multiplayer | Matches of two to four players over a link, as the players know them from Populous Matchmaker: room, chat, map, tribe, play. No work with the people of the Matchmaker for now. Quick reaction comes first, for competitive players: one's own click shows at once at every ping. Improved gameplay is on for all in a match. The server is a small one on the owner's Cloudflare account, `match.stonehead.app`. |
| Mods | A mod can hook into every game function by name, before, after or instead of it, like HarmonyX or Fabric. It can also extend the interface, graphics and sound, and react to events. Our own interface uses the same connection as mods. |
| Devices | Desktop and tablets, in current browsers. |
| Saves | Fresh start. Saved games and campaign progress reset with the new core. |
| Prod | Every commit on `main` goes to prod by itself once its build and tests pass. If a newer one comes first, only that one does. By hand, the workflow "Prod" goes back to an older version, by the owner's word. |
| Git | The history begins with the big delete of 25 December 2026. All before it is in the owner's private repo `populous-new-dawn-history`, with the old commit ids. A branch on GitHub goes when its pull request is merged. |
| Speed | 144 fps at 1440p on a mid-range PC and 60 fps on an older laptop, in a full battle. One turn in under 2 ms. |
| Team | One lead and as many agents as the work can use. Reading and checking fan out widely. Emulator, build and browser runs are limited by this machine's 4 cores. The owner decides at the end of each phase. |

## Rules

1. **Original first.** This also counts for feel: how the camera moves, a click reacts or a sound starts is read from the original's code and compared with it, not approximated. A game rule needs an address in the original. Without one, it is a listed fix, a listed extra, or it goes.
2. **Clean code is proven code.** A function counts as done when it reads like normal code, compiles, and leaves the running original unchanged when swapped in.
3. **Delete, don't wrap.** No adapters, compatibility layers or old copies. Commit `77228bbf` in `populous-new-dawn-history` keeps the old project.
4. **One place per fact.** Names, constants and tables come from one source.
5. **The simulation knows nothing about drawing or the interface.** They read the game state, give orders and listen to events, all through one documented connection. It runs at the original's 12 turns per second. Everything on screen is blended between turns at the display's own refresh rate.
6. **Readable code.** Clear names instead of decompiler names. Comments say why, not what. An address is allowed where it proves a rule.
7. **A test earns its place** by catching a real break that the judge cannot see.
8. **Text on screen** is the original's own. Everything else is short and plain.

## Size budget

| Area | Before | After phase 2 | Goal |
| --- | ---: | ---: | ---: |
| TypeScript and styles | 93k | almost 0 | 25k |
| Level and data files in `app/` | 57k | 0 | 0; original files are read directly |
| Original rules in C++ | 118k raw | 0 | about 70k, clean |
| Names, decompiler and system documents | 133k | 11k | 12k |
| Tests | 314k | 0 | 5k |
| Scripts: judge, importers, build | 253k | 1k | 12k |
| References, evidence, QA | 163k | 0 | 0 |
| Docs, configuration, lock file | 80k | 1.5k | 10k |
| **Total** | **about 1.2M** | **about 14k** | **about 135k** |

The C++ estimate comes from 108k raw lines of rules. Raw output shrinks a lot when it is cleaned.

## C++, kept small

- **Allowed:** records with the original's layout, small helper methods, named types for cells, commands and object numbers, `enum class`, references, `constexpr`, `static_assert` on every record size, and one list helper.
- **Not allowed:** inheritance, virtual functions, exceptions, the standard library, operator tricks, and templates beyond the list helper. The build blocks what it can.
- One function in the original is one function here, with its address in a comment. Helpers only replace details that would otherwise repeat.
- Plain C builds next to it. A function that is not clean yet can run as decompiled C until its turn comes.

## Phases

Each phase ends with a summary, numbers and, once something runs, a preview link. The owner then decides whether to go on.

### 1. Safe point and judge trial (done)

- Prod runs the old project, commit `77228bbf`, checked in a browser.
- The emulated original starts in about a second and plays 70 to 700 turns per second, depending on the mission. The game itself needs 12.
- All 25 missions load and run 500 turns; the regular trial plays 100. 1,000 turns of Mission 1 repeat exactly, with and without player orders. A changed byte is found at the right turn, object and field.
- The original moves people's animation once per turn, and trees and effects once per frame. Extra frames change neither people nor random numbers, in runs without fights or spells.
- An Earthquake and 20 other effect types run in the judge.
- Every mission starts from a fixed random number, so each one is fully repeatable.
- The whole program decompiles with one command.

### 2. Deep delete (done)

- Ten system documents in `docs/original/` hold what years of research found out. Every statement was checked against the original program by one agent and attacked by another.
- `engine/names.json` holds names for functions, globals and records. All 1,450 functions with game rules have a name and a purpose, checked in the code. Names are still checked again when a function is cleaned.
- The old simulation, its tests, all evidence, tooling, ledgers and outdated documents are deleted.
- One GitHub workflow remains: check. Preview links return in phase 3, and prod with the workflow "Prod", both approved by the owner.

### 3. Playable in the browser

The owner put this first: a rule that works is good enough to play with, clean or not.

- **Engine:** the converted C in `engine/converted/`, compiled to WebAssembly with the game state at the original addresses. The judge can then compare browser and original byte by byte.
- **The converted C runs.** All 1,450 rule functions compile. With all of them swapped in at once, every mission plays at least 200 turns without input exactly like the original, and Mission 1 plays 1,000.
- **Tools:** `engine/build.py` compiles everything. `tests/original/swap.py` plays the original and our version side by side, with random orders if wanted, and finds the function behind a difference. `tests/original/calls.py` compares single calls and shows how much of a function ran.
- **All missions at once:** the engine covers all 25, so none of them waits for its own phase. Long games with random orders find what is still wrong.
- **The connection** (`bridge/`): typed views on the game state, orders, events, and one slot per game function that a mod can take over. A trial ran at the same speed with and without it. Engine, interface, picture and mods meet only here.
- **Data:** read the original level, model, sprite, text and sound files directly. A save is a copy of the state.
- **Picture:** Three.js reads the state after each turn and blends between turns at the screen's own rate. Land, models, people, effects, sky, globe and minimap.
- **Interface:** main menu, star map, control panel, info panels and messages, painted on canvas.
- **Controls:** camera, pointer, keys, touch.
- **Reference:** the hardware renderer, that is the Direct3D program `d3dpoptb.exe`, never the software version `poptb.exe`. It runs as on a good card of its time: smooth texture filtering for the world, unfiltered interface pictures, and the original's own high landscape detail. Colour steps from 16-bit textures and screens are a limit of old cards. We draw in full colour and allow for them when comparing.
- **Reference pictures:** the original draws its own pictures in the emulator. Every menu, panel and scene is compared with the picture the original makes of the same game state. An element is done when it matches at 640 x 480; then it is scaled and placed for larger screens.
- **Reuse:** code of the old project may come back only where it passes the comparison with the original.
- **Preview links** for the owner, separate from prod.
- **Developer menu:** all missions, spells, judge view, speed test.

First steps, each one visible in the browser:

1. Mission 1 runs: land, models and people move, the camera flies as in the original.
2. Select, move, build and cast. The control panel and messages work.
3. Main menu, star map, sound, saves, winning and losing. All 25 missions start.
4. Tablets, modern picture options, and a first example mod.

**Reports of players:** every mission is recorded while it is played, as long as that costs nothing one can notice. The menu during a mission has a row to report a bug: a description, what kind of problem it is, and whether it can be seen right now. The recording goes with it, so that the original can play the same game beside ours. If the engine crashes, the same window opens by itself.

**Done when** the owner can play the campaign from the main menu, it looks and controls like the original, and long games with random orders match in all missions.

### 4. Every rule proven

- A recorded win of every mission, started like the campaign starts it.
- Every function that no game reaches is compared by direct calls, or marked as unproven.
- **Automatic check:** `pnpm run check` compiles the engine and compares it with recorded results of the original, without needing the game.
- The tutorial.

**Done when** all 25 missions match in a run without input and in a recorded win.

### 5. Clean C++

Runs on the side from now on, whenever it does not hold up phases 3 and 4. The game stays playable and matching after every step.

- **Records first:** objects, people, buildings, tribes, orders, land. One header per topic, with checked sizes and offsets.
- **Then the functions,** system by system, one file per topic, for example `engine/people/orders.cpp`. Each function keeps its original address in a comment.
- Converted C is never changed, but for names. A function that needs another change becomes clean C++ first.
- A converted file is deleted when its clean version is proven. Every function of the engine stays, also the ones the finished game never uses: the owner may want to bring them back (`docs/original/unused.md`).

**Done when** no converted C is left, and Ghidra is no longer needed for the rules.

### 6. Finish

- Speed test on the owner's PC, then fix the slowest parts.
- Fixes for original bugs, written in the C++ behind the classic switch, each with its own entry.
- Delete leftovers, final size count.

**Done when** the speed goal is met on real hardware and the owner approves the switch.

### 7. Multiplayer

Runs on the side, like the clean C++. Single player and original gameplay stay as they are after every step.

- **The match:** every browser plays the whole game. The server only gives each order its turn. The page runs ahead and goes back when somebody else has done something that it did not foresee ([bridge](bridge/README.md), [server](server/README.md)).
- **The room:** a link to invite, names, tribes, teams, map, the ping of all, chat, and playing again. Who opens the link while the match runs can watch it.
- **Duels of Shamans** are measured with simulated players at good and bad lines. No Shaman is shown dead who then lives.
- **The way in** is Multiplayer in the main menu, or the link of a friend.

**Done when** testers have played whole matches over the real internet and no game of theirs has come apart.

## Later

Wishes of the owner for after the game matches the original. None of them belongs in classic mode.

- **Many thousands of followers.** The original has room for 1,999 objects and 800 orders, and our records sit at its addresses. This needs its own mode with larger tables, so no code may assume those limits outside the record headers. The room for 8,191 objects and the picture of it are there (`&crowd=4000` in the address). Missing are more people than 200 by birth and conversion, more orders, saves, and matches.
- **Two new computer opponents:** a varied one that is fun, and a very hard one that does not cheat.
- **An endless campaign** of generated maps.
- **Better path finding** as an option.
- **Things the original never finished,** for example its animals, portals or a second Shaman. [What there is and what each would take](docs/original/unused.md).

## The judge

Today `tests/original/trial.py` shows that the original can be stepped, repeated and compared. It becomes the judge:

- One command: `judge <mission> [recording]`. It prints the first difference as turn, object, field, expected and actual value.
- It will ignore the few filler bytes the original never sets and never reads. They hold leftovers from scratch memory, so any new code changes them. At most 16 of 858,468 bytes in the runs so far.
- One step is one turn plus one frame, in the order of the original's main loop.
- It runs in classic mode. Player orders go in through the game's own command queue.
- It starts a mission like the original's single-level menu. The campaign's own start also gives two bonus spells, so recordings of a win must start that way.
- It is the only measure of progress. A generated page will list the matching turns per mission and the functions that are clean and proven.
- Recorded results from the original are small files, so the normal check runs without the game program.

Next to it there are only a few tests: build and types, one browser run per main screen, saves, and drawing at uneven frame rates.

## The team

- **Lead:** plans, splits the work, merges and keeps this file current.
- **Agents:** one system each, in their own copy, with no shared files. Reading work runs in parallel. Emulator, browser and speed runs take turns on this machine.
- **Review:** every change gets one independent reviewer who compares it with the original and tries to break it.
- **Merge rule:** the check passes, the judge matches at least as many turns as before, and the change deletes what it replaces.

## Risks

| Risk | Answer |
| --- | --- |
| The original cannot run whole turns in the emulator | Phase 1 finds out before anything is deleted |
| Main is not playable for a long stretch | The workflow "Prod" moves prod back to an older version |
| Findings are lost in the big delete | They are checked and moved first; `populous-new-dawn-history` keeps the rest |
| A rights holder objects to the public code | The owner chose to accept this. A private repo is the fallback |
| The one server with the original game goes away | The owner keeps a private copy of the archive |
| Clean code hides a mistake no recording reaches | Unproven functions are marked, and more recordings are made |
| The C++ grows complicated | The short list of allowed features, and a reviewer who rejects the rest |
| Exact matching stalls on one system | Fix the first difference only, then rerun; ask if a phase stops moving |
| Speed cannot be measured here | Built-in speed test for real PCs |
