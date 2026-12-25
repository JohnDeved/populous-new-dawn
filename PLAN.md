# Deep clean and rebuild

**Goal:** a small, fast codebase that plays exactly like Populous: The Beginning.

The game rules become clean C++, taken from the original program and proven against it. Everything that does not serve the game is deleted.

## Decisions

| Topic | Decision |
| --- | --- |
| Size | Whole repo from about 1.2M lines to at most 240k, including the C++. The estimate below is 155k. Hand-written TypeScript from about 92k to 25k or less. The C++ has no size limit: it is as long as the original needs. |
| Simulation | Small, modern C++ in `original/`, compiled to WebAssembly. Drawing, interface and tools stay TypeScript. The old core is deleted, not migrated. |
| Judge | The original program, run in a CPU emulator and compared turn by turn. Its files are checked against known hashes. |
| Original code | In this public repo. Rules first, then everything the player feels: camera, mouse and keyboard, selection, animation rhythm, sound triggers, menus, HUD and the drawing that decides how things look. Library code and Windows glue stay out. |
| Exactness | Classic mode matches the original, quirks included. Fixes for original bugs are on by default and can be switched off. |
| Rendering | Three.js with `WebGPURenderer`, which falls back to WebGL2 by itself. |
| Interface | Plain Vite with a small React UI. No server framework. |
| Extras that stay | Modern displays, extra camera controls and keys. |
| Extras that go | Help and hint texts, invented UI, accessibility attributes the original has no use for. The all-missions list moves to the developer menu. |
| Saves | Fresh start. Saved games and campaign progress reset with the new core. |
| Live site | Today's version is deployed once and stays until the new core beats it. |
| Git | History stays. Old branches are deleted. |
| Speed | 144 fps at 1440p on a mid-range PC and 60 fps on an older laptop, in a full battle. One turn in under 2 ms. |
| Team | One lead and as many agents as the work can use. Reading and checking fan out widely. Emulator, build and browser runs are limited by this machine's 4 cores. The owner decides at the end of each phase. |

## Rules

1. **Original first.** This also counts for feel: how the camera moves, a click reacts or a sound starts is taken from the original, not approximated. A game rule needs an address in the original. Without one, it is a listed fix, a listed extra, or it goes.
2. **Clean code is proven code.** A function counts as done when it reads like normal code, compiles, and leaves the running original unchanged when swapped in.
3. **Delete, don't wrap.** No adapters, compatibility layers or old copies. Commit `77228bbf` keeps the old project.
4. **One place per fact.** Names, constants and tables come from one source.
5. **The simulation knows nothing about drawing.** It runs at the original's 12 turns per second. Everything on screen is blended between turns at the display's own refresh rate.
6. **Readable code.** Clear names instead of decompiler names. Comments say why, not what. An address is allowed where it proves a rule.
7. **A test earns its place** by catching a real break that the judge cannot see.
8. **Text on screen** is the original's own. Everything else is short and plain.

## Size budget

| Area | Before | After phase 2 | Goal |
| --- | ---: | ---: | ---: |
| TypeScript and styles | 93k | almost 0 | 25k |
| Level and data files in `app/` | 57k | 0 | 0; original files are read directly |
| Original code in C++: rules, menus, drawing | 118k raw | 0 | about 90k, clean |
| Names, decompiler and system documents | 133k | 11k | 12k |
| Tests | 314k | 0 | 5k |
| Scripts: judge, importers, build | 253k | 1k | 12k |
| References, evidence, QA | 163k | 0 | 0 |
| Docs, configuration, lock file | 80k | 1.5k | 10k |
| **Total** | **about 1.2M** | **about 14k** | **about 155k** |

The C++ estimate comes from 108k raw lines of rules, 45k of menus and HUD, and part of 75k of drawing code. Raw output shrinks a lot when it is cleaned.

## C++, kept small

- **Allowed:** records with the original's layout, small helper methods, named types for cells, commands and object numbers, `enum class`, references, `constexpr`, `static_assert` on every record size, and one list helper.
- **Not allowed:** inheritance, virtual functions, exceptions, the standard library, operator tricks, and templates beyond the list helper. The build blocks what it can.
- One function in the original is one function here, with its address in a comment. Helpers only replace details that would otherwise repeat.
- Plain C builds next to it. A function that is not clean yet can run as decompiled C until its turn comes.

## Phases

Each phase ends with a summary, numbers and, once something runs, a preview link. The owner then decides whether to go on.

### 1. Safe point and judge trial (done)

- The live site runs commit `77228bbf`, checked in a browser.
- The emulated original starts in about a second and plays 70 to 700 turns per second, depending on the mission. The game itself needs 12.
- All 25 missions load and run 500 turns; the regular trial plays 100. 1,000 turns of Mission 1 repeat exactly, with and without player orders. A changed byte is found at the right turn, object and field.
- The original moves people's animation once per turn, and trees and effects once per frame. Extra frames change neither people nor random numbers, in runs without fights or spells.
- An Earthquake and 20 other effect types run in the judge.
- Every mission starts from a fixed random number, so each one is fully repeatable.
- The whole program decompiles with one command.

