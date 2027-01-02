# Settings and windows of our own

What the player can set stands on one page of our own. The original's options are not shown any more, because most of them mean something else in a browser. All other menus stay as they are.

## 1. How it fits together

| File | Holds |
| --- | --- |
| `app/parts.ts` | the types `Setting`, `Settings`, `OwnKeys`, `Art` |
| `app/settings.ts` | the store: adds, keeps and carries out |
| `app/own-settings.ts` | the settings of the game, the controls and the sound, and what players had before |
| `app/picture/settings.ts` | those of the picture, the frame limit, and the looks (`PRESETS`) |
| `app/windows/settings/` | the page: it shows whatever the store has |
| `app/windows/first/` | the questions before a new player's first menu |
| `app/windows/mods/` | the list of mods on its page Mods, and the question before a new one |
| `app/windows/match/` | the room and the chat of a match, see 6 |
| `app/windows/update/` | the card for a new version, made without React, see "A new release while pages are open" in `platform.md` |
| `app/windows/parts/` | the parts that windows are made of |

**A setting is one record.** It says where it stands, what there is to choose, what a new player gets, and how it is carried out. The page needs no change for a new one. `choices` gives a choice, `range` a slider, neither of them a switch. `missing` makes it grey and says why. `shown` hides it while it is of no use.

**The store** is the entry `settings` in `localStorage`: one object with the values by name.

- What is the standard is not kept. So a new standard reaches everybody who has not chosen.
- A value that does not fit gives the standard, and stays in the store until the player chooses another. So does the value of a setting that nobody has added: a mod can come back.
- Before each write the store is read again, and only the one value is exchanged. So two tabs do no harm to each other. A tab does not take over what the other one changes.
- If the browser keeps nothing, values last until the page closes.
- What earlier versions kept (`options`, `original keys`, `performance`) is taken over once and then removed. The player's own keys have their own entry, `own keys`.

**The engine holds some of them.** The original has bits and numbers for them, in `HELD` of `own-settings.ts`. They get their values right after `apply_default_options`, where the original reads its file `config00.dat`, and again at the start of each mission, because a new level sets some back. Loading a game and Restart Level leave them alone. A scene of the judge never starts the program, so nothing is written there. After each tick we look whether the engine has changed one, for example with Shift+L, and then the setting follows.

- **Speed** is the speed at the start of a mission. A new level begins at 1 (`clear_level_state`), so in its first turns we give the order 0x15 of the original. The slider changes the running mission at once too. Shift with + and - gives the same order, but as in the original it holds for one level, so it does not change the setting. The speed test and the Rolling Demo always play at 1. In a match the row rests, and so does Gameplay: both are the same for all players.
- **New Game** asks for the tutorial until it was started once. The original keeps that in its file (`level_flags` 0x400000), and we as `tutorial seen`, which the page does not show. The start of the tutorial sets it, so we read it before we write the others.
- **Recordings** hold the settings among the bits of `level_flags`, `level_flags_2` and `session_flags_2` when the page has changed them between two ticks (`TOLD_BITS`). What the engine changes there itself is not told, so a comparison finds it. A setting with `engine: true` changes the game, so the recording names it when it is not the standard.

## 2. The page

The row Options of the menus opens it. For the engine its menu 13 is open: the game stands still, Esc and Back lead to where the player came from, and nothing had to be changed in C. `partsOf` in `app/interface/menus/rows.ts` draws nothing for the menus in `ownMenus`, and the window lies there. `showsOptions` in `bridge/situation.ts` says when. Of the keys that this menu gets, only Esc counts, because nobody sees its rows. The page is loaded as soon as a menu is open that can lead to it.

Before a game it stands below the title. During a mission it stands on the left and the world goes on being drawn beside it, so one sees at once what a setting does. On an upright phone it takes the lower part.

