# `key_def.json` by hand

For players of version 1.5 who want to change their keys in the file. It is in the folder `SAVE` of the game. The numbers and names are read from the program of build 4752, and its own code that loads the file accepted the edits below in our CPU emulator. We have not played with such a file in 1.5 itself.

**The easy way:** open your file in Stonehead (Esc, Options, Controls, Open), change the keys there, save it, and put it back into `SAVE`. The rest of this page is for what Stonehead does not show, and for who likes it by hand.

## Change a key

Close the game and make a copy of the file first. Any program for plain text will do, such as Notepad. This is Blast without a key, in the list `value0`:

```json
{
    "Value": 227,
    "ActionFlags": 9,
    "KeyValue": 0,
    "ShiftFlags": 64,
    "Function": 0,
    "Flags": 0,
    "KeyModifier": 8
}
```

And this is Blast on Q, now in the list `value81`:

```json
{
    "Value": 227,
    "ActionFlags": 9,
    "KeyValue": 81,
    "ShiftFlags": 0,
    "Function": 0,
    "Flags": 0,
    "KeyModifier": 0
}
```

1. Find the entry by its `Value`, which is the number of the action. 227 is Blast.
2. Write the number of the new key into `KeyValue`. Q is 81.
3. Write what has to be held with it into `ShiftFlags` **and** `KeyModifier`, from the table below.
4. **Move the whole entry into the list of the new key.** `Actions` has one list for each key: `value81` is Q, and `value0` is for actions without a key. The game does not move it for you. Some lists have entries already, such as two for cheats in `value81`. Put yours behind the last one, and a comma between them.
5. **Test it:** open the file in Stonehead. It says if a comma is wrong or an entry is in the wrong list, and the page shows what is on which key.

The camera is easier: its entries are in `HoldActions`, and there only `KeyValue` changes.

| Held with it | `ShiftFlags` | `KeyModifier` |
| --- | --- | --- |
| nothing | 0 | 0 |
| Shift | 1 | 3 |
| Ctrl | 2 | 1 |
| Alt | 4 | 2 |
| Ctrl+Shift | 3 | 5 |
| Alt+Shift | 5 | 6 |
| Ctrl+Alt | 6 | 4 |
| all three | 7 | 7 |
| does not matter | 64 | 8 |

**What goes wrong**

- **Leave `VERSION` at 17.** With an older number the game throws all your keys away. Stonehead makes such a file new: Open, then Save.
- **Keep all seven lines of an entry.** If one is missing, the game does not take the file.
- **One key for several actions:** the game goes through the list of the key from the top, and the first action that fits at the moment gets the press. 117 (turn) fits with a building in hand, 110 (dismantle) over your own building with nobody selected, 132 to 143 (groups) outside the world view. All others always fit, so put these first. 256 and 257 (let go) work when the key comes up, so they can stand anywhere. The camera works beside everything.
- Leave `ActionFlags`, `Function` and `Flags` as they are.
- **Most letters have an action already**, for example S (92) and D (186). Yours would stand behind it and never work. Give those another key first, or put them into `value0` with `KeyValue` 0. What has 2 or 4 in `Flags` is for cheats or for the makers and does no harm.
- For a second key, copy the entry. `keyCount` need not be right.

**W, A, S, D for the camera:** in `HoldActions` set `KeyValue` of action 1 to 87, of 2 to 83, of 193 to 65 and of 194 to 68. Actions 1 and 2 stand there twice, for the arrows and for the number pad. Change one of the two. Then free S (92, statistics) and D (186, scatter).

## Numbers of the keys

Letters are those on your own keyboard. The signs are numbered for an American one, and other keyboards have some of them elsewhere.

