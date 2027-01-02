# Interface: every screen and element

For the people who build it. Read `PLAN.md` first. What a click means as an order, keys, pointer picking and touch are in `controls.md`; land, globe, minimap texture and models in `picture.md`; sounds, saves, campaign and mods in `platform.md`. This page says what the interface looks like, where it stands, how it moves and what it reads.

Marks: **[E]** drawn by the original in the emulator, numbers taken from its own draw calls. **[T]** read from the program's tables. **[C]** only read in the decompiled code. **[P]** ours, not the original.

All places are pixels at 640 x 480, `x, y, width x height`, from the top left. "Right" and "bottom" in a rectangle are the first pixel outside. "Text n" is entry n of `language/lang00.dat`. "HFX n" is picture n of `data/hfx0-0.dat`. "f3" is `data/f00t3-0.dat`.

## How to write an element

**All that the original shows is painted, and there is one canvas on the page:** the world's. The interface is drawn into the same picture, over the world. React is only for new windows that the original does not have ("New windows" below). It neither holds nor places anything of this page.

An element is a **layout**: a function that reads the game's memory and returns a list of items, from back to front. Nothing else. It keeps no state, knows nothing of the browser, and gives the same list for the same memory. After every tick the list is made again, and only what has changed in it is painted again.

```ts
// app/interface/messages/messages.ts
import type { Places } from '../../../bridge/places.ts'
import type { Layout } from '../../parts.ts'
import { lineHeight, PLAIN, widthOf } from '../fonts.ts'
import { text } from '../items.ts'

/** Bits of `input_lock_owners`: a script or the end of a mission leads the camera. */
const LED = 0xce
const FLYBY_MODE = 271

/** "Flyby mode" in the lower right corner. */
const flyby: Layout = (game, screen) => {
  if (!(game.globals.input_lock_owners & LED)) return []
  const words = game.text(FLYBY_MODE)
  const x = Math.floor(screen.width) - widthOf(PLAIN, words)
  return [text(PLAIN, words, x, Math.floor(screen.height) - lineHeight(PLAIN))]
}

export function messages(layouts: Places<Layout>): void {
  layouts.add('status', flyby, { instead: ['draw_status_text'] })
}
```

(The real element also has the notes "Paused" and "Quick Save", so it is longer.)

`instead` names the functions of the original (or addresses such as `4a1be0`) as they stand behind `by` in the lists of `.tools/reference`. `panel/` is the long example.

| You need | Use | File |
| --- | --- | --- |
| a picture of HFX or another file | `sprite(705, x, y)`, `sprite(14, x, y, { file: 'point0-0' })`, `centred(105, box)` | `items.ts` |
| text, its width, its lines | `text(font, words, x, y)`, `centredText`, `widthOf`, `lineHeight`, `wrap(font, words, limit, room)` | `items.ts`, `fonts.ts` |
| a frame of nine pictures | `frame(frameRow(game, BUTTON), box)`. Row + 1 is held, + 2 under the pointer | `items.ts`, `looks.ts` |
| the parchment glass | `glass(x, y, columns, rows)`. The encyclopaedia adds it twice | `items.ts` |
| a rectangle, its outline, a line | `area(colour, box)`, `outline(colour, box)`, `line(game, from, to, colour)` | `items.ts`, `lines.ts` |
| a colour | `colour(game, 'dark')`, `colour(game, 0x98)`, `tribeColour(game, tribe, PEOPLE)`, `cream(game)` | `looks.ts` |
| opacity | `{ opacity: GLASS }` at each item | `items.ts` |
| something that flies, turns or is a model | `{ flies: 1 }` at the item, a number for each thing, below 0 in its first tick. The graphics card draws it between its places of the last two ticks, over the whole window. Only pictures of HFX and models can fly. Only then a sprite may have `turn`, an angle, 2048 for all around: the part of the picture that is not empty (`coveredPart`) fills the box and turns to the left around its middle | `items.ts`, `flight.ts` |
| a model without perspective | `kind: 'model'`, always with `flies`. `modelOf` makes it. With `spin` it turns evenly between two turns | `panel/model.ts` |
| to cut at a border | `clip: [left, top, right, bottom]` at each item. As in the original a picture there is squeezed, not cut | |
| the size of a picture | `pictureOf(HFX, 705).width` | `pictures.ts` |
| something that is the same in most ticks, such as broken lines or the frame of a button | `kept(make)`: gives the last result again while it is given the same. `keptFor(make)` does so for each thing, for example each box. A list with the very same items costs nothing more. So never change an item that comes from there: copy it | `kept.ts` |
| the live buttons of a panel | `eachButton`, `boxOf`, `buttonAt` | `panel/buttons.ts` |
| the gold and blue bar of a charge | `charge(game, box, cost, mana)` | `panel/charge.ts` |

**Engine**

- Places are whole units, counted from the corner of the screen. `screen.width` is often not whole: round it down first. Centre in the real view: `screen.panel` to `screen.width`.
- Read state, tables and texts from the memory: `game.globals`, `game.state`, `game.player`, `game.list`, `game.view`, `game.text`. A table without a name is a constant address with a comment.
- What the C decides comes from C: `game.engine.call('spell_order', slot)`. A layout must not change the memory.
- **Order over each other:** `ORDER` in `layouts.ts`. `messageBox.buttons` belongs to `messageBox`; within a group the order of `layouts.add` counts.
- **What moves smoothly** between two ticks gets a name for each part that moves alone: `{ glide: 'tab 3' }` at all its items. It then has its own sheet, which glides from the place in the last tick to the one in this. Its picture still changes with the ticks. For many small things, and for all that turns, use `flies` instead. The order of the list still counts: items behind the part in the list lie over it.
- **What stands on the world or at the pointer** says so. The places of the item count from there, and it stays there in every picture. As in the original a place on the ground is cut to whole units, counted from the middle of a pixel (`CUT` in `element.ts`):
  - `at: above(object, distance)` goes with an object, also between two turns, on the same way as its picture. Each distance has a sheet of its own.
  - `at: { name, x, y, height }` is another point of the map. The name must stay the same while the point moves, or the sheet is painted anew each time. Two points need two names: a sheet stands where its first item says.
  - `keep: box` holds that box on the screen, and the items go with it, such as a tooltip at the edge.
  - `tests/original/lists.ts` adds the pointer and the points of the map.
  - `at: 'pointer'`, also for the picture of the middle button: it goes with the mouse while the button is down.
- **Which screen an element belongs to** follows from its group, see `SCREEN_OF` in `layouts.ts`: `menu` to the menus before a game, `starMap`, `credits`, all others to a mission. Only the elements of the screen that is on are asked. The group `loading` shows while files are on their way. `app/flow.ts` says how the screens follow each other, and what else belongs to one.
- **Menus before a game** are one element that begins with the wall: `sprite(0, 0, 0, { file: 'febackg0' })`. `${WALL} left` and so on continue it, strip by strip. Then everything is painted with 256 colours as in chapter 8.1, on the whole screen. Shadows and glow have `blend: 'shade'`, boxes and slider bars `blend: 'mix'`.
- **Rows of a menu:** `partsOf(game, number, fontOf)` in `menus/rows.ts` gives the place and the text of everything in a menu, and `under` what the pointer is on. The menus before a game, on the star map and over a game all use it, each with its own fonts and colours. Counted from `cornerOf(screen)` in `app/screen.ts`, where the original's screen begins if it stands in the middle of ours.
- Sprites with `blend: 'table'` (sparkles) carry their own opacity; `colour` or `palette` tints them. With `flies` it must be `palette`.
- Clicks: `Interface.at` names the element at a place. The panel answers with its click places; others add theirs in `interface.ts`.

**Checks**

- `node tests/original/lists.ts box panel` compares the lists of all elements with the original's, in the same memory. `REFERENCE=folder` takes scenes from another folder, for example your own from `tests/original/picture.py`.
- `python tests/original/sequence.py .tools/game press` plays a short scene in the original and in our engine, with the same clicks in the same ticks, and compares the panel and the flying rewards after each tick. `SEQUENCES` in it says what there is.
- The same script with `victory`, `defeat` and the like plays the end of a mission: the line, the numbers and the way to the next screen. `node tests/page/end.ts` does it in the running page.
- `node tests/original/paint.ts` paints the original's lists with our painter and compares the pixels, glass over `NAME.world.png`. Use it when you change a tool, not for a layout.
- `python tests/original/book.py .tools/game` lets the original draw every page of the encyclopaedia from top to end, in a mission where little is known and in one where much is, and compares lists, links and scrolling.
- `node tests/page/reader.ts 1280 720` opens every topic in the running page with the real mouse, and asks for help about a button, a person and a building. Run it for a tall window such as `700 900` too.
- `node tests/original/look.ts panel-horizon` compares info panels in the running page with the original's picture: their place, and where land cuts them.
- `node tests/page/flight.ts` compares what the graphics card draws over the interface with the original's picture. It needs the running page.
- `node tests/page/windows.ts` tries new windows in the running page.
- `node tests/page/buttons.ts` presses every button of the control panel in the running page with the real mouse, and compares the memory with the same press given straight to the engine.
- `python tests/original/menus.py .tools/game --seed 1` plays the menus before a game with random keys, clicks and drags, in the original and in ours, both from the start of the program, and compares after each tick.
- `python tests/original/stars.py .tools/game` does the same on the star map.
- `node tests/page/settings.ts` changes every setting in the running page, and looks for it after a reload.
- `node tests/page/round.ts` goes from the title page to the first mission and back in the running page, several times, and looks for errors and growing memory.
- `python tests/original/texts.py .tools/game` lets the original draw every text of the game as a message box and as a tooltip, and compares.
- `node tools/page.ts '?scene=box' work/box.png 1500 1920 1080` shows it in the browser. Look at 1.5, 2.25 and 3 times the size too.

