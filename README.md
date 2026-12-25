# Populous: New Dawn

A browser remake of Populous: The Beginning (1998) for desktop computers.

**[Play the current version](https://populous-new-dawn.webtorrent.workers.dev/)**

## Status

The project is being rebuilt. The game rules are rewritten in small C++ from the original program and compared with it turn by turn.

- **There is no playable game on this branch yet.** The browser game returns once Mission 1 works on the new rules.
- **The link above runs the previous version**, commit `77228bbf`. It is unfinished: the first missions can be played, later ones only in part, and its rules differ from the original. It stays online until the new version is better.
- **Saved games and campaign progress will start fresh** with the new version.

[PLAN.md](PLAN.md) has the decisions, the phases and what comes next.

## What is here

| Folder | Content |
| --- | --- |
| `original/` | The original program: names, records, one short document per system, and later its rules in C++ |
| `judge/` | Runs the original program in an emulator and compares every turn |
| `app/` | The browser part, for now an empty page and notes |

## Run it

The checks need Node 24 and pnpm 11:

```sh
pnpm install --frozen-lockfile
pnpm run check
```

The judge needs Python 3 and the original game. The second command downloads it from a community server into `.tools/game` and checks it:

```sh
python3 -m venv .venv && . .venv/bin/activate
pip install -r judge/requirements.txt
python judge/get_game.py
python judge/trial.py .tools/game rules
python judge/trial.py .tools/game missions
```

The complete previous version is at commit [`77228bbf`](https://github.com/JohnDeved/populous-new-dawn/tree/77228bbfe42eb9760fb5f545bf5588563354dd88).

## Credits

Populous: The Beginning was made by Bullfrog Productions and published by Electronic Arts. The game, its art, sound and text belong to their owners. This is a fan project with no connection to them.

It builds on the work of the Populous community:

- [pop3-rev](https://github.com/hrttf111/pop3-rev) by hrttf111: names and types in the original program
- [PopResourceEditor](https://github.com/Toksisitee/PopResourceEditor) and [PopSoundEditor](https://github.com/Toksisitee/PopSoundEditor) by Toksisitee: art and sound formats
- [Pop World Editor](https://github.com/Toksisitee/ALACNPopWorldEditor) by ALACN: level format

Main tools: [Ghidra](https://ghidra-sre.org/) and [Unicorn](https://www.unicorn-engine.org/).