| Key | Number |
| --- | --- |
| none | 0 |
| A to Z | 65 to 90 |
| 0 to 9 | 48 to 57 |
| 0 to 9 on the number pad | 96 to 105 |
| F1 to F12 | 112 to 123 |
| Backspace, Tab, Enter, Esc, Space | 8, 9, 13, 27, 32 |
| Page Up, Page Down, End, Home | 33, 34, 35, 36 |
| Left, Up, Right, Down | 37, 38, 39, 40 |
| Insert, Delete | 45, 46 |
| `;` `=` `,` `-` `.` `/` and the key left of 1, on an American keyboard | 186 to 192 |
| `[` `\` `]` `'` | 219 to 222 |
| Left, right, middle mouse button | 256, 257, 258 |
| The two at the side of the mouse | 259, 260 |

## Numbers of the actions

### Camera while a key is held, in `HoldActions`

| Number | Its name | First key | What it is |
| --- | --- | --- | --- |
| 1 | CAM ADJUST MOVE FORWARD | `Up` or `Num 8` | forward |
| 2 | CAM ADJUST MOVE BACK | `Down` or `Num 2` | back |
| 3 | CAM ADJUST MOVE LEFT | `Delete` | left, turns with Ctrl |
| 4 | CAM ADJUST MOVE RIGHT | `PgDn` | right, turns with Ctrl |
| 5 | ROTATE LEFT | `Left` | turn left, moves with Ctrl |
| 6 | ROTATE RIGHT | `Right` | turn right, moves with Ctrl |
| 193 | MOVE LEFT ALWAYS | `Num 4` | left |
| 194 | MOVE RIGHT ALWAYS | `Num 6` | right |
| 195 | TURN LEFT ALWAYS | `Num 7` | turn left |
| 196 | TURN RIGHT ALWAYS | `Num 9` | turn right |

### Camera

| Number | Its name | First key | What it is |
| --- | --- | --- | --- |
| 21 | TOGGLE VIEW | `Enter` | normal view, from above, world |
| 191 | TOGGLE VIEW DIRECT | `Shift+Enter` or `Ctrl+Enter` | world view at once |
| 42 | VIEW ZOOM IN | `=` | nearer |
| 43 | VIEW ZOOM OUT | `-` | farther |
| 168 | REORIENT VIEW | `Num 0` | look north |
| 85 | ZOOM TO SHAMAN | `.` | to the Shaman |
| 144 | REINCARN SITE | `H` | to the circle of reincarnation |
| 89 | COMMAND TRACKING | `'` | follow |
| 90 | TRACKING ON ANGEL | `Shift+'` |  |
| 34 | GOTO MAP MARKER 1 | `Z` |  |
| 35 | GOTO MAP MARKER 2 | `X` |  |
| 36 | GOTO MAP MARKER 3 | `C` |  |
| 37 | GOTO MAP MARKER 4 | `V` |  |
| 30 | SET MAP MARKER 1 | `Shift+Z` |  |
| 31 | SET MAP MARKER 2 | `Shift+X` |  |
| 32 | SET MAP MARKER 3 | `Shift+C` |  |
| 33 | SET MAP MARKER 4 | `Shift+V` |  |

### People

| Number | Its name | First key | What it is |
| --- | --- | --- | --- |
| 258 | SELECT ALL FOLLOWERS |  |  |
| 259 | SELECT ALL IDLE |  |  |
| 260 | SELECT ALL BRAVES |  |  |
| 261 | SELECT ALL WARRIORS |  |  |
| 262 | SELECT ALL PREACHERS |  |  |
| 263 | SELECT ALL FIREWARRIORS |  |  |
| 264 | SELECT ALL SPIES |  |  |
| 247 | SHAMAN SELECT |  | the Shaman |
| 256 | DESELECT SINGLE |  | let one go |
| 257 | DESELECT MULTIPLE |  | let five go |
| 146 | RESELECT LAST GROUP | `Shift+Backspace` | the last ones again |
| 145 | SEL LG MODE | `L` | only people nearby |
| 174 | TOGGLE AUTO DESELECT | `Shift+L` | people stay selected |
| 185 | CALL TO ARMS | `B` | call to arms |
| 186 | SCATTER SELECTED | `D` | scatter |
| 187 | GUARD SHAMAN TOGGLE | `G` | guard the Shaman |
| 91 | RELEASE GUARDING PEOPLE | `N` | end guarding |