**Choices** open a list when you click or tap the value, or press Enter or Space. Up and Down move through the list. Enter takes the value and Esc leaves it alone. With the list shut, Left and Right still change the value by one step.

**Looks** at the top of Graphics change several settings at once. One also takes back what only the others change. If the values are those of none of them, the look is called Own.

**The original's options here:**

| Original | Here |
| --- | --- |
| Tooltips, Rotation, Flip Rotation, Stay Selected, Autocast Spell | the same, on Game and Controls |
| Sound, Music, both volumes, Sound quality | the same. Sound quality is called Wind and waves, because that is all it changes |
| Sky, Footsteps, Landscape Detail | on Graphics |
| Screen Resolution | how much of the world one sees |
| Quick Defaults | the looks |
| Direct3D Options | gone |
| The shape of the screen | 4:3 picture: black bars beside it. Without it the game has all of the window |
| The panel gets wider with the screen | Enhanced wide screen scaling, the name from version 1.5: on, the panel has square pixels, and off it is the original's. It rests where the picture is not wider than 4:3 |
| No row: quiet mode (`session_flags_2` 8), game speed, scrolling at the edge, own keys | Hints and alarms, Speed, Edge scrolling, Keys |

**Camera** on Controls is only there with 2D-HD. Free is its own zoom, Original has the views of 1998 (`controls.md`, 2.6). A look does not change it, because it belongs to the hands.

**Gameplay** on Game is the choice between Original and Improved (`improved`, bit 0x40000000 of `session_flags_2`, which the original never reads). Improved is the standard. It repairs bugs that can stop a game: `engine/README.md`, "Where the two may differ". Who goes from tree to tree gets wood from each of them. And orders happen at once, not with the turns: `app/docs/controls.md`, chapter 4.1. Recorded games keep it with the other bits. The speed test, recordings that do not name it and the judge play without it.

**A new player is asked first** (`app/windows/first/`): Classic or Modern graphics, that is the look Original or 2D-HD, and then the gameplay. New is a browser that keeps no setting yet. He is asked before whatever he came for: the title page, a mission in the address, the link of a match. Nobody is asked before a scene, a recorded game or a speed test, when he comes back into a room or a match where he has been, or while a program drives the page (`navigator.webdriver`, or `?nowelcome` in the address). `?welcome` asks again. If a file of it does not come, the game comes without it.

**Who plays in Firefox or Safari** gets a window over the main menu (`app/windows/browser/`): it recommends a Chromium browser such as Chrome, Edge or Opera. The menu waits for the button "Play anyway". Neither Esc nor Enter closes it, so that nobody misses it who hurries through the film. Then it never comes again, `localStorage` keeps that. On an iPhone or iPad it recommends a computer, because every browser there is Safari inside. `?browser` shows it everywhere.

**Who has a browser in a slow mode** gets the same window with other words, also over the menu of the multiplayer. Edge runs sites that it does not know without its compiler if "Enhance your security on the web" is on, and then the engine is many times slower. `app/windows/browser/slow.ts` finds that out in a few milliseconds: a loop of ours in WebAssembly against the same one of the browser. A slow computer makes no difference there, and neither does a browser that only has no optimizer. Without any WebAssembly the game cannot start, and says so. The records of a match say `no JIT` beside the graphics card. `?browser=slow` shows the window everywhere.

- The film shows the same seconds of a recorded game of mission 1 in both looks, one above the other, so they cannot drift apart. `node tools/looks.ts` makes it anew. **Do that after the look of 2D-HD has clearly changed.** The rewards over the Stone Heads are left out.
- There are two sizes. Windows with more than 1920 pixels in a row get 2560 x 1440 in AV1, if the device plays that smoothly. All others get 1920 x 1080 in H.264.
- Until the film comes, or if the browser does not play it, its first picture stands there.
- Letters and shadows are those of the menus before a game (`art.menu`, `light.ts`): a row is lit while the pointer is on its words, and the shadows lean away from the pointer. Only the glow at the pointer is left out. The letters are lighter than there, because they stand on dark ground. The wall of the menus lies behind them as dark stone. For the second question it rises over the world along its own relief (`wall.ts`).
- The answers count only after the second question. Whoever closes the page before is asked again.