**How it gets on the screen.** Items next to each other that stand still, or glide or hang together, share a **sheet** (`element.ts`). `paint.ts` paints it, one pixel per unit, without a browser. The graphics card keeps all sheets on one texture (`app/picture/sheets.ts`). When a list changes, only the part that looks different is painted and sent again. In every picture each sheet is one rectangle, and all of them are one draw in the same picture as the world. So a moving part costs four numbers, and world and interface can never show different moments.

An error in one layout stops no other one: what cannot be drawn is left out and told in the console. What lies further beside the window than its own size is not painted, and the texture never grows beyond what every card can hold.

The shader doubles the pixels of a sheet hard to the next whole scale above ours (3 at 2.25) and then blends them to the real size, so all strokes stay even. Every sheet begins and ends at a whole pixel of the display. Neighbours therefore meet without a gap. A straight line in the shader cuts a panel where land covers it.

**Why with the world, and not on canvases of its own.** Many small canvases and one large one were built and measured against it. With the world it takes about half the processor time, no part moves by a pixel at any pixel ratio, and on a quiet screen a fifth of the pixels of one large canvas is blended again in each picture, which counts on phones.

**Large pictures are coarse.** The original halves a picture of HFX whose covered part is wider or higher than 64 and stretches it again, for example the sparkles 1288 to 1293. `pictures.ts` does the same, so layouts need not care.

**What flies** changes in every picture, so the painter has no part in it. `flight.ts` gives it to the graphics card, which draws it with the shaders of the world, between the sheets.

**To see the world alone,** put `&world` into the address.

## New windows

A window that the original does not have is a React component in `app/windows/`. It lies over the canvas. Keys and clicks inside of it never reach the game, everything beside it does, and for the game the pointer is outside of the page while it is over a window. A text field keeps the keys until a click somewhere else, in the window or beside it. A list keeps them until another entry is chosen. After a click on a button, box or slider they are the game's again. An error takes only this window away:

```tsx
// app/windows/followers.tsx
import { useState } from 'react'
import { useGame } from './place.tsx'

const LOOK = { position: 'absolute', right: 16, top: 16, padding: 12, background: '#000a' } as const

/** How many follow the player. */
export function Followers() {
  const [open, setOpen] = useState(true)
  const all = useGame(game => game.player.people_count)
  const selected = useGame(game => game.player.selected_count)
  return (
    <div style={LOOK}>
      <button onClick={() => setOpen(!open)}>{all} followers</button>
      {open && <p>{selected} of them are selected</p>}
    </div>
  )
}

// Where it is wanted, for example in main.tsx
import { Followers } from './windows/followers.tsx'

const remove = windows.add('followers', Followers)
```

- `useGame` reads after every tick, and the component is drawn anew only when what it reads is another number, text, or list or record of them. A window only reads. To change something it calls the game: `game.action(...)`, `game.order(...)`.
- A mod gets the same through `Api.windows` (`parts.ts`). Code without a build takes React from there: `const { createElement, useGame } = await windows.react()`.
- `windows` is also in the page's console. `node tests/page/windows.ts` tries all of this in the running page.

## 1. The points that decide the look

1. **There are two families of screens.** The menus before a game are a painted 640 x 480 picture with dark text and shadows (chapter 8). The menu **during** a game is not: it is light text over the running picture, no background, no shadows, no logo, no HUD (chapter 9). [E]
2. **The message box is glass.** Its parchment is drawn at one third opacity (85/255). The land stays clearly visible. Text and buttons are opaque. [E]
3. **Text has its own colours.** Letters are little pictures with a light-to-gold gradient and a black shadow already inside. The original sets a text colour too, but nearly always ignores it (chapter 3.4). Never tint letters, never use a system font. [E]
4. **Frames are tiled, never stretched** (3.2). The size of a box follows from whole 16 x 16 tiles. [E]
5. **Light under the pointer blinks** on box and encyclopaedia buttons (every 4 frames), but is steady on the control panel. [E]
6. **The original does not enlarge text, message boxes, tooltips, info panels or frame corners** on larger screens. Only panel proportions and icons grow. At 1920 x 1080 its text is tiny. So "true at 640 x 480, then one common scale for everything" is a decision of ours, not a copy (chapter 14). [E]
7. **The box, the tooltip and the statistics are pure arithmetic.** A short test program written only from this page gives the same places and line breaks as the original in ten of ten cases (`app/interface/tools.test.ts`).

## 2. Drawing order and time

Front is last. In the game (`draw_1` 00522570) [C]:

land with info panels and pointer brackets (or globe) - reward flight - message tabs - control panel - tooltip - reward flight again - "Level won" line - demo line - order, spell or building cursor (hidden in the world view, while the menu or the encyclopaedia is open) - encyclopaedia - middle mouse picture - statistics - status line - question line - message box - countdown - in-game menu - arrow pointer (a system surface above all).

So the message box covers tooltip, panel tabs and statistics; info panels lie **under** the control panel and tabs.

| Clock | Use |
| --- | --- |
| frame counter `F` 00897981, +1 per picture, also in pause | pulses, tribe icons, hovered box buttons, portrait, meter |
| blink bytes 00897986 + (k - 1) = `(order_turn / k) & 1`, k = 1 to 7 | k 2 (00897987) people and buildings; k 4 (00897989) question, "Press Space Bar", panel bars; k 6 (0089798b) result line. They stand still when turns stop |
| milliseconds | menu glow 100, menu caret 250, startup page 5000, star map tooltip 500, credits 16 |

One of these pictures is a **tick** here (`plan.md` 5), 25 ms as a rule. Movement that the original steps per picture (box growing, falling tabs, life of info panels) is C, and drawn between two ticks. So a 144 Hz screen looks like the original at 40.

## 3. Building blocks

### 3.1 Opacity

The program knows these modes (draw flags 005da074) [E, C]:

| Mode | Opacity | Used for |
| --- | --- | --- |
| none | 1 | most |
| 8 | **85/255** | box parchment, disabled frames, question marks, empty places |
| 0x10 | **170/255** for pictures, 171/255 for rectangles | wells of info panels, their stem, health bar frame, message tab stripe, slider bar in the in-game menu |
| 8 with a colour row | row colour, opacity `(index & 15) * 16 / 255` | pulses, brackets, sparkles |

Blending is the plain `new * a + old * (1 - a)` on raw screen values, no gamma. Each picture blends on its own: a disabled frame and the icon on it are two layers, not one group. CSS `opacity` on a common parent is therefore wrong.

### 3.2 Nine-piece frame

`draw_window_frame` 004a1f50. A table holds nine HFX numbers in the order top left, top, top right, left, middle, right, bottom left, bottom, bottom right. From a base b the pictures are

```
TL b    T b+4   TR b+1
L  b+6  M b+8   R  b+7
BL b+2  B b+5   BR b+3
```

Drawing order: middle, top, bottom, left, right, then the four corners over them.

- Middle: from (left piece width, top piece height) to the same distance on the other side, repeated from its own top left corner, last tile cut. 0 = no middle.
- Top and bottom run between the corners. **Number of repeats = length / height of the top piece.** Left and right: repeats = length / width of the left piece. For square pieces that is a normal repeat. Where a piece is not square the picture is squeezed: the 8 x 5 top of the panel sections repeats every 5 pixels, the 4 x 8 sides every 4, the 10 x 8 tab edges every 8.
- Smaller than one corner: nothing is drawn.
- Pieces are never scaled, also not on larger screens. [E]
- A picture repeats only by powers of two. The 10 wide edge of the tabs is cut to 8 and squeezed to 4. A mirrored picture lies one pixel further right and loses its last column that is not empty. Both can be seen, and `paint.ts` does it too. [E]

| Frame | Base (normal) | Held or on | Pointer over | Piece |
| --- | --- | --- | --- | --- |
| Small button: follower fields, help, message tab | 1005 | 1014 | 996 | 4 |
| Panel button: spells, box buttons, encyclopaedia | 821 | 839 | 830 | 8 |
| Spell that is only a gift | 510 | 528 | 519 | 8 |
| Building button | 794 | 812 | 803 | 8 |
| Portrait | 713 | 713 | 722 | 8 |
| Tab | 740 | 758 (open) | 749 | 10 x 8 |
| "Only nearby" (globe) | 767 | 785 (on) | 776 | 8 |
| Sunken meter, no middle | 1014 | | | 4 |
| Tooltip, no middle | 591 | | | 4 |
| Map: TL 690, T 694, TR 691, L 696, no middle, R 697, BL 692, B 695, BR 693 | | | | 50 |
| Panel section: 701, 703, 702, 704, 706, 705, 559, 562, 560 | | | | 8 |
| Lower panel: 707, 709, 708, 710, none, 711, 559, 562, 560 | | | | 8 |
| Tribe icons, normal / lit: tribe 0 879 / 888, tribe 1 906 / 915, tribe 2 933 / 942, tribe 3 960 / 969 | | | | 4 |

The table 005cd270 holds the last row as 12 bytes per tribe; read it from the running game, a mod may change it. Order of the test (004a1dd0): held by the left or right button, else pointer over, else normal. A tool in use does **not** change the frame. Tabs and the nearby button: open or on wins over everything, then held or over. Disabled: same frame at 85/255.

### 3.3 Glass box

`draw_hfx_sprites` 00523d40, given x, y, columns, rows. Tiles are 16 x 16. Everything at 85/255.