### Groups

| Number | Its name | First key | What it is |
| --- | --- | --- | --- |
| 126 | ASSIGN PEOPLE TO GROUP 1 | `Shift+1` |  |
| 127 | ASSIGN PEOPLE TO GROUP 2 | `Shift+2` |  |
| 128 | ASSIGN PEOPLE TO GROUP 3 | `Shift+3` |  |
| 129 | ASSIGN PEOPLE TO GROUP 4 | `Shift+4` |  |
| 130 | ASSIGN PEOPLE TO GROUP 5 | `Shift+5` |  |
| 131 | ASSIGN PEOPLE TO GROUP 6 | `Shift+6` |  |
| 132 | SELECT PEOPLE IN GROUP 1 | `1` |  |
| 133 | SELECT PEOPLE IN GROUP 2 | `2` |  |
| 134 | SELECT PEOPLE IN GROUP 3 | `3` |  |
| 135 | SELECT PEOPLE IN GROUP 4 | `4` |  |
| 136 | SELECT PEOPLE IN GROUP 5 | `5` |  |
| 137 | SELECT PEOPLE IN GROUP 6 | `6` |  |
| 138 | ZOOM TO PEOPLE IN GROUP 1 | `Alt+1` |  |
| 139 | ZOOM TO PEOPLE IN GROUP 2 | `Alt+2` |  |
| 140 | ZOOM TO PEOPLE IN GROUP 3 | `Alt+3` |  |
| 141 | ZOOM TO PEOPLE IN GROUP 4 | `Alt+4` |  |
| 142 | ZOOM TO PEOPLE IN GROUP 5 | `Alt+5` |  |
| 143 | ZOOM TO PEOPLE IN GROUP 6 | `Alt+6` |  |

### Spells

| Number | Its name | First key | What it is |
| --- | --- | --- | --- |
| 227 | BLAST |  |  |
| 228 | LIGHTNING BOLT |  |  |
| 229 | WHIRLWIND |  |  |
| 230 | INSECT PLAGUE |  |  |
| 231 | INVISIBILITY |  |  |
| 232 | HYPNOTISM |  |  |
| 233 | FIRESTORM |  |  |
| 234 | GHOST ARMY |  |  |
| 235 | EROSION |  |  |
| 236 | SWAMP |  |  |
| 237 | LAND BRIDGE |  |  |
| 238 | ANGEL OF DEATH |  |  |
| 239 | EARTHQUAKE |  |  |
| 240 | FLATTEN |  |  |
| 241 | VOLCANO |  |  |
| 242 | CONVERT WILD |  |  |
| 243 | ARMAGEDDON |  |  |
| 244 | SHIELD |  |  |
| 245 | BLOODLUST |  |  |
| 246 | TELEPORT |  |  |

### Buildings

| Number | Its name | First key | What it is |
| --- | --- | --- | --- |
| 248 | SELECT HUT |  |  |
| 249 | SELECT TOWER |  |  |
| 250 | SELECT TEMPLE |  |  |
| 251 | SELECT SPY TRAIN |  |  |
| 252 | SELECT WAR TRAIN |  |  |
| 253 | SELECT FW TRAIN |  |  |
| 254 | SELECT BOAT HOUSE |  |  |
| 255 | SELECT BALLOON HOUSE |  |  |
| 117 | ROTATE BUILDING MARKER | `Space` | turn the plan |
| 110 | DISMANTLE BLDG | `Alt+left click` | dismantle |
| 109 | PERSON LEAVE BLDG | `Shift+left click` | send people out of a building |
| 111 | PERSON LEAVE VEHICLE | Shift+left click (let go) | send people out of a vehicle |

### Game