## 3. Parts for windows

New windows are made with React. The parts look like the original and work with the mouse, the wheel, fingers and the keys. `&parts` in the address shows all of them, for example `?scene=m1&parts`.

| Part | Is |
| --- | --- |
| `Window` | a window over everything, in the middle or on the left. No key and no click reaches the game. Esc calls `onClose`, up and down go through its parts, from the one that was used or pressed last, F is the full screen |
| `Tabs` | pages, as the tabs of the control panel |
| `List` | everything in it scrolls, with the bar of the encyclopaedia: its handle can be drawn, the arrows on it scroll while they are held, and a click beside it or Page Up and Page Down go a page |
| `Heading`, `Text` | words. `<Text small>` for hints |
| `Row` | a name on the left, one part on the right, a hint below. `missing` makes it grey |
| `Dropdown` | a choice from a list in the glass frame of the window. It opens above the value if there is too little room below and scrolls like a `List`. With `children` they are the button, for a small choice of what can be done with them, and `label` is its name if they have no words |
| `Select`, `Words` | one of many, with the list of the browser; room for some lines. The keys are theirs, but for Esc and Tab |
| `Button`, `Switch`, `Choice`, `Slider` | what they say. `disabled` for all |
| `Sure` | a button that asks once more |
| `KeyField` | waits for a key after a click, or for None |
| `Field` | a line to type into |

**Sizes.** `--u` in CSS is a unit of the interface: a pixel of the original at 640 x 480. Write lengths as `calc(8 * var(--u))`. Where a unit would be smaller than 0.7 CSS pixels it is 1, as on the pages of the menus.

**Letters** are fonts. `font.ts` makes them out of the letter pictures of the game when the first window opens, with a shape for each colour of a letter (the tables COLR and CPAL). So text in a window is ordinary text: it wraps, it is sharp at every size, and `font-family: Populous` is all that a window needs. There are `Populous`, `Populous Small` and `Populous Large`, each with a golden palette, `font-palette: --gold`, and those of the tribes: `--blue`, `--red`, `--yellow`, `--green`. Nothing of the original's artwork is in the repository.

**A browser can refuse them,** by a setting (Firefox: "Allow pages to choose their own fonts"), and an add-on can put its own font everywhere. They are loaded then, and still not used. `art.ts` measures a few words to find that out. Then `letters.ts` draws the letters: each piece of text in one of our fonts gets little pictures behind it, as wide and as high as in the font, in its palette, and lines break at the same places. React keeps its own pieces of text, which are empty then. Over a field where the player types lie the letters with a cursor of their own (`letters-fields.ts`). A window needs nothing for it, but its style must not mean every element inside of a text (`button > :first-child`, not `button :first-child`). Where the fonts work nothing of this runs.

**Pictures** are variables of CSS: `--glass`, `--button`, `--button-lit`, `--button-held`, `--tab`, `--tab-open`, `--tab-lit`, `--bar`, `--knob`, `--knob-lit`, `--handle`, `--handle-lit`. The painter of the interface makes them, enlarged to the next whole size. Use them with `border-image`, as `parts.css` does. They are made anew when a mission brings other colours, a mod other files, or the window another size.

The darker glass for windows and dropdowns has its backing in the picture, so its corners stay clear. The rail of a dropdown, switch or slider uses the full picture of the bar. The small texture of the original loses its right and bottom edges.

A window that is no `Window` works as well: beside it every click is the game's, and buttons give the keys back.

## 4. A mod with a setting and a window