### 2. Deep delete (done)

- Ten system documents in `original/docs/` hold what years of research found out. Every statement was checked against the original program by one agent and attacked by another.
- `original/names.json` holds names for functions, globals and records. All 1,450 functions with game rules have a name and a purpose, checked in the code. Names are still checked again when a function is cleaned.
- The old simulation, its tests, all evidence, tooling, ledgers and outdated documents are deleted.
- One GitHub workflow remains: check. Nothing publishes to the live site by itself any more. Preview links return in phase 4, and production in phase 6, each with a workflow the owner approves.

### 3. Clean C++ for Mission 1

- **Automatic check:** `pnpm run check` also compiles the C++ and compares it with recorded results of the original, without needing the game.
- **The converted C runs.** All 1,450 rule functions compile. With all of them swapped in at once, every mission plays at least 200 turns without input exactly like the original, and Mission 1 plays 1,000. So the whole game can run early on converted C and be cleaned file by file while it stays playable.
- **Converted C** lives in `original/raw/`, one function per file. A file is deleted when its clean version is proven. Every function of the rules stays, also the ones the finished game never uses: the owner may want to bring them back (`original/docs/unused.md`).
- **Tools:** `original/build.py` compiles everything. `judge/swap.py` plays the original and our version side by side, with random orders if wanted, and finds the function behind a difference. `judge/calls.py` compares single calls and shows how much of a function ran.
- **First goal:** long games with random orders match in all missions, and every function that no game reaches is compared by direct calls.
- **Records first:** objects, people, buildings, tribes, orders, land. One header per topic, with checked sizes and offsets.
- **Then the functions,** system by system. 1,000 turns of Mission 1 without input use 325 of the 1,450 rule functions. Player orders, building, spells and a full win add more, so recordings for those come first.
- One file per topic, for example `original/people/orders.cpp`. Each function keeps its original address in a comment.
- Functions that no recording reaches are marked as unproven.

**Done when** every rule function that a recorded Mission 1 win uses is clean and proven, and all of them together leave the original unchanged.

### 4. Mission 1 in the browser

- **Rules:** the same C++, compiled to WebAssembly with the game state at the original addresses. The judge can then compare browser and original byte by byte.
- **Data:** read the original level, model, sprite, text and sound files directly. A save is a copy of the state.
- **Drawing:** Three.js reads the state after each turn and blends between turns. The original's drawing order and lighting.
- **Feel:** camera, input, selection, animation rhythm and sound triggers, from the original code. Where the original moves in steps, the steps stay and the picture blends between them.
- **Interface:** main menu, star map, HUD, panels and messages, from the original code, art and positions. That code is cleaned here.
- **Preview links** for the owner, separate from the live site.
- **Developer menu:** all missions, spells, judge view, speed test.

**Done when** the recorded win matches on every turn, it looks and controls like the original, and the owner has played it.

### 5. Missions 2 to 25

- Each mission brings in the rule functions it needs. Without input, all 25 missions reach 664 (1,000 turns of Mission 1, 500 of the others). Most later missions add fewer than 20.
- Per mission, the judge checks a run without input and a recorded win.
- The tutorial follows once its systems exist.

**Done when** all 25 missions match in both runs, and Ghidra is no longer needed for rules, menus or drawing.

### 6. Finish

- Speed test on the owner's PC, then fix the slowest parts.
- Fixes for original bugs, written in the C++ behind the classic switch, each with its own entry.
- Replace the live site, delete leftovers, final size count.

**Done when** the speed goal is met on real hardware and the owner approves the switch.

## Later

Wishes of the owner for after the game matches the original. None of them belongs in classic mode.

- **Many thousands of followers.** The original has room for 1,999 objects and 800 orders, and our records sit at its addresses. This needs its own mode with larger tables, so no code may assume those limits outside the record headers.
- **Two new computer opponents:** a varied one that is fun, and a very hard one that does not cheat.
- **An endless campaign** of generated maps.
- **Better path finding** as an option.
- **Things the original never finished,** for example its animals, portals or a second Shaman. [What there is and what each would take](original/docs/unused.md).

## The judge

Today `judge/trial.py` shows that the original can be stepped, repeated and compared. Phase 3 turns it into the judge:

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
| Main is not playable for a long stretch | The live site keeps today's version; commit `77228bbf` restores it |
| Findings are lost in the big delete | They are checked and moved first; history keeps the rest |
| A rights holder objects to the public code | The owner chose to accept this. A private repo is the fallback |
| The one server with the original game goes away | The owner keeps a private copy of the archive |
| Clean code hides a mistake no recording reaches | Unproven functions are marked, and more recordings are made |
| The C++ grows complicated | The short list of allowed features, and a reviewer who rejects the rest |
| Exact matching stalls on one system | Fix the first difference only, then rerun; ask if a phase stops moving |
| Speed cannot be measured here | Built-in speed test for real PCs |
| History stays at 2.8 GB | Clone with `--filter=blob:none` |
