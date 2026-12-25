# Deep clean and rebuild

**Goal:** a small, fast codebase that plays exactly like Populous: The Beginning.

The simulation is rewritten from the original program. Everything that does not serve the game is deleted. This file replaces `GOAL.md`, `AGENTS.md` and both parity ledgers in phase 2.

## Decisions

| Topic | Decision |
| --- | --- |
| Size | Whole repo from about 1.2M lines to under 240k. Hand-written game code from about 92k to 45k or less. |
| Simulation | New TypeScript core with the original's data layout and whole-number maths. The old core is deleted, not migrated. |
| Judge | The original program, run in a CPU emulator and compared turn by turn. Its files are checked against known hashes. |
| Exactness | Classic mode matches the original, quirks included. Fixes for original bugs are on by default and can be switched off. |
| Rendering | Three.js with `WebGPURenderer`, which falls back to WebGL2 by itself. |
| Interface | Plain Vite with a small React UI. No server framework. |
| Extras that stay | Modern displays, extra camera controls and keys. |
| Extras that go | Help and hint texts, invented UI, accessibility attributes the original has no use for. The all-missions list moves to the developer menu. |
| Saves | Fresh start. Saved games and campaign progress reset with the new core. |
| Live site | Today's version is deployed once and stays until the new core beats it. |
| Git | History stays. Old branches are deleted. |
| Speed | 144 fps at 1440p on a mid-range PC and 60 fps on an older laptop, in a full battle. One turn in under 2 ms. |
| Team | One lead and about 8 agents. The owner decides at the end of each phase. |

## Rules

1. **Original first.** A game rule needs an address in the original. Without one, it is a listed fix, a listed extra, or it goes.
2. **Delete, don't wrap.** No adapters, compatibility layers or old copies. Commit `77228bbf` keeps everything.
3. **One place per fact.** Names, constants and tables come from one source.
4. **The simulation knows nothing about drawing.** It runs at the original's 12 turns per second. Everything on screen is blended between turns at the display's own refresh rate.
5. **Readable code.** Clear names instead of decompiler names. Comments say why, not what. An address is allowed where it proves a rule.
6. **A test earns its place** by catching a real break that the judge cannot see.
7. **Text on screen** is the original's own. Everything else is short and plain.

## Size budget

| Area | Now | Target |
| --- | ---: | ---: |
| Game code and styles | 93k | 45k |
| Level and data files in `app/` | 57k | 0; original files are loaded directly |
| Tests | 314k | 5k |
| Scripts: judge, importers, build | 253k | 12k |
| Decomp and research | 251k | 25k |
| References, evidence, QA | 163k | 0 |
| Docs, ledgers, configuration, lock files | 80k | 10k |
| **Total** | **about 1.2M** | **about 100k** |

A complete decompilation could exceed the whole budget by itself. The repo therefore keeps the names, types and the script that produces the C code. The C code is generated locally and not committed.

## Phases

Each phase ends with a summary, numbers and, once something runs, a preview link. The owner then decides whether to go on.

### 1. Safe point and judge trial

- Deploy current main and check it. Commit `77228bbf` is the safe point.
- Decompile the whole program again. Start the names file from the confirmed names we already have.
- Trial: load Mission 1 into the emulated original, run 1,000 turns without input, then with recorded orders. Export the full state after each turn.
- Stub only what touches Windows: files, timers, sound, drawing and input.

**Done when** two runs give the same state on every turn, and a deliberately changed byte is found at the right turn and field.

**If it fails:** stop and ask. The fallback is judging single functions with the same tool.

**Result (25 December 2026):** passed.

- The live site runs commit `77228bbf`, checked in a browser.
- The emulated original starts in about a second and plays 70 to 700 turns per second, depending on the mission. The game itself needs 12.
- 1,000 turns of Mission 1 repeat exactly, with and without player orders.
- A changed byte is found at the right turn, object and field.
- Animation frames between turns do not affect people or random numbers, in runs without fights or spells.
- An Earthquake and 20 other effect types run in the judge.
- All 25 missions load and run 500 turns.
- None of the 930 rule functions reached from the turn function calls Windows directly.
- Every mission starts from a fixed random number, so each one is fully repeatable.
- The whole program decompiles with one command: 5,901 functions, about 300,000 lines of C. 1,497 of the functions are game rules. We know what 881 of those do, 92 have an unchecked community name, and 524 are unknown.
- The names file is `decomp2/names.json`. It is a first version: a spot check found one wrong name, so names are checked against the program when a system is ported.
- With the same starting random number, the old remake leaves the original at turn 5 in Mission 1, and at turn 1 in Missions 2, 3, 5 and 6.

### 2. Deep delete

- First, agents read the research, the old core's comments and both ledgers. They check each finding against the original and move confirmed ones into the names file or one of about ten short system docs.
- Then delete the old simulation with its tests, level code and saves, and all evidence, tooling, ledgers and outdated docs.
- 17 GitHub workflows become 2: check and deploy.
- Close the 134 open issues with a note and open a short new list.
- List all 641 branches. Delete them after the owner's approval. Branches with work that is in no pull request are named separately.

**Done when** the repo is under 240k lines, builds, and no file is left without a reason.

### 3. New foundation

- **Data:** read the original level, model, sprite, text and sound files directly. Replace generated code.
- **State:** flat buffers laid out like the original's records, with typed access. A save is a copy of the buffers.
- **Drawing:** batched terrain, models and sprites, blended between turns. The original's drawing order and lighting.
- **Interface:** main menu, star map, HUD, panels and messages from original art and positions.
- **Developer menu:** all missions, spells, judge view, speed test.

**Done when** every mission loads and its first state matches the original, and the camera moves smoothly over it.

### 4. Mission 1, complete

In this order: random numbers and object lists, terrain, people and orders, path finding, buildings and wood, mana and spells, combat, worship, mission script, sound.

**Done when** a recorded Mission 1 win matches on every turn, it looks and controls like the original, and the owner has played it.

### 5. Computer tribes and missions 2 to 25

- Each mission brings in the systems it needs: computer tribes, Preachers, Spies, Firewarriors, boats, balloons, the remaining spells and mission scripts.
- Per mission, the judge checks a run without input and a recorded win.
- The tutorial follows once its systems exist.

**Done when** all 25 missions match in both runs.

### 6. Finish

- Speed test on the owner's PC, then fix the slowest parts.
- Fixes for original bugs, each with its own entry and covered by the classic switch.
- Replace the live site, delete leftovers, final size count.

**Done when** the speed goal is met on real hardware and the owner approves the switch.

## The judge

- One command: `judge <mission> [recording]`. It prints the first difference as turn, object, field, expected and actual value.
- It runs in classic mode. Player orders go in through the game's own command queue.
- It replaces the 431 separate check scripts and is the only measure of progress. A generated page lists the matching turns per mission and the functions ported.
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
| Exact matching stalls on one system | Fix the first difference only, then rerun; ask if a phase stops moving |
| Speed cannot be measured here | Built-in speed test for real PCs |
| History stays at 2.8 GB | Clone with `--filter=blob:none` |