| Number | Its name | First key | What it is |
| --- | --- | --- | --- |
| 15 | PAUSE | `P` |  |
| 87 | CHAT MESSAGE | `M` | chat |
| 88 | TEAM MESSAGE | `K` | chat with the own team |
| 92 | TOGGLE LEVEL STATISTICS | `S` | statistics |
| 215 | CREATE BEACON | `I` | show allies a place |
| 225 | HIGHLIGHT ENEMIES ON | `O` |  |
| 169 | DISPLAY LAST DIALOG | `Backspace` | the last message again |
| 198 | GO PANEL SPELL | `Home` |  |
| 199 | GO PANEL BUILDING | `Insert` |  |
| 200 | GO PANEL PEOPLE | `PgUp` |  |
| 64 | QUICK LOAD | `F8` |  |
| 66 | QUICK SAVE | `F9` |  |
| 62 | SPEED UP | `Shift+-` | slower in the original, so its name seems to be the wrong one |
| 63 | SPEED DOWN | `Shift+=` | faster in the original |
| 22 | TOGGLE ENCYCLOPAEDIA | `F1` |  |
| 19 | TOGGLE PANEL | `F10` |  |
| 218 | TOGGLE FULLSCREEN | `Alt+Enter` |  |
| 226 | SCREENSHOT | `Alt+C` |  |
| 216 | QUIT GAME | `Alt+F4` |  |
| 149 | LEAVE GAME | `Esc` |  |
| 150 | CONFIRM YES | `Enter` or `Y` |  |
| 151 | CONFIRM NO | `N` or `Esc` |  |

### Mouse. Better left alone

| Number | Its name | First key | What it is |
| --- | --- | --- | --- |
| 103 | START DRAG SELECT | `left click` |  |
| 104 | START DRAG SELECT MOD | `Ctrl+left click` |  |
| 106 | STOP DRAG SELECT | left click (let go) |  |
| 107 | THING INFO DISPLAY | `right click` |  |
| 108 | THING INFO DISPLAY OFF | right click (let go) |  |
| 112 | SELECT ALL IN VEHICLE | left click (let go) |  |
| 120 | COMMAND ONCE | left click (let go) |  |
| 121 | COMMAND CONTINUE | Ctrl+left click (let go) |  |
| 125 | CANCEL COMMANDS | right click (let go) or `Esc` |  |
| 99 | CAST SPELL | left click (let go) |  |
| 100 | CAST SPELL CONTINUE | Ctrl+left click (let go) |  |
| 101 | CANCEL SPELL MODE | right click (let go) or `Esc` |  |
| 102 | GOTO CAST POINT | left click (let go) |  |
| 113 | PLACE BLDG MARKER | left click (let go) |  |
| 114 | PLACE BLDG MARKER CONT | Ctrl+left click (let go) or Alt+left click (let go) |  |
| 115 | REMOVE BUILDING MARKER | Shift+right click (let go) |  |
| 116 | REMOVE GUARD POST | Shift+right click (let go) |  |
| 118 | DISCARD BLDG MARKER | right click (let go) or `Esc` |  |
| 147 | ENTER MOUSE NAV MODE | `middle click` |  |
| 148 | LEAVE MOUSE NAV MODE | middle click (let go) |  |
| 153 | GOTO CURSOR | `middle click` |  |

### All others

Messages, cheats, and tools of the makers. We have not tried them. 221 to 224 and 265 to 267 have no name in the program. The wheel has no number that we know of.

