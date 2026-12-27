# Populous: New Dawn

A browser remake of Populous: The Beginning (1998) for desktop computers.

**[Play the current version](https://populous-new-dawn.webtorrent.workers.dev/)**

## Status

The project is being rebuilt on the rules of the original program. They are converted to C, compiled to WebAssembly and compared with the original turn by turn.

- **On this branch the game runs from the title page to the credits:** all 25 missions, menus, star map, saves, encyclopaedia and films. Touch, mods and modern graphics are still to come.
- **The link above runs the previous version**, commit `77228bbf`. It is unfinished, and its rules differ from the original. It stays online until the new version is better.
- **Saved games and campaign progress will start fresh** with the new version.

[PLAN.md](PLAN.md) has the decisions, the phases and what comes next. [app/docs/plan.md](app/docs/plan.md) says how the browser part fits together.

## What is here

| Folder | Content |
| --- | --- |
| `original/` | The original program: names, records, one short document per system, and its rules in C, later in small C++ |
| `game/` | The rules as WebAssembly, and the one connection to them |
| `app/` | The browser part: picture, interface, controls, sound, saves |
| `judge/` | Runs the original program in an emulator and compares it with ours |
| `tools/` | Packs the game's files, takes pictures of the page, measures speed |

## Run it

It needs Node 24, pnpm 11, Python 3 and clang with WebAssembly. `get_game.py` downloads the original game from a community server into `.tools/game` and checks it:

```sh
pnpm install --frozen-lockfile
python3 -m venv .venv && . .venv/bin/activate
pip install -r judge/requirements.txt
python judge/get_game.py
python original/build.py wasm
pnpm run dev
```

`pnpm run check` is the one check before a change goes in. Without the game's files it leaves out the tests that need them. `python judge/trial.py .tools/game missions` lets the original play all missions; [game/README.md](game/README.md) and [app/docs/plan.md](app/docs/plan.md) list the other comparisons.

The complete previous version is at commit [`77228bbf`](https://github.com/JohnDeved/populous-new-dawn/tree/77228bbfe42eb9760fb5f545bf5588563354dd88).

## Credits

Populous: The Beginning was made by Bullfrog Productions and published by Electronic Arts. The game, its art, sound and text belong to their owners. This is a fan project with no connection to them.

It builds on the work of the Populous community:

- [pop3-rev](https://github.com/hrttf111/pop3-rev) by hrttf111: names and types in the original program
- [PopResourceEditor](https://github.com/Toksisitee/PopResourceEditor) and [PopSoundEditor](https://github.com/Toksisitee/PopSoundEditor) by Toksisitee: art and sound formats
- [Pop World Editor](https://github.com/Toksisitee/ALACNPopWorldEditor) by ALACN: level format

Main tools: [Ghidra](https://ghidra-sre.org/) and [Unicorn](https://www.unicorn-engine.org/).
