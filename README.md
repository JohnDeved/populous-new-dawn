# Populous: Stonehead

Populous: The Beginning (1998) in the browser, for desktop computers, tablets and phones. It plays exactly like the original.

**[Play it](https://stonehead.app/)**

The name comes from the Stone Heads of the game.

## Status

- **The game runs from the title page to the credits:** all 25 missions, tutorial, star map, saves, encyclopaedia, films and Rolling Demo.
- **The engine is that of the original program,** converted to C and step by step to small C++, compiled to WebAssembly and compared with the original turn by turn.
- **Picture, interface and controls are new.** They look like the original at first, and offer more: sharper land, wide screens, touch.
- **Mods load,** and [app/docs/mods.md](app/docs/mods.md) says how to make one in five minutes.
- **Being built:** a new look with modern light, clouds and water.

[PLAN.md](PLAN.md) has the decisions, the phases and what comes next. [app/docs/plan.md](app/docs/plan.md) says how the browser part fits together.

## What is here

| Folder | Content |
| --- | --- |
| `engine/` | The rules of the original program in C, step by step in small C++, with its names and records |
| `docs/original/` | One short document per system of the original program |
| `docs/version-1.5.md` | What we know of version 1.5 of the community, which the players of the Matchmaker use |
| `docs/version-1.5-keys.md` | Its key file by hand, for players, with the numbers of all actions |
| `bridge/` | The engine as WebAssembly, and the one connection to it |
| `app/` | The browser part: picture, interface, controls, sound, saves, mods |
| `mods/` | Mods that come with the page, for now one example |
| `tests/` | `original/` runs the original program in an emulator and compares it with ours, `player/` plays by itself, `page/` tries the running page: [all commands](tests/README.md) |
| `tools/` | Packs the game's files, takes pictures of the page, measures speed |

## Run it

It needs Node 24, pnpm 11, Python 3 and clang with WebAssembly. `get_game.py` downloads the original game from a community server into `.tools/game` and checks it:

```sh
pnpm install --frozen-lockfile
python3 -m venv .venv && . .venv/bin/activate
pip install -r tests/original/requirements.txt
python tests/original/get_game.py
python engine/build.py wasm
pnpm run dev
```

Then open `http://localhost:5173/`. `?mission=5` begins with a mission; [plan.md](app/docs/plan.md) has the other addresses. After a change of the engine or a pull, run `python engine/build.py wasm` again.

`pnpm run check` is the one check before a change goes in. Without the game's files and the built engine it leaves out the tests that need them. `pnpm run judge 5` compares mission 5 with the original.

The complete previous version is in the private repo `populous-new-dawn-history`, at commit `77228bbf`.

## Credits

Populous: The Beginning was made by Bullfrog Productions and published by Electronic Arts. The game, its art, sound and text belong to their owners. This is a fan project with no connection to them.

It builds on the work of the Populous community:

- [pop3-rev](https://github.com/hrttf111/pop3-rev) by hrttf111: names and types in the original program
- [PopResourceEditor](https://github.com/Toksisitee/PopResourceEditor) and [PopSoundEditor](https://github.com/Toksisitee/PopSoundEditor) by Toksisitee: art and sound formats
- [Pop World Editor](https://github.com/Toksisitee/ALACNPopWorldEditor) by ALACN: level format

Main tools: [Ghidra](https://ghidra-sre.org/) and [Unicorn](https://www.unicorn-engine.org/).