7 MOVE FORWARD FAST, 8 MOVE BACKWARD FAST, 9 MOVE LEFT FAST, 10 MOVE RIGHT FAST, 11 TURN LEFT FAST, 12 TURN RIGHT FAST, 13 CHANGE RES UP, 14 CHANGE RES DOWN, 16 PAUSE STEP, 17 RDEMO EDITOR, 18 RDEMO TEST, 20 TOGGLE AUTO SAVE, 23 TOGGLE TOTD, 24 TOGGLE MOUSE TRACK, 25 TOGGLE LANG TEST, 26 TOGGLE POLYDRAW TEST, 27 TOGGLE OBJEDIT, 28 TOGGLE GAMUT, 29 TOGGLE EDITOR, 38 SET VIEW 1, 39 SET VIEW 2, 40 SET VIEW 3, 41 SET VIEW 4, 44 INC SCREEN SIZE, 45 DEC SCREEN SIZE, 46 SHADE BACK 1, 47 SHADE FORWARD 1, 48 SHADE BACK 2, 49 SHADE FORWARD 2, 50 SPR HEIGHT DOWN FAR, 51 SPR HEIGHT UP FAR, 52 SPR HEIGHT DOWN NEAR, 53 SPR HEIGHT UP NEAR, 54 FADE START UP, 55 FADE START DOWN, 56 FADE GRAD UP, 57 FADE GRAD DOWN, 58 WATER HL START UP, 59 WATER HL START DOWN, 60 WATER HL GRAD UP, 61 WATER HL GRAD DOWN, 65 QUICK LOAD AUTO, 67 QUICK SAVE AUTO, 68 CANCEL, 69 DISMISS TOTD, 70 ENTER OPTIONS MODE, 71 ENTER CHEAT MODE, 72 LEAVE CHEAT MODE, 73 TURN ON CHEATS, 74 CHEAT MORE MANA, 75 CHEAT MAX MANA, 76 CHEAT FREE SPELLS, 77 CHEAT ALL SPELLS, 78 CHEAT ALL BUILDINGS, 79 UPDATE TEXTURES, 80 RESET VIEW, 81 ALTERNATIVE COMMAND, 82 STOP SWIRLY EFFECT, 83 ACCEPT LEVEL COMPLETE, 84 PURIFY LAND, 86 CAMERA ADJUST, 93 SHOW LIFE BARS ON, 94 SHOW LIFE BARS OFF, 95 DIALOG CLICK, 96 RAISE LAND START, 97 RAISE LAND, 98 LOWER LAND, 105 PROCESS DRAG SELECT, 119 SELECT SINGLE PERSON, 122 COMMAND ACCEPT, 123 START COMMAND DRAG, 124 STOP COMMAND DRAG, 152 TOGGLE VERSION INFO, 154 ENTER CAM ADJUST MODE, 155 LEAVE CAM ADJUST MODE, 156 ENTER CAM ADJUST MODE SP, 157 LEAVE CAM ADJUST MODE SP, 158 CAM ADJUST UP, 159 CAM ADJUST DOWN, 160 CAM ADJUST LEFT, 161 CAM ADJUST RIGHT, 162 CAM ADJUST LEFT BIG, 163 CAM ADJUST RIGHT BIG, 164 CAM ADJUST RESET, 165 CAM ADJUST SAVE, 166 RAISE LOWER MODE ON, 167 RAISE LOWER MODE OFF, 170 DISMISS DIALOG, 171 TOGGLE KEY DEFINE TEST, 172 DECONSTRUCT BLDG, 173 REMOVE SWAMP, 175 COMMAND ONCE STAY SEL, 176 COMMAND CONTINUE STAY SEL, 177 SHOW CMD GROUPS ON, 178 SHOW CMD GROUPS OFF, 179 CANCEL HELP MODE, 180 OPEN FILOFAX, 181 GUI SPECIAL1 MODE ON, 182 GUI SPECIAL1 MODE OFF, 183 GUI SPECIAL2 MODE ON, 184 GUI SPECIAL2 MODE OFF, 188 LSME LOWER LAND, 189 LSME RAISE LAND, 190 LSME CAST SPELL, 192 NET REC DISP OFF, 197 REFRESH PALETTE, 201 CHANGE PLAYER, 202 NET RESYNC, 203 ENTER CREATE THING MENU, 204 LEAVE MENU, 205 MENU UP, 206 MENU DOWN, 207 MENU LEFT, 208 MENU RIGHT, 209 ENTER THING COUNT MENU, 210 ENTER THING OWNER MENU, 211 CREATE THING, 212 ENTER DEBUG OPT MENU, 213 ENTER PLAYER SWITCH MENU, 214 TOGGLE CAMERA LOCK, 217 ENTER DEBUG COLORS MENU, 219 THING DEBUG, 220 REPORT BUG.