```js
// A setting: it stands on the page Mods, and the browser keeps it
let share = 1
api.settings.add({
  name: 'mana',
  label: 'More mana',
  range: { from: 1, to: 5, step: 1, show: value => `${value} x` },
  standard: 1,
  set: value => (share = value),
})
api.hook('add_mana', { before: call => (call.args[1] *= share) })

// A window, opened and closed with a function of the mod
const { createElement, useGame, parts } = await api.windows.react()
const { Window, Heading, Text, Button } = parts

function Counter({ onClose }) {
  // Drawn anew only when the number is another one
  const turn = useGame(game => game.state.turn)
  return createElement(
    Window,
    { title: 'My mod', onClose },
    createElement(Heading, null, 'Turns'),
    createElement(Text, null, `So far ${turn}.`),
    createElement(Button, { onClick: onClose }, 'Back')
  )
}
const close = api.windows.add('my mod', () => createElement(Counter, { onClose: () => close() }))
```

A name belongs to its mod: the store has it as `ID mana`. `page` puts the setting on another page, and `group` under another heading than the name of the mod. `settings.add` answers with a function that takes the setting away; its value stays in the store. [mods.md](mods.md) has the rest.

## 5. The window for cheats

`?cheats` in the address, also with others: `?mission=10&set=2D-HD&cheats`. Without it there is no window, no key and no setting. It stays for all missions until the page is left.

`app/windows/cheats/` stands at the right side while a mission runs, and the game goes on behind it. The title drags it, a click there folds it to a small tab and opens it again, and so does Shift with the key below Escape. The browser keeps its place. It is not there in menus, demos, recorded games, the speed test and games with others.

- **Time of day and weather** are only for the eye, and only the look 2D-HD shows them. The window writes `Picture.sky` and the settings "Weather" and "Day and night". The hour is not kept: each mission begins at its own. Neither the engine nor recordings hear of it.
- **Cheats of the original:** its buttons press the key below Escape with a digit (`controls.md`, chapter 5), so the game hears the same as from the keyboard, and a recorded game has them.

## 6. The windows of a match

`createMatchWindow` shows the room (`app/parts.ts`) and knows nothing of the server. The menu Multiplayer, number 4, belongs to it, as 13 does to the settings.

| When | Shows |
| --- | --- |
| Menu 4 is open | `RoomPage`: the way to a room, the room, and the same page with the result after a match |
| A match runs | `TalkLayer`: news, the last lines of the chat, and who has lost his line. Clicks go through it |
| The match loads | nothing, because the game has its own picture for that |

- **The chat in a match** opens with the original's key, M. The page hears the command of that key in `process_cmd`, so it opens also while the game is paused. While it is open, the players show with their ping. Enter sends, Esc closes it. Without a line the text stays in the field.
- **Muting** is only for this page. `people.ts` keeps it, and the lines, with the player: also when he changes his seat or his name, and when he comes back.
- **Esc in the room** asks before it leaves. In a field it only leads out of the field.
- On a phone one part of the room shows at a time, as pages.
- `?parts` in the address, page Match, shows every state without a server: `pretend.ts`.

## 7. Checks

| Command | Checks |
| --- | --- |
| `node --test app/settings.test.ts app/own-settings.test.ts` | the store, broken and unknown values, two tabs; what the engine hears, what it changes, what earlier versions kept |
| `node tests/page/settings.ts` | Chromium at five sizes from 390 x 844 to 3840 x 2160, with the mouse and with fingers, before a game and in one; every setting with the mouse, and again after a reload; the keys, also after a click; the scroll bar; own keys; a slow connection; the question for the tutorial |
| `node tests/page/cheat-window.ts` | the window of `?cheats`: its key, folding and dragging, that time and weather never reach the engine, and which keys its buttons press |
| `node tests/page/welcome.ts` | the questions for a new player: mouse, keys, fingers, a second visit, and without their file |
| `node tests/page/windows.ts` | windows without `Window`: what they keep and what the game gets |

Not tried: Safari and Firefox, and a real touch screen.