- Corners: top left HFX 1450, top right 1451, bottom left 1452, bottom right 1453.
- Column c (1 to columns - 2): top HFX 1454 if c is odd, 1455 if even; bottom 1456 / 1457.
- Left edge 1458 or 1459, right edge 1460 or 1461. The original forgets to count here: **one** of the two is used for all rows, the first if (columns - 1) is odd, else the second.
- Inside: one quad of HFX 1462, repeated.

The encyclopaedia calls it **twice** per pane, so its panes are denser: together 1 - (1 - 1/3)² = 5/9. [E]

### 3.4 Fonts

Files `f00t0-0.dat` to `f00t11-0.dat`. Same container as the pictures (chapter 15). Glyph number = character code - 32. Next letter = x + picture width; there is no kerning and no extra gap. Line height = height of `A`. Letters above 0xFF do not exist in the files; the game never uses them in English.

| Bank | A | Space | Colours | Used for |
| --- | --- | --- | --- | --- |
| f1 | 16 x 27 | 10 | gold | number of selected people at the pointer |
| f2 | 4 x 7 | 4 | one | small debug text |
| **f3** | 10 x 19 | 8 | white to gold, dark shadow | message box, status line, statistics, countdown, encyclopaedia titles, tooltips above 600 lines, lists in the in-game menu |
| **f4** | 6 x 10 | 6 | cream, shadow | numbers on the panel, tooltips up to 600 lines, encyclopaedia text, letters on tabs |
| f5 | 6 x 10 | 6 | brown | numbers while "only nearby" is on |
| f6, f7 | 4 x 10 | 6 | as f4, f5 | numbers from 100 on |
| f8 | 9 x 15 | 4 | two | group numbers |
| f9 | 16 x 28 | 13 | gold | in-game menu, credits headings |
| f10 | 6 x 10 | 6 | green | encyclopaedia links |
| f11 | 6 x 10 | 6 | red-gold | link under the pointer |

The digit 1 is narrow in f3 (4) and f4 (2). The mouse buttons in texts are two characters each: `{}` left, `|}` right. They are ordinary glyphs of f3, f4 and f5.

Screens smaller than 640 x 480 in area use smaller banks. We do not need that: at our one scale the area is always "large".

**Two ways to draw a letter** (`set_font_render_default` 00516d30): style 00591688 draws the letter's own colours, style 00591698 draws its shape in one colour. Everything seen in the game screen uses own colours, also where the program sets red for "Paused". Only the loading text uses one colour.

Text changes that need care: `"%02d"` below 100, `"%03d"` from 100, "Paused" and status lines have no brackets, `"%s : <%s>"` for options.

### 3.5 Line breaking

`wrap_credits_text` 0045ec10 is used by message box, tooltip and credits. Exactly this, test included:

```
line = '', w = 0, brk = -1
while w < limit and more text and line shorter than buffer - 1:
    c = next character
    if c is one of  space - , . : ;   then brk = line length + 1, resume = after c
    append c;  w += width(c)
if more text:
    if brk >= 0:  if line[brk-1] is a space, brk -= 1;  cut line at brk;  continue at resume
    skip spaces
```

- The test comes **before** the letter. A line may be wider than the limit by almost one letter, and the last piece of a text may stick out. Keep it.
- A break also happens after a comma, full stop, colon, semicolon or hyphen **without** a space behind it. (`FUN_004932e0` decides for Asian fonts only; in English it is always true for normal text. [C])
- A break character that fills the line exactly counts.
- Buffer: 128 characters in the tooltip, 512 in the message box.

### 3.6 Colours

HFX pictures use the palette of the running landscape, `data/pal0-X.dat`. Entries 130, 140 to 147, 158 to 255 are the same in all 36 palettes, 157 nearly. **The others change with the landscape**, and about a third of the 164 colours in interface pictures are among them. So the panel is slightly different per mission. Build the atlas per landscape, or draw through a palette texture.

Fixed colours are searched once per palette: the entry with the smallest distance (`find_basic_colors` 0042adc0), result bytes from 0089c6f4:

| Byte | Wanted | In palette 0 | Name here |
| --- | --- | --- | --- |
| f4 | 255,255,255 | 130 `ffffff` | white |
| f5 | 12,12,12 | 172 `0b0f0b` | dark |
| f6 | 255,0,0 | 139 `ff2500` | red |
| f7 | 0,255,0 | 228 `2fab63` | green |
| f8 | 0,0,255 | | blue |
| f9 | 255,255,0 | 239 `fbd75f` | yellow |
| fa, fb | 255,0,255 and 0,255,255 | | |
| fc, fd, fe, ff | 0,0,194; 170 grey; 117 grey; 85,40,72 | | |
| 700, 701 | 125,4,4 | 243 `7f0707` | dark red |

Entries by number: 0x96 `874b27`, 0x98 `bf6f17`, 0x9a `df9b1f`, 0x9d `f7d77b` (panel brown to cream; they vary a little).
Tribe colours 005a89c8, 5 bytes per tribe: 219 223 218 4 222 / 244 246 242 0 244 / 237 239 236 1 236 / 227 229 226 3 226. Column 0 view circle and stripes, 1 people, 2 buildings, 4 charge bar. Tribe 0 blue, 1 red, 2 yellow, 3 green.
"Cream row": `PAL[AL[0x2f82]]` with AL = `al0-X.dat`, `e5dcd6` in mission 1, `f7ebc9` in mission 10.

### 3.7 Scaling icons

Icons (not frames, not text) grow with `w * (width * 65536 / 640) >> 16`, both sides by the **width** ratio, and stay centred with integer halves: `(left + right) / 2 - w / 2`, each cut off.

## 4. Control panel

Data: panel table 005cd080 (62 bytes, first real one at index 1), button tables 005caea0, 005cb830, 005cc458, 005cc6f0 (66 bytes), fields in `engine/names.json` under `button_def`. Live buttons: `buttons` (113 bytes each). Drawing goes from the last row to the first, so the last row of a table is the background.

Places are stored as `trunc(v * 65536 / 640)` and `/ 480`, and used as `trunc(p * width / 65536)` in x and `trunc((p * height + height / 2) / 65536)` in y. This moves many things by one pixel. The rectangles below are the **drawn** ones. [E]

Width of the panel 100, taken from the view (0059cd7c). Cheat F10 or demo: width 0 and the view starts at 0.

### 4.1 Fixed part, from the back

| Element | Drawn at | Picture | State, click |
| --- | --- | --- | --- |
| Map | 0,0 100 x 96 | 4.2 | left press and hold: camera to the point (cue 0x64), right: world view |
| Strip behind the tabs | 0,90 100 x 32 | HFX 700 repeated | |
| Section 1 | 0,109 100 x 64 | panel section | |
| Section 2 | 0,149 100 x 63 | panel section | |
| Mana bar | 3,190 92 x 12 | meter frame, 4.3 | tooltip 966 |
| Help `?` | 63,113 13 x 12 | small button, HFX 105 centred at 67,116 (106 above 800 wide) | asks for help: tool 0x11, tooltip 965 |
| Followers | 0/15/31/47/63/80, 152, 15 x 36 | 4.4 | |
| Only nearby, globe | 5,122 24 x 17 | frame 767, HFX 875 at 8,122; + 1 held, + 2 on | toggles tribe flag 0x80, cue 0x6e on, 0x6f off; tooltip 758 |
| Tribe icons | 77,113 / 77,125 / 77,137, 20 x 11 (middle one 10) | frames in 3.2; the k-th other tribe | tooltip 952 |
| Tab Buildings | 0,85 33 x 27 | tab, HFX 676 centred at 4,90 | tooltip 754 |
| Tab Spells | 31,85 34 x 27 | HFX 678 at 36,90 | 755, open at level start |
| Tab Followers | 63,85 34 x 27 | HFX 680 at 69,90 | 756 |
| Shaman's health | 63,126 10 x 21 | meter; inside 65,128 to 71,145 dark, white from the bottom | tooltip 968 |
| Portrait | 32,113 30 x 35 | 4.5 | left: select her, right: go to her; 759 |

A held or hovered tab shows the next picture (677, 679, 681) only while a button is **held**. The click areas of the tabs are 34 x 27 at y 82, 4 higher than drawn. [T]

### 4.2 Map

Order: land (rotated), view circle, arrow, frame.

- **Land.** Texture 100 x 96 built from height, fog and objects (`picture.md`), camera cell in the middle, turned with the camera and **enlarged by 1.2** (texture places times 0.8333, constant 0058f130). At 640 x 480 the four 50 pixel corner pieces cover everything outside the round hole.
- **Dots** are painted into that texture before turning: people 2 x 2, wild people 1 x 1 colour 0xbf, buildings 2 x 2, Shaman a ring (picture 1500 + 3 in tribe colour, 1519 + 3 dark over it), guard markers HFX 59 while `order_turn & 4`. The odd dot size of buildings and the 3-cell offset are bugs of the original; see `drawing.md`.
- **View circle** 00523560: centre 50,48, radius `width / 16 + 2` = 8, a line circle in tribe colour 0.
- **Arrow**: a white triangle with its tip at radius `width / 16 + 6` = 12 in direction `2047 - (camera angle + 0x200)`, its base at radius 8 at `+0x250` and `+0x1b0`. It shows where the camera looks from.

### 4.3 Mana bar

Frame at 3,190 to 95,202. Inside 5,192 to 93,200 dark, then **one pixel wide columns on every second x**, each 9 high (one more than the dark field). For x = 5, 7, 9 ... 91:

- `need = mana_rate_estimated`, `full = need + need * 200 / 256`, `have = min(mana_rate_previous, full)`, end = 5 + 88 * have / full.
- Left of x 73 (= 5 + 88 * 200/256): white (130) before `end`, 175 `2f332f` after. From 73 on: 231 before, 225 `0f472b` after.
- `need` 0: full. Land shaping mode (game flag 0x20): empty.
- Blinking warning (`session_flags_2` bit 0): all columns red while 0089798b is set, else as above.

### 4.4 Followers

Six fields. First: everybody, then Brave HFX 666, Warrior 668, Firewarrior 670, Preacher 672, Spy 674 (+1 held).

- Icon centred in the field, moved up: y = middle - (height + 8) / 2. Number centred, y = bottom - 10 (178), font f4; f6 from 100 on; f5 and f7 in nearby mode. 0 shows no number. No people of that class: only the empty frame at 85/255.
- First field: no icon but the **room meter**: frame 4,156 7 x 22, inside 6,158 3 x 18. Free room: white with green from the bottom, height `18 * used / room`, at least 1. Full: red, or green while `F & 0x124 = 0x124`. Used and room: 0041b380, 0041b330.
- Source: `tribe.people_by_model` (0089dbef + 2 * model + tribe * 0xc65), near the camera `people_near_camera_by_model` (0089dc01).
- Tooltips 761 to 766. Left: one more, Ctrl five, Shift all. Right: camera to the next.

### 4.5 Portrait

