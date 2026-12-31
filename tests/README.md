# The judge

Runs the original program in a CPU emulator and compares it with ours. [PLAN.md](../PLAN.md) says why. Every file begins with what it does and all its options.

    pnpm run judge 5        mission 5 in the usual ways: turns, input, sounds
    node --test             the tests, those of this folder too

**What it needs.** Python with `requirements.txt`, the original in `.tools/game` (`python tests/original/get_game.py`), the engine (`python engine/build.py wasm`) and the packs (`node tools/pack.ts`). Comparisons with **scenes** need `.tools/reference`: `python tests/original/picture.py .tools/game --all .tools/reference` makes them from `scenes.txt`. Those of **the page** need `pnpm run dev`, or `PAGE=http://...` in front of the command, and Chromium (`CHROMIUM=...`). One at a time: they use all cores of a small machine.

`GAME` stands for `.tools/game`, `N` for a mission.

| Folder | Has |
| --- | --- |
| `original/` | the original in the emulator, and all that compares ours with it |
| `player/` | games that play by themselves, and `recordings/` |
| `page/` | what tries the running page |
| here | tests in Node, and what the others share |

## Does the game run like the original?

| Question | Command |
| --- | --- |
| Do all recorded games and demos still run the same? | `python tests/original/all.py ours --at-once 4`, in seconds: the original has left its sums in them. `tests/original/all.py new` lets it play new ones, from `tests/player/games.ts` or the page |
| Is every turn the same? | `python tests/original/browser.py GAME --mission N --turns 300 --seed 1`, with `--start single` or `campaign` from our own start |
| And every key, click and picture of the interface's memory? | `python tests/original/input.py GAME --mission N --ticks 300 --seed 1` |
| What does one click, drag or key do? | `python tests/original/clicks.py GAME` |
| Which function is wrong? | `python tests/original/swap.py GAME --mission N --turns 300 --seed 1 --narrow` |
| Is this function right? | `python tests/original/calls.py GAME NAME --mission N`; in states that no game reaches `python tests/original/invented.py GAME boats` |
| Does a whole recorded game end the same? | `node tests/original/replay.ts` on all cores, with `--wins` on which turn it is won, in the original `python tests/original/replay.py GAME FILE` |
| Does a loaded game go on exactly? | `node tests/saves.ts`, its files and memory `python tests/original/saves.py GAME --mission N` |
| Rolling Demo, menus, star map, end of a mission? | `demo.py`, `menus.py`, `stars.py`, `sequence.py` |
| What changes while the original draws? | `python tests/original/drawn.py GAME` |
| Are the sounds the same? | `python tests/original/sound.py GAME --mission N` |
| Can the original judge at all? | `python tests/original/trial.py GAME rules`, or `missions` |

`replay.ts` plays a long game in one go the first time, and keeps its memory at some places in `work/cuts/`. From then on it plays the pieces between them at once, also after a change of the engine. Each piece has to reach the sums of the original and end with exactly the memory that the next one begins with. If one does not, the game is played in one go, and only that counts. Pieces are for quick answers: what `bridge/` keeps in JavaScript is not carried over or compared. `--whole` plays all in one go, and so does `tests/original/all.py`. Reports of players are never cut.

## Does it look like the original?

These start from the same memory, so a difference is always our drawing.

| Question | Command |
| --- | --- |
| Does the interface show the same things? | `node tests/original/lists.ts [SCENE]` |
| Does our painter paint them the same? | `node tests/original/paint.ts [SCENE]` |
| Is the world the same, pixel by pixel? | `node tests/original/look.ts [SCENE]`, starts the page itself |
| Models, people, marks, ground, round map, world view? | `models.ts`, `people.ts`, `marks.py` and `marks.ts`, `tiles.py`, `map.ts`, `globe.ts` |
| What lies under the pointer? | `python tests/original/pointed.py GAME work/pointed`, then `node tests/original/pointed.ts work/pointed` |
| Do models hold while the camera turns? | `turning.py`, `turning.ts`, `../page/turning-page.ts` |
| Does the camera move the same? | `python tests/original/camera.py GAME work/camera`, then `node tests/original/camera.ts work/camera` |
| Encyclopaedia, message boxes and tooltips of all texts? | `python tests/original/book.py GAME`, `python tests/original/texts.py GAME` |
| Rewards that fly, models of the encyclopaedia? | `node tests/page/flight.ts`, in the page |
| Films? | `films.py`, `films-clock.py`, in the page `../page/films-page.ts` |
| How does the original draw this? | `python tests/original/picture.py GAME --out x.png --do "mission 1; intro; frames 3"` |