Frame 32,113 30 x 35, then a field 34,115 to 59,145: dark; dark red while `F & 4` in states 25 and 29 when her health is within 225 of the maximum (the original's odd test); **white while the button is held** (the frame then stays normal). Then her real sprite, current animation frame, standing at x = middle, y = bottom - 22/256 of the height. It is **not cut** at the frame: hair, staff and magic stick out over tabs and panel. No Shaman: only the field.

### 4.6 Lower part, 0,203 100 x 277

HFX 712 repeated, frame over it. Opening a tab plays 0x6d. The three panels start at y 204.

**Spells.** 17 buttons, 31 x 43. Slot 0 at 1,431, slot 1 at 33,431, slot 2 at 65,431, then upwards 387, 343, 299, 255; slot 15 at 17,211, slot 16 at 50,211 (30 wide). Which spell sits in a slot: `spell_order` 004c2fe0 (documented in `interface.md`).

| State | Picture |
| --- | --- |
| not known | frame at 85/255 |
| reward not found yet | frame and HFX 1056 (question mark, 20 x 23) both at 85/255; tooltip 834 |
| known | frame, shots, icon, charge bar |

- Shots: 4 x 6 pictures at y + 2, x offsets for up to 4: 5, 10, 15, 20 (general rule below). Gifts HFX 65 first, own shots 54, free places 55 (held 68; in a gift frame 66, held 67).
- Icon: `spell_table[model]` +0x10 ready, +0x12 inactive, +0x14 held. A disabled button always shows the inactive one. Held comes next, also for a paused spell. Not held, a spell that is paused **and** without a shot is inactive. [E] Centred, at y + 9 in a normal button.
- Charge bar, only for a known, unpaused, not held spell: frame x + 2, y + 34, 26 x 5; inside x + 3, y + 35, 24 wide, 3 high. Cost is split into powers: with `d = cost / 24` reduced until it is at most 24, for each step a bar in colours 0xf0 - n ... 0xef (gold, brighter each) of length `mana % step * 24 / step`; last the whole charge in tribe colour 4 over it. The gold bar therefore races from left to right while the blue one grows.
- Sparkle: while mana flows in, 1 frame in 8 draws HFX 1300 to 1303, 100 x 100, in the cream colour, at the end of the last gold bar and under the blue one. [E]
- Shot places for n shots: 0049daf0 fills table 0098db10 once per resolution; copy the loop, it fits up to 5.
- Click 0x73. Left: take in hand. Right: pause. Tooltips `spell_table` +0x16.

**Buildings.** 46 x 52, columns x 2 and 48, rows y 206, 260, 314, 368, 422. Order and pictures: Hut 1028, Tower 1029 / Warrior 1030, Temple 1032 / Spy 1033, Firewarrior 1031 / Boat 1034, Balloon 1035 / Guard Post 1036. Icon + 9 disabled, + 18 held, centred. Known: frame and icon. Not available: frame only, 85/255. Reward: HFX 1055 (36 x 42), **opaque**, unlike the one of a spell, tooltip 900. Single use (state 3): HFX 350 (8 x 7) in the corner while `F & 2`; the program wants to move it by half its size but moves it by at most 1 pixel. [E] Click 0x60.

**Followers.** 15 x 34, columns x 0, 15, 31, 47, 63, 80, rows y 209, 250, 291, 332 (selected, idle, housed, busy), 393 boats, 434 balloons. Total column HFX 639, 641, 643, 645, 653, 647. The class cells show **pale silhouettes** HFX 1084, 1085, 1086, 1087, drawn opaque also when the frame is disabled. Icon y = top + 2, number y = bottom - 10, no number for 0. Boat rows appear only with such vehicles. Tooltips 777 to 812.

### 4.7 Tutorial mark

`draw_pulsing_frame` 00525bd0 around the click rectangle of the button whose id is `highlighted_button` (set by script command 1142, 00491810). Four frames of 1 pixel, growing outwards by 1 each, cream row, opacity steps `15 - v - 3k` (k = 0 to 3, times 16/255), `v` = 0 1 2 3 4 5 6 5 4 3 2 1 over 12 frames.

### 4.8 Reward flight

Numbers are in `drawing.md` (Reward flight). The C steps it (`step_reward_flights`), opens the tabs and gives the reward. The interface (`panel/reward.ts`) draws what the records say, over the control panel and the tooltip, in this order. [E]

| Record | Drawn |
| --- | --- |
| `arrival_picture` | the pulse on the target, HFX 1288 to 1293, 100 x 100, tinted cream by the table AL. It stands with 176/256 of its height above the point |
| `reward_sparkles` | up to 4 trails: HFX 318 to 321 by their age, centred, 85/255. Then up to 200 sparkles like the pulse, each with the row of the table AL of its colour |
| `building_reward_flight` | the model without perspective: `x + right * size / 256`. Whole in step 5 and the first 12 pictures of step 6, else in faces that show from both sides. In the pause always in faces [C] |
| `spell_reward_flight` | the icon of the reward, `size / 32` times as large, turned around the middle of its covered part. **Original bug:** a picture with the angle 0, the first and the last ones, stands with its corner at the point |

The two lights, `reward_light` and `arrival_light`, are counted but never drawn by the Direct3D version: the end of 00481290 only counts their rings. [C, E]

All places count in 640 x 480. On other screens the buttons keep their place and the middle of the original's view goes to the middle of ours, everything between moves in proportion (`shift`). The flight begins at the picture of the reward: a hook on `reward_flight_start_point` answers with its place. The original draws rewards up to 39 cells ahead of the camera (`corners` of the view), also those that the land hides behind the horizon, so flights can come up from there. If the reward is farther away or beside the screen, or the player looks at the globe, which shows no rewards, the flight begins in the middle of the round map, 50,48. [E]

Between two ticks everything lies between its last two places. The trails do not: they stand still where the sparkles were. Nor does the first tick of a flight: a second reward can begin while the first one still flies, and has nothing to do with its place. A tick that comes early changes nothing here before its time, so a reward is always shown to the end of its way.

When two rewards fly at once and one of them opens another tab, the original shows that tab one picture later than we do: it has drawn the panel before it moves the flights. [E]

## 5. Message tabs

`draw_message_tab` 0049f9c0, `messages` 00683b92 (32 x 45 bytes), kinds 0059caf8.

At x 100, 32 wide. Small button frame, held picture while it is read or pressed. The background is the solid orange middle of the frame, so tabs are opaque.

| Kind | Height | Icon | Bounce /256 | Tooltip |
| --- | ---: | --- | ---: | --- |
| 1 story | 24 | HFX 171 | 100 | 954 |
| 2 objective | 24 | 175 | 100 | 955 |
| 3 information | 24 | 174 | 100 | 956 |
| 4 spell | 26 | icon of the spell, +0x1e | 64 | 957 |
| 5 fight | 26 | 176 | 64 | 958 |
| 6 worship | 36 | 172 | 100 | 959 |
| 7 way back | 24 | letter `R`, f4 | 32 | 960 |
| 8, 9 fight, preaching | 28 | 179, 178 | 64 | 958 |

Heights are parts of 480, made even by adding 0x88; drawn 25, 27, 37, 29 with rounding. [E]

- Icon centred. With a place (flag 0x20): white corner HFX 177 at x + 21, y (width - 1 - 10).
- Other tribe (+0x1f): stripe near the bottom: x + 3 to x + 29, from `y + h - 8` to `y + h - 3` (h without the extra drawn pixel), tribe colour 0 at 171/255 with an opaque 1 pixel outline. The stripe is drawn **before** the icon.
- Fall: position and speed are parts of 65536 of the height. Start at the upper edge, start speed = kind speed + random up to half (visual random). Per frame speed + 0x555. Rules for stack, bounce and serial: 004314c0 and 00431c40. Cues: 0xe3 new, 0xe4 bounce, 0x6a click.
- In a tall window the floor is lower than 480. The engine does not know that: a tab is drawn further down. The shift grows with its place in the upper 60 of the engine's 480 lines and is the whole difference below that. So it never depends on the other tabs, and they keep their order. [P]
- Left press opens, right press jumps, Shift + right deletes (00431140). A tab opens its box by itself after touching the floor.

## 6. Message box

State 0089bb81: 0 none, 3 opening, 2 open, 4 closing. Mode 0089bb82, tab 0089bb86, step 0089bb88, text number 0089bb89, buttons 0089bbbf (4 ints each), their meaning 0089bbef (0 OK, 1 Save, 2 Exit, 3 Delete), count 0089bbf2. Layout 004afb00, drawing 00525650.

`V` = view (x 100, width 540, height 480), font f3, `a` = width of A (10), `h` = 19, all divisions cut off:

```
W    = Vw - (12 * Vw >> 5)                       338
N    = number of lines wrapped to W
bh   = h * 22 >> 4                               26     button height
pad  = a * 24 >> 4                               15
bw_i = width(label_i) + 4 * a                    OK 64, Save 78, Exit 73, Delete 93
need = max(W, sum(bw) + 3 * a * (count - 1))
cols = ceil((need + 4 * pad) / 16)               25     = 400 pixels
rows = ceil((N * h + bh + 5 * pad) / 16)
x    = Vx + (Vw - 16 * cols) / 2                 170
y    = Vh >> 5                                   15
text left = x + (16 * cols - W) / 2              201
text top  = y + bh                               41
buttons y = y + 16 * rows - (12 * h >> 4) - bh
```

One button stands at the text's **left** edge, not in the middle and not at the right. Two or three are spread over the text width: the first left, the last right, equal gaps. Labels centred: text y = button y + 3. Text is **left aligned**. An empty line takes a full line. Limit: lines stop at `Vw - 4h`.

Examples, all [E]: 3 lines: box 170,15 25 x 10 tiles, lines at y 41, 60, 79, OK 201,135 to 265,161, its text at 221,138. 9 lines: 25 x 17, OK at y 247. Three buttons with one line: 201 to 265, 326 to 404, 466 to 539, y 103 to 129.

| Mode | Buttons |
| --- | --- |
| 0 | OK (227) |
| 1 | OK, Save, Exit (level lost or tutorial end; tab flag 0x100000) |
| 2 | OK, Delete (323) (removable tab) |

- Buttons: frame 821; **under the pointer it flips between 821 and 830 with `F & 4`**, so 100 ms each. While the left button is held on it the frame is 839. **The release acts**, not the press (004aa1c0). [E]
- **Opening and closing** from the tab, in `S = clamp(pictures per second / 5, 4, 16)` steps, 8 at 40 a second (200 ms). S is fixed when the box opens (0089d171): read it there. A box that opens in a script flight, such as the first ones of mission 1, has 4 steps of 41 ms. At step s, with the tab rectangle (tx, ty, tw, th) and the box (bx, by, bw, bh): centre = tab centre + (box centre - tab centre) / S * s, size = tab size + (box size - tab size) / S * s, divide first, cut off. On the full step 10 is taken from both sizes. Tiles = size / 16 cut off, only the glass is drawn, **no text and no buttons while it moves**. Closing sequence at 40 a second: 24 x 9 at 169,24 - 22 x 8 at 156,74 - 19 x 7 at 148,128 - 16 x 6 at 140,183 - 13 x 5 at 132,237 - 10 x 4 at 124,292 - 7 x 3 at 116,346 - 4 x 2 at 108,401. [E] Between two steps the middle of the box moves evenly, and its size stays in whole tiles until the next step. [P]
- While open: turns stop, input is locked, the camera and sprites stand. Enter = first button. A click on the box's own tab closes it. Closing always ends the pause.
- Sound 0x6a. Text above the box: none; there is no title, no picture, no dark backdrop.

## 7. Small things over the picture

### 7.1 Tooltip, 0044a2f0

Font f4 (f3 above 600 lines). Opaque fill 0x98 (warnings: red), frame 591 around it, 4 pixels outside the text left and top, 3 right and bottom. Text centred line by line, `(w - line) >> 1`, own colours.

```
n  = width of the whole text on one line
w0 = max(min(n / 2, 2 * sw / 5 - 10) - 60, sw >> 3)        sw = screen width
try w0, w0 + 10 ... 13 widths; penalty = sum over lines of (w - line width), 100 if negative; first best wins
x = pointer x - w / 2 + 8,  y = pointer y + 20
clamp x to 0..sw, y to 0..sh; then if x + w >= sw: x = sw - w; if y + height >= sh: y = sh - height
```

The clamp is for the text, so the frame may stick out 4 pixels at the left edge. Fixed tooltips (hints at a place) stand at the projected place instead, without the 8 and 20.

Appears after "pictures per second, at least 12" frames, so one second; [P] 1000 ms. Moving to another thing starts again. Option "Scrolling" (level_flags 0x40000): one line, waits 2 s, then runs left by 5 pixels in every 4th picture (at 40 a second), and comes in again at the right. The box is as wide as the part before the colon; a shorter one than 7 letters gets spaces on both sides. A letter that is wholly outside is left out, all others are whole, so the last one can stick out. [E] Numbers and names are put in by `tooltip_format`.

### 7.2 Info panels, 00504bc0

They belong to the picture: they stand in the view (add 100 to x), bottom centre above their object, and move with it. Height of the anchor: 00509000. The original sorts them into the world, but as if they hung 1024 units of depth nearer, that is four cells (00470050). So a far panel sinks behind the horizon, and a hill, a tree or a building can cover one only from more than four cells in front of its object. Ours lie above the world, the nearest on top, and are cut where such land begins (`app/interface/horizon.ts`). Known difference: trees and buildings do not cover them. Things farther ahead than the original's land have no panel: 39 cells in the normal view, half of `draw_diameter` in round views. Things in fog have none either, except in the world view. As it draws the panel of a boat or balloon, the original also notes whether its people can get out (`vehicle_unload_ready`), which is part of the game. So `stepVehiclePanels` in `bridge/drawn-land.ts` asks in the tick, and only for the cells of the original's own land, however wide our picture is. In the world view those are the cells less than 40 from the camera. A walking person carries his panel in steps in the original, but smoothly in ours.

Built in `app/interface/world/info-panels.ts`. The engine opens and closes the panels. It asks for the size **once, when a panel opens** (`draw_info_panel` with "only measure"), and places it by that size. So a panel whose content grows afterwards moves to the right and down. What the pointer means on a panel is the answer of `Interface.under`: each part answers for itself, also where it reaches out of the box, and a nearer part replaces a farther one. The empty room of a person's panel answers nothing, but the world behind the whole box does not light up.

Everything is a **well**: fill 0x9a at 171/255, one pixel smaller on each side, and opaque lines: 0x9d at left and top, 0x96 at right and bottom. Parts stand side by side from the left:

| Part | Size | Content |
| --- | --- | --- |
| each bar | 6 wide | inside 4 wide, filled from the bottom |
| order pictures | 5 + sum(width + 1) - 1, 29 high | shadow in 0x96 at +1,+1, then the picture. Nothing to do: HFX 39 |
| places | (16 + 1) * n + 4, 28 high | person HFX 73 + model, shadow dark at +1,+1; free place HFX 75 shape in dark at 85/255. In a swamp HFX 81. A place that only the Shaman can take: her shape HFX 80 |
| dismantle | 27 x 28 | HFX 49, 50 under the pointer, press flash 51; dismantling: 46 / 47 / 48, blinking with 00897987 |
| leave vehicle | 27 x 28 | HFX 60 (85/255 if not possible), 61 under the pointer |
| wood | second row below: 17 * n + 4, 20 high | HFX 40 with shadow, missing ones as shape at 85/255 |

- 8 or more places: made even, two rows of half; with a dismantle button the first row is one short and the second one longer. Without a button the original forgets the second row in the height, so the smoke starts too low.
- A Stone Head or Vault that rests has its free places opaque and with a shadow.
- Bars: hut birth green, growth, health white, worship and training. Over a training panel a separate flat bar, 6 high, with the same gold and blue steps as a spell's charge.
- **Stem** HFX 52 (16 x 34, the little whirl of smoke) under the middle at 170/255: x = left + (total - 16) / 2. It is part of every panel with people, orders or wood.
- Under the pointer: well colour 0x9a behind the person; pressing flashes his shape white; selected: HFX 53 above him. Click acts on **release**.
- Life in frames: 3 opening, 20 staying (16 buildings, plans, vehicles, effects), 3 closing; pointing at a part that explains itself renews that panel and all nearer ones. The program computes a dissolve pattern for opening and closing, but the Direct3D version never uses it: the panel is just there. [C, E]
- Kinds and data: switch at the top of 00504bc0, one case per kind; tooltips 853 to 867.

Examples [E]: Brave: health 255,137 6 x 29 and order 261,137 23 x 29, stem at 261,166. School: place 21 x 28 and button 27 x 28. Boat: 89 x 28 with 5 places and the leave button. Stone head: bar 6 x 28, place 21 x 28.

### 7.3 Lines of text on the screen

| Line | Place | Font | When |
| --- | --- | --- | --- |
| Status: "Paused" 231, "Call To Arms", "Quick Save: ..." | right edge - 2 - width, bottom - 19 | f3 | pause: always while paused; others: given number of frames, mostly 16 |
| "Flyby mode" 271 | right edge - width, bottom - 19 | f3 | input locked by a script (`0089c6b1 & 0xce`) |
| Question, `"%s. %s"`: "Quit Game", "Quick Load" or "Quick Save" (251, 229, 230), then "Sure" (252) | 2, bottom - 19 | f3 | session flag 0x80000000, blinking 00897989; Y or keypad Enter, N or Esc |
| Won 248 "Level Complete" / Lost 249 "Level Failed", then 250 "Press Space Bar" | centred in the view; y = 7/8 of (view height - 19) = 403, next line at 422 [E] | f3 | after the decision, blinking 0089798b |
| "Rolling Demo" 334 | right edge - width, bottom - 19 | f3 | `demo_flags` 4, blinking 00897989 |
| "Forge World" 288 and a time, `%s: %2.2d` | view left, 0 | f3 | `game_flags` 0x20, land shaping, blinking 00897986 in the last 120 turns. Not built: only network games have it |
| Countdown `%02d:%02d` | right edge - width - 11, y 9 | f3 | `game_state` +0xcd6e8 bit 2, value +0xcd6e4 in turns |

"Paused" does not blink. [E]

### 7.4 Pointer

Pictures of `point0-0.dat`; hot spot is the picture's top left corner, except those in the second table. Built in `app/interface/world/cursor.ts`.

The arrow is the browser's own cursor (`system-pointer.ts`), so it never lags. Browsers refuse a picture larger than 32 CSS pixels that reaches over the edge of the page; there it is drawn as the element `pointer`. In menus the pointer is picture 0 of `fepointe`, on the star map picture 12 of `plspanel`.

| Pointer | Picture |
| --- | --- |
| Arrow | 14; with planned orders 14 + number (15 to 22) |
| Spell in hand | 30, 31, 32, 33, one per frame |
| Ask for help | 13 |
| Middle mouse | 1 as pointer, plus 28 (moving) or 29 (turning) where the button went down |
| Land shaping with Ctrl | 27, and HFX 589 at the pointer where the land is too far away |

Extra picture beside the arrow (00524cf0), top at pointer y - 16:

| Tool | Picture | "No" sign HFX 589 at |
| --- | --- | --- |
| People selected | at x + 12 + width of the number. `order_types[order]` (22 bytes, 0x5 cursor row) into 005add60 (first picture i16, count, mode): e.g. walk 80 to 83, fight 84 to 89, enter 94 to 99, pray 106 to 111, guard 126 to 131. Next picture every pictures-per-second / 12 frames, so 12 a second; mode 1 runs forth and back | + (`cursor_x`, `cursor_y`) |
| Building | x, 58 Hut, 59 Tower, 60 Warrior, 61 Firewarrior, 62 Temple, 63 Spy, 64 Boat, 65 Balloon, 66 Guard Post | + 13, + 11 |
| Spell | x, `spell_table` +0x0c | + `cursor_x`, `cursor_y` (+0x3c, +0x3d) |
| Spell, she must walk first | also the walk picture at x + 31 | |

Number of selected people: font **f1**, at x + 15, y - 2. The gap before the order picture uses the number's width in whatever font was used last, normally f4; use f4. While the pointer is on the control panel the "no" sign of an order is not drawn, but those of a spell and a building are.

**Which order shows its picture is decided by the converted C** (`click_choices`), not here.

### 7.5 Person under the pointer

Brackets 00475860: four corners, arms 6 long, 2 lines thick growing outwards, cream row, opacity step `15 - v` as in 4.7. Marked by a click: 4 thick, full, only on even frames, for 5 frames.
Health bar over a person 00525450: frame 6 x 26 like a panel bar, bottom at his feet's anchor passed in, white inside. Selected: HFX 53 (9 x 7).
Group numbers: f8, see `drawing.md`.
Selection box: a textured overlay laid on the ground (00422fc0), not a rectangle on the screen; belongs to `picture.md`.

## 8. Menus before the game

`draw_fe` 00457a60, always 640 x 480 in 8 bit colour. Files in `data/fenew`. Set 0 (`febackg0`, `fepal0`, `fefade0`, `feghost0`) is every menu; set 1 (face with feathers, both company logos) is **only** the startup page.

### 8.1 How one picture is made

1. Background, 307,200 palette bytes.
2. Boxes and slider bars: masks through the mixing table: `pixel = feghost[mask * 256 + pixel]`.
3. Text shadows, 4. title shadow, 5. glow at the pointer: masks through the fade table: `pixel = fefade[mask * 256 + pixel]`, 64 rows. Glow rows brighten, shadow rows darken. Each step reads the pixels the step before has written.
6. Text, own colours. 7. Title.

The masks are ordinary pictures whose bytes are row numbers instead of colours. They never change the last line of the screen, also on a wide one. `paint.ts` does it in 8 bit exactly like this. Approximating with CSS shadows and gradients is what made the old menus look flat.

- **Shadow place**: `x - ((px - width/2 - x) >> 5)`, same in y, with px, py the pointer: the shadow leans away from it. With the cursor keys the middle of the chosen row takes the place of the pointer, and after Tab the middle of the box of the list. Shadow of each letter on its own, from `fesd20we` / `fesd33we`; title shadow `felgsden` at `felgsd` place. With the pointer at the left bottom the title shadow stands at 173,1. [E]
- **Title** `felgspen`: picture 0 (279 x 101) at 181,10, picture 1 ("TM", 11 x 6) at 460,10.
- **Glow** `fecursor`, 8 pictures 128 x 128, 100 ms each, centred on the pointer. The arrow itself is `fepointe` (26 x 27). The cursor keys hide both (00459100); the first mouse movement brings them back.

**The wall beside the picture** (`wall.ts`) is a quilt of patches of the wall itself, made step by step before the menus begin. The patches come from ten places without drawings and deep cracks. Each is chosen for the best fit to its neighbours and cut where it shows least. None is used again close by. A pixel moves from the light of its old place to that of the new one, and its grain gets as strong as it is there. Light and strength of the grain go on outwards from the edge, softer and darker. What the last three pixels of the edge have more than those beside them, such as a drawing that the edge cuts, fades out over some 12 units. The original's wall has 95 colours, chosen without a fixed pattern. Every pixel gets the nearest of those that the wall often has, and what this rounds away goes to the next pixels (Floyd and Steinberg). Of the blue only half goes on, or single grey pixels would stand out in the brown. Strips of 56 units are made one after the other outwards and always come out the same, so nothing jumps when the window changes. The wall of the title page (`febackg1`) differs a little at the edges, so its first strips are fitted to it, in light and grain. The others are the same. On high screens shadows and glow also cover line 479, which the original leaves out because its screen ends there.

### 8.2 Fonts

| Style | normal | chosen or under the pointer | heading | column heads | shadow |
| --- | --- | --- | --- | --- | --- |
| small, 20 high | `feft20we` dark | `fehi20we` white | `felo20we` gold | `feti20we` dark gold | `fesd20we` |
| large, 30 high | `feft33we` | `fehi33we` | `felo33we` | `feti33we` | `fesd33we` |

Plus `feft15we` and `fettwe` (small tooltip of the star map). Same container and character rule. No blending while hovering: it switches at once.

### 8.3 The menus

`menus` 005d9c98, 32 bytes per menu. Rows are centred at x 320. All rows below [E], y = top of the letters. "Back" always at 288,454.

| No. | Menu | Rows |
| ---: | --- | --- |
| 0 | Main | New Game 139, Tutorial 169, Load Game 199, Multiplayer 229, Options 259, Rolling Demo 289, Credits 319, Coming Soon 349, Quit 379. Version text `felo20` at 10,459 |
| 1 | Quit? | heading 159, Yes 189, No 219 |
| 2 | First time | text 519 in gold, 6 lines from 159, Yes 338, No 368. Limit 640 |
| 3 | Load Game | heading 129, box 80,159 30 x 12 tiles, 9 rows at x 86, y 165 + 20 n |
| 13 | Options, page Game | Tooltips 139, Rotation 169, Flip Rotation 199, Stay Selected 229, Autocast Spell 259 |
| | page Sound | Sound 139, slider 166,169; Music 199, slider 166,229; Sound quality 259 |
| | page Graphics | Screen Resolution 139, Sky 169, Footsteps 199, Landscape Detail 229, Quick Defaults 259, Direct3D Options 390 |
| | page names | Game 137,420, Sound 278,420, Graphics 410,420; the open one gold |
| 14 | Save Game | heading 129, box 80,159 30 x 11, 8 rows at 165 + 20 n, "(Empty)" 345 |
| 15 | Single level | chosen name at 139, box 80,159 30 x 16, 16 rows at 162 + 15 n, `^` at 544,162, `v` at 544,393, Start 420 |
| 16 | In the game | chapter 9 |
| 17, 18, 19 | Restart Level?, Quit Level?, Quit Game? | as 1 |
| 20 | Startup page | set 1, three paragraphs in gold, 20 high font but 15 apart, from y 129, 243, 297; limit 640 |
| 21 | On the star map | Continue 159, Load 189, Save 219, Quit 249 |

Numbers 4 to 12 are network screens. With us 4 is a window of our own, see `match.md`, and nothing opens the others. In the original it says in gold "No multiplayer services available", with a dark row "Play on Internet Matchup Service" and Back (reference picture `multiplayer`).

- Options text: `"%s : <%s>"`. A click goes to the next value, the right button to the one before.
- **Headings break their lines in their own way** (004febc0), not as in 3.5: a line counts from the width of the widest letter of the font (29 in the large one), and the character where it breaks is lost, a comma too. The rows of the question about the tutorial and the next paragraphs of the startup page begin below the last line (`placed` in the record `menu_heading`).
- **What the pointer is on:** the box around the letters, without its left and top edge. In a list the whole width of the box up to the arrows. A click on a heading does nothing, but it does not reach what the keys have chosen either.
- **Keys:** cursor keys, Enter, Esc. Tab goes to a list and back: the cursor keys then move in the list. Its box follows by one entry, and only the way the key goes: an entry that was scrolled out of view can stay out of view. Esc in the main menu goes back to the star map, or to a level that was left for the menu, unless the player has quit.
- Box: `feboxes`, only its pictures 0 to 10, all 16 x 16: corners TL 1, TR 4, BL 6, BR 9; top 2 in odd columns, 3 in even; bottom 7 / 8; left 10, right 5, middle 0. Row height `(16 * rows - 12) / count`, first row 6 below the top, text 6 from the left. Drawn as mask, so the wall shows through and the frame looks carved.
- Slider: bar 308 x 19 (mask), knob picture 1 (23 x 22), picture 2 when held or hovered; held also moves 1 right and down. Knob x = left + (308 - 23) * value. If the window loses the focus while the knob is held, the release is lost and the knob follows the pointer until the next click, in the original too.
- Text entry (names of saves): caret `_` behind the text, 250 ms on and off, at most 31 letters.
- Esc = Back. Cursor keys move, Enter chooses. After 3 minutes without mouse movement menus 0 and 1 start the demo.
- Quit goes back to the title page.
- Rolling Demo: the engine plays it (`engine/converted/demo`, `Game.demo`). `app/flow.ts` loads the files of each demo while the one before plays. The next one stands in memory in the middle of a turn; the last picture stays until all parts have taken it over. Without a network the menu does not start it by itself. If the files of the next demo are not there when one ends, the menu comes.
- **Single Level** is a row of ours below New Game, so all rows from Tutorial on stand 30 lower, and Quit at 409. It opens menu 15, as the expansion Undiscovered Worlds does. The original has the menu and the text, but no row. `bridge/levels.ts` lists the 12 worlds in there and the three missions of the demo, all open from the start. After one of them the list comes again. `?levels` in the address opens it at once.
- **Sound:** the menus play **no** click sound; only drone 1 runs. [C]

## 9. Menu during the game

`open_pause_menu` 00458060: level_flags_1 0x80000000. The game keeps drawing. The control panel disappears (session flag 4) and the view grows to the full 640 x 480; the world stands still, "Paused" shows at the bottom right.

Same rows and places as menu 16: Continue Game 220,159, Load Game 247,189, Save Game 251,219, Options 266,249, Restart Level 227,279, Quit Game 250,309, Back 288,454. [E] In a campaign level "Quit Level" (1191) comes between the last two and moves Quit Game down by 30 [T]. In the tutorial and other cases rows are left out and the rest closes up (`init_pause_menu` 004581f0).

- Font **f9**, own colours, no shadow, no logo, no glow, pointer is the game's arrow.
- Opacity: **2/3 normal, full under the pointer or chosen, 1/3 unavailable**, headings full. Lists the same, with font f3.
- **Fades in**: everything times `sin(t)`, quarter wave in 512 ms (angle + 1000 / pictures per second per picture, up to 512 of 2048). Starts at 0 whenever menu 16 opens, also on the way back from Options. No fade out.
- Lists stand on the glass box of 3.3: Load Game 80,159 30 x 12.
- Sliders: `igmslidr`, bar at 170/255, knob opaque and without the fade. The bar is wider than a texture, so it is halved like the large pictures of HFX. Knob as in chapter 8: picture 2 under the pointer, 1 right and down while it is held.
- The world keeps the pointer where it was when the menu opened: `pointer_x` stands still and only `menu_pointer_x` moves. Who stands at that place in the grown view is marked, nobody under the menu's pointer is [T].
- An earlier pause survives. Closing brings back the panel.

**Report a Bug** is a row of our own, 30 below Quit Game (`game-menu/own-row.ts`). The engine does not know it: a click on it, and the keys that lead to it and away from it, end before them. So a recorded game plays the same without it, and it is not there in a scene, a recorded game or the judge. While its window is open nothing of the menu is drawn.

**The options** are not drawn, neither here nor before a game: a page of our own lies there, see `settings.md`. For the engine, menu 13 is open, so all of the above holds for it too. The tables of the original's pages in 8.3 and the sliders are only here for reading its lists and pictures.

## 10. Star map

`draw_star_map` 00410e20, 640 x 480. The bodies, orbits, camera, clicks and tooltips are converted C (`engine/converted/frontend/`), the picture of space is `app/picture/space.ts`, see `picture.md` 8, the panel `app/interface/star-map/`. Black sky, stars as points. `tests/original/stars.py` plays it in the original and in ours and compares every picture.

- Panel `plspanel.spr` picture 0 (638 x 61) at 1,419. It hides space in its whole rectangle: where the picture is empty, it is black. [E]
- Level holes, places relative to 0,418 [T], size by type: small 10 x 12 (picture 5, won 6), middle 13 x 15 (3, 4), large 21 x 21 (1, 2). Only finished or open levels are drawn. Clicked: 1 right and down for one frame.

| Levels | x (y) |
| --- | --- |
| 1 to 4, small | 34, 54, 74, 94 (27) |
| 5 to 15 | 114 (25) m, 137 (23) l, 168 (25) m, 191 (23) l, 224 (25) m, 249 (25) m, 270 (23) l, 298 (23) l, 329 (25) m, 354 (25) m, 379 (25) m |
| 16 to 21, middle | 408 (8), 412 (19), 412 (30), 408 (41), 442 (12), 442 (38) |
| 22 to 25, large | 466, 495, 523, 551 (23) |

- Start button (hand), 37 x 37, at 577,430: picture 10, lit, only under the pointer, clicked at 578,431. Else it is a part of the panel.
- Name `"%02d : %s"`, `felo20`, gold, centred at x 320, y 400.
- Pointer: `plspanel` picture 12 (26 x 27).
- Tooltip after 500 ms, texts 978 (start button), 979 and 980 (hole of a world not won, won): `fettwe`, **without a box**: the code for its frame is empty. But it keeps room for one, in steps of 4 pixels, on the screen: centred on the pointer, 30 above it. The half second starts again only with the other text. [E]
- Start: the camera closes in for 30 frames, before the first start of all it waits 200 ms.

## 11. Encyclopaedia

0045e730. Opens with F1, or by the help pointer on a thing. Game paused, camera free of input. The pointer is the one with the question mark (picture 13) all the time, and "Paused" stands at the bottom right. [E] `hw` = screen width - panel width = 540, margin `m = hw / 14` = 38: outer rectangle 138,38 to 602,442. Cut to whole 16 tiles.

| Pane | Glass | Inside |
| --- | --- | --- |
| Topics | 138,38 14 x 12 | 154,54 192 x 160 |
| Picture | 138,246 14 x 12 | 154,262 192 x 160 |
| Text | 378,38 14 x 25 | 394,54 192 x 368 |

- Each pane is drawn twice (3.3).
- Buttons 24 x 28 at x 316, y 61, 96, 131, 166: back HFX 439, forward 440, home 442, close 441, + 8 while held. Under the pointer only the frame blinks, as on message box buttons (3.2). [E]
- Text: f4, lines 14 apart (10 + 4). Title `<t>`: f3, 23 apart. Bold `<b>` is f4 as well, so nobody sees it. [T] Links: f10 green, f11 over it under the pointer, plain f4 when the player does not know the thing yet. A click there leads to "not discovered". Text is cut at the pane's top and bottom and 16 beyond its right side.
- **Lines** (00425400) break behind the same characters as in 3.5, but the width is compared after the letter, and a space may stand out at the end. Each tag begins a new piece. Only a break in the last piece counts: without one the whole piece goes to the next line. `text.ts` has the engine, and all 88 topics agree. [E]
- Pictures `<i n>`: HFX, drawn as they are (the bars "Range" and "Mana required" are pictures). The original can also give them a link and an outline. No text does that, so we leave it out.
- Scroll handle at x 602, 24 wide: top HFX 451, bottom 452 (453, 454 under the pointer), row HFX 455 repeated in between, all glass, drawn twice. Handle length = track * track / text height, at least 22; no handle if all fits. Dragging moves it 1 to 1, arrows 7 pixels per press. [P] The wheel moves the text by as much as a page in the browser.
- Picture pane, middle of the inside: person animation at turn speed; spell button; buildings, vehicles and scenery as models at two thirds of the height, pitch 0x74a, turning `(order_turn & 63) * 32`; stone circle of 8 for the reincarnation site. Topic table 0059a194, 13 bytes per topic. Turns are stopped in pause, but `order_turn` still counts. [P] We turn the models evenly between two turns.
- Opened by the help pointer, the book leaves it as it was: after closing it still asks about the next thing, until Esc or a right click. While the book is open, a click beside it asks too. [C]
- Topic 1048, "Zoom To Fight", cannot be opened: no link and no button leads there. [T]
- Sound 0x6a for every click.

## 12. Result, statistics, credits, loading

**Statistics** 00523fa0, layout 0042b940. Glass 178,56 24 x 23, font f3, text in own colours. [E]
**After winning or losing the control panel and the tabs disappear** as soon as the statistics open. The view is then 640 wide, and everything here stands 50 further left: glass at 128,56. The places below are those during a mission. [E]
Lines centred over the inner width: `"09 : Fire in the Mist"` y 69, `"Player 1."` 87, `"Level Status: On Going"` 105. Then left at 195: "Time Taken" 132, 742 "Fights Won" 157, 175, 200, 218, 236, 254, 279, 297, 315, 340 (order 005add30, groups separated by 7). Colons at x 455, numbers centred in the width of `222` at 485: `0` at 504. Time `":  00:00:02"` with two spaces. Line 18, group gap 7.
Rewards of the level below: fields 36 x 43 from 195,363, white at 85/255 with a dark outline; the icons of the found ones first, spells before buildings, then HFX 1027 (25 x 28) for each that is missing; step `36 + 10`, tighter if they do not fit. Only rewards that stay for good count (`permanent_reward_count`).
After a decision two things blink: "Press Space Bar" (250) below the glass, `box bottom + 4` = 428, or on the last line if there is no room (00897989), and the word behind "Level Status:", which leaves the rest of the line where it is (0089798b). [E]
From turn 11 on key S, here I; any key closes; after a result only Space.

**From the result to the next screen** [E, `tests/original/sequence.py`]. The engine does all of it: `Space` pauses the game, hides the panel and opens the statistics. `Space` again gives the order to start level 54, which stands for "no mission" (`start_campaign_level`). After a single mission that asks for the menus. In the campaign it opens what comes next and asks for the star map, after mission 25 for the credits; after mission 24 it plays the outro first. After a lost campaign mission the film `pop3mask` comes before the star map. The mission stays open and is proposed again; there is no question about a restart, only Restart Level in the menu over the game.

**Credits** 004a9380. [E] Background is the "dark" colour f5, `0b0f0b`, not black. The world view has the same one behind its stars; the star map and the loading picture are really black. Headings f9, names f3, all centred on the screen, 30 pixels extra above each heading. Moves up 1 pixel per 16 ms, in a picture after Space, and while it is held, 1 per 4 ms, and begins again at height + 1 when all has gone. A line vanishes as soon as its top is more than 20 pixels above the screen. Esc or a mouse button ends it, in the menus. `draw_credits` in C takes the steps.

**Loading** 00522c00. [E] Black. `loadlog2.dat` 130 x 161 in the middle: 255,159 at 640 x 480. "Loading..." (text 515) above it, centred, at 279,133 in `838383` and at 280,134 in white, `feft20we` shape in one colour. It shows while the files of the next screen come. No bar, no percentage. Before the first menu, and before and after the credits, there is only black. When the page itself begins, ours shows the picture there too, with a line that moves, see `platform.md` 1.

**Films** stand on black over the whole window; any key or button skips. See platform.md.

## 13. Sounds of the interface

| Cue | When |
| --- | --- |
| 0x60 | building button |
| 0x73 | spell button |
| 0x6a | every other panel button, message tab, box button, info panel, encyclopaedia, order given |
| 0x6d | a tab opens |
| 0x64 | click on the map |
| 0x6e, 0x6f | only nearby on, off |
| 0x62 | people selected (silent in the data) |
| 0x24, 0x25, 0x26 | world view and tool changes, see `controls.md` |
| 0xdd | camera place stored |
| 0xe1 | fixed tooltip appears |
| 0xe3, 0xe4 | new tab, bounce |
| 0x70 to 0x72, 0xcb to 0xce | rewards |
| 0xa2 | sky flash after winning |
| 0x30 | shouts of the people after winning: in half of all pictures while the result is "won", kept apart by the 250 ms rule (0041c050) [C] |

All with flag 1 (not placed). In the pause only 0x6a of the encyclopaedia sounds (flag 0x801).

## 14. Larger screens

### What the original does [E]

| Element | 1024 x 768 | 1920 x 1080 |
| --- | --- | --- |
| Panel | 160 x 768 | 300 x 1080, X and Y stretched separately |
| Icons | x 1.6 | x 3 (by width, so they touch their frames) |
| Frame pieces, meter frames, all text | same pixels | same pixels |
| Message tab | 52 x 38, icon not enlarged | 98 x 57 |
| Message box | 288,24 38 x 13 tiles, 58 letters per line | 566,33 68 x 10 tiles, 105 letters per line |
| "Paused", tooltip | same pixels, at the edge | same |
| Menus, star map | the screen is switched to 640 x 480 | same |

### Ours

One number, `scale` in `app/screen.ts`, for world and interface: `min(width / 640, height / 480)`, not rounded. One **unit** is one original pixel. The player cannot change the size of the interface: `View` in the settings makes only the world smaller, and he sees more of it.

**4:3.** With "4:3 picture" in the settings the game has the largest 4:3 part of the window, with black bars beside it, or above and below. `app/frame.ts` knows where that is. All below then counts from its corner. On a bar the pointer is at the edge of the picture, as on a screen of that shape: the view scrolls there, and a click counts at the edge.

Lay everything out in whole units with the integer formulas of this page, then multiply once. Never lay out in CSS pixels.

| Element | On a wide screen |
| --- | --- |
| Control panel | left, 100 units wide, full height; both directions with the same scale. Without the setting "Enhanced wide screen scaling" it has the original's stretching, x 3 / x 2.25, for larger buttons: `Screen.stretch`, and `panelOf` in `app/screen.ts` is its own screen with wider units. In two columns (see below) it is never stretched. On windows higher than 4:3 the lower part's background and frame go on to the end, the buttons keep their places |
| Message tabs | right beside the panel, falling to the bottom edge |
| Message box | laid out with Vw = 540 whatever the width, so **same size and same line breaks as at 640 x 480**, centred in the real view, y 15 |
| Encyclopaedia | laid out with 540 x 480, centred in the real view |
| Statistics, result lines, reward flight | centred in the real view |
| Tooltip | widths tried with sw = 640, clamped at the real edges |
| Status, countdown | real right and bottom edges |
| In-game menu | 640 x 480 stage in the middle of the whole screen |
| Info panels, brackets, health bars, cursors | the same scale, at the projected place |
| Menus | 640 x 480 stage in the middle, the original's own pixels. The wall goes on beside it as far as the window reaches, or above and below on a high screen (`wall.ts`). The glow follows the pointer everywhere, and shadows lean away from it, but never further than they can on the original's screen: 20 units sideways, 15 up or down |
| Star map | the projection keeps its 400 units and centre, more sky left and right; panel 638 wide in the middle at the bottom |
| Loading, credits | black, centred |
| Safe areas, touch | With fingers on a small window what a mission has over the world is larger, and in a low one the panel stands in two columns: `controls.md`, 8.1. Buttons react 14 CSS pixels around their picture; pictures do not grow |

**Crisp drawing.** Pixels stay pixels. At a whole scale: nearest neighbour. At other values: enlarge to the next whole step with nearest neighbour, then reduce with averaging. The step counts from the size of the element itself, so View above 100 % makes nothing softer. Pure nearest neighbour at 2.25 makes strokes of 2 and 3 pixels and looks broken, most of all in f4. A smoother option (redrawn letters at 4x with the same outline, gradient and shadow) can come later as a graphics pack; it must keep the glyph widths.

**Mods.** Every element has a name (`panel.spells`, `messageBox`, `tooltip`, `status`). A mod hooks its layout with `layout.hook(name, ...)` and changes, adds or removes items, or adds an element with `layout.add`. A hook gets copies of our items in every tick, so it may change them in place. Pictures and tables are read from files and memory each time, so a mod changes them there.

**State the interface reads**: `tribes[player]` (people counts, mana, shaman, flags 0x80), `profiles[player]` (+0 spells, +4 buildings, +8 extra, +0xc single use, +0x10 paused, +0x14 stock: low 4 bits shots, high 4 gifts), `spell_table`, `building_types` (+2 tooltip, +0xa reward, +0x10 cursor), `messages`, `message_box_*`, `info_panels` 00895fb9, `input_lock_owners`, `game_state` +0xcd6e4 and +0xccc4a (clock), +0xccc4e (statistics). Names and offsets come from `engine/names.json`, not from this page.

## 15. Files

**PSFB** (`hfx0-0`, `hspr0-0`, `point0-0`, `f00t*`, `fenew/*.spr`, `pls*.spr`), little endian:

```
0   'PSFB'
4   u32 count
8   count times: u16 width, u16 height, u32 offset from the start of the file
rows, each ends with 0:   n > 0  n palette bytes follow
                          n < 0  skip -n pixels (transparent)
                          0      end of this row
```

`n` is a signed byte. A width or height of 0 is legal. Not covered pixels are transparent; **index 0 is a normal colour**. In `fesd*`, `felgsd*`, `fecursor`, `feboxes`, `feslider` picture 0 the bytes are table rows, not colours.

| File | Content |
| --- | --- |
| `pal0-X.dat`, `fepalN.dat` | 256 x 4 bytes: red, green, blue, unused |
| `fefadeN.dat` | 64 x 256: row, colour to colour |
| `feghostN.dat` | 256 x 256: mask byte, colour below to colour |
| `febackgN.dat` | 640 x 480 palette bytes |
| `loadlog2.dat` | 130 x 161 bytes: 0 empty, else white |
| `lang00.dat` | UTF-16, texts one after the other, each ended by 0; text 0 is a dummy |
| `credits.txt` | one byte per letter; a number is heading text 1071 + n |
| `plsdata.dat` | coded text, see `interface.md` |

HFX has 1,615 pictures, HSPR 7,953, POINT 162. `pictures.ts` reads them.

**Tables in the program:** panels and buttons (4), kinds of messages 0059caf8, menus 005d9c98 with items, star map buttons 0059dff8, cursor rows 005add60, statistics rows 005add30, topics 0059a194, window tables 005ca9b0 to 005cae90. They are part of the memory the game starts with. Read them there by name (`plan.md` 3).

## 18. Proof, tools, open points

**Drawn and measured:** panel with all tabs, hover on tab, spell, follower; box in three modes, hovered buttons, closing; tabs of all 9 kinds, falling and lying; tooltips; info panels of all kinds, also pointed at and pressed; pointers for orders, buildings, spells, blocked and too far, the middle button; box drag; statistics; encyclopaedia; pause, countdown, Call To Arms, flyby line; in-game menu with options and lists; menus 0 to 4, 6, 9 to 21; star map with level 1; loading; 1024 x 768 and 1920 x 1080.

**Only read in code or tables:** the panel of a Stone Head or Vault that rests; charge sparkle; tutorial mark; scrolling tooltips; star map tooltip, hover of holes and won levels; question line of quick save; held pictures of most buttons; network screens (left out on purpose).