## Does the page work?

With the real mouse, keys and fingers in Chromium: `node tests/page/FILE`.

| File | Tries |
| --- | --- |
| `round.ts`, `campaign.ts`, `end.ts` | the way through the menus and back; the whole campaign; winning and losing |
| `page.ts` | missions in the page and in Node with the same player, without a reload |
| `page-hands.ts`, `buttons.ts`, `reader.ts` | playing by hand, every button of the control panel, the encyclopaedia |
| `fingers-page.ts` | everything with fingers |
| `settings.ts`, `welcome.ts`, `windows.ts`, `mods.ts` | our settings; the questions for a new player; windows made with React; mods |
| `full-screen.ts`, `rolling.ts`, `lost.ts` | the full screen; the Rolling Demo; a lost graphics card |
| `../saves.ts --page`, `tabs.ts` | saved games; the same in several tabs |
| `line.ts`, `release.ts`, `update.ts`, `errors.ts` | a slow or broken line; a new release while pages are open, and the card for it, both also in Firefox and WebKit; errors of each part |
| `price.ts` | what each pass of a picture costs a real card: ten frozen scenes, old and new code in turn |
| `room.ts` | the room of a match and its chat, with a mouse and on phones |
| `report.ts` | reports of players: the window, the file, and the replay of it |
| `match.ts` | a match of two to four pages with the real server: the room, clicks, equal games, a long way, a cut line, a reload, a hidden page, and what the report of a player says of it |

## Does an order of the enemy disturb the player?

When an order of the enemy arrives, the match goes back and plays the last turns again. `match-clicks.test.ts` asks whether the player notices: a hand does every kind of click and key, and the most common gestures with fingers, once with an enemy who stands still, and once with one who orders all the time. Orders, screen and memory have to be the same, and the engine has to get each order.

- `match-acts.ts` is the table of what the hand does. A line is `name: [what he does, orders, what changes on the screen]`. The words come from the test, so write a new line with empty ones and it tells them. Then compare them with what the original does.
- `match-hand.ts` is the hand, and the scene with everything one can click.
- `match-waits.test.ts` does the same acts while his own orders wait two turns and more, or while the server lets them count later. He goes on at once: a quick click on somebody else and one on the ground, and after some acts also a box, a spell, a hut or a row of orders. The right people have to go, no click may be lost, and none may become a box. A building or a guard post in his hand has to stay under the pointer.
- The last part of `match-clicks.test.ts` fails when a kind of order, tool, spell, key or button of the panel has no line. What cannot have one stands in a short list with the reason. It does not ask for W, A, S, D, Q and E, nor for the gestures of fingers. And no line tries the free zoom of 2D-HD.

## The report of a player

The page makes a zip file with a recording of the game, see "Reports of players" in `app/docs/platform.md`. All of these take it as it is:

    node tests/original/replay.ts stonehead-report-...zip                         says what the player wrote, and plays the game: the same, or between which turns it differs. After a crash it must stop in the last tick
    python tests/original/replay.py .tools/game stonehead-report-...zip           the same game in the original, every tick compared: where the engine is wrong. --every 100 is faster
    http://localhost:5173/?watch=/work/stonehead-report-...zip           shows the game in the page, from a folder of the project

From a match, `replay.ts` says in this order what the player wrote, whether the match plays again to the sums that his page has sent and between which times it went another way, and what he saw: breaks of the line, the largest corrections, orders that counted late, had to wait or were lost, and clicks that gave no order though something was in his hand. All times are minutes and seconds of the match. If the file is of another version of the game it says so first, and then a difference means nothing: play it with the commit that it names. An older file has only the orders.

A game that was played with mods goes another way without them; `node tests/original/replay.ts` names them. `save.gz` in the file is the game at the end of the recording. The page opens it with `?saves` in the address, "Open a file". `node tests/page/report.ts` tries all of this, from the window in the page to the replay.

## Players and measuring

In `player/`:

| File | Does |
| --- | --- |
| `games.ts`, `wins.ts`, `speedrun.ts` | play games with hands and eyes, and write them to `recordings/` |
| `playthrough.ts` | plays all missions as one campaign, and writes them to `recordings/` |
| `../turns.ts` | how long turns take, and which functions take the time |
| `../../tools/speed.ts`, `../../tools/speed-compare.ts` | the speed test of the page without a window, and two of its reports side by side. See "The speed test" in `app/docs/picture.md` |

What is not named here is a part of the others, in `original/`: `host.py`, `display.py` and `original.py` are the emulator, `names.py` reads `names.json`, and many `.py` files have their other half in a `.ts` file of the same name.
