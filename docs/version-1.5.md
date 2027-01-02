# Version 1.5 of the community

What the players of the Matchmaker play with, as far as we know it. It is a program of its own, made by the PopRe development team out of the original, and not open. We take nothing from it but facts: what players see and expect, and the file that they share. None of its code, pictures and sounds is here. We look at it only to know what it does, and then do that in our own way, with what the original has.

**Marks.** [P] read from the package of build 4752. [E] its own code did it in our CPU emulator. [M] its makers say so: [features](https://www.populous3.info/features.html), [tracker](https://www.populous3.info/bugs/changelog_page.php), release notes [3776](https://thebeginning.uk/populous-enhanced-edition-v1-5-3776/) and [3930](https://thebeginning.uk/populous-enhanced-edition-v1-5-3930/), [beta 2494](https://www.popre.net/forum/beta-build-2494-+-patches-2496-2523--t11390.html). [S] players say so.

**Nobody of us has run the whole program.** What it feels like, we know only from players.

## 1. The program

- `pop3.exe` beside the original's files, 32 and 64 bit. The two cannot play against each other [M]. `pop3b.exe` is the branch for trying things [M].
- Its own package of sounds, pictures, levels, Lua scripts and a server [P].
- **Where it runs:** Windows 10 and 11, its makers say [M]. Its header wants Windows Vista or later [P]. There is a server for Linux, but no game for Linux or a Mac. Some have run it with Wine, such as by a [script for Lutris](https://lutris.net/games/install/22906/view), and older threads tell of trouble with the connection [S].
- **Its source is not public.** One of its makers has [Populous-The-Beginning-Public](https://github.com/TylerTheFox/Populous-The-Beginning-Public), which has only the parts below the game: window, keys, sound, drawing and libraries of others. It has no licence, so nothing of it may come in here.
- Up to eight players and spectators, maps up to 256 x 256, recorded matches, a list of open rooms through relay servers, a map from the host for who lacks it [M].
- 30, 60 or as many pictures as possible. Animation, camera and scrolling should keep their speed [M], but the tracker has open points: the speed of the camera depends on the pictures per second and on the resolution, and up and down drift at many pictures [M].
- Any resolution, also wide ones, with a scaling for the interface [M].
- **More pixels show more of the world,** as in the original. Its views are the unchanged file of the original, `VCONFIG0.DAT` [P]. Each resolution of the original has its own. Every wide one we tried, from 1280 x 720 to 3840 x 2160, gets the view for 640 x 400 [E], with more land drawn around it, and nothing makes it larger [P]. So the lines decide: 720 are 1.5 times as much as 480, and 1080 are 2.25 times. That is our setting View with 150 % and 225 %. What its choice "Scaling" changes we have not looked at.
- **"Enhanced Wide Screen Scaling"** is about the control panel [S]. Off, the panel is as much wider as the screen is, as in the original: 200 of 1280 pixels. On, its pixels are square: 150 of 1280. We have a setting with the same name that does the same, and it is on at first.
- **Many players of matches use 4:3** with black bars [S]. That is our setting 4:3 picture.

## 2. Camera and keys

- **Its first keys are those of the original** [P]. Camera and views too, as players say [S]. `-` goes from the normal view to the one from above, and on to the world.
- **Every key can be changed,** also for the camera, or taken away [M]. Mouse buttons are keys behind all others: left 256, right 257, middle 258, and the two at the side 259 and 260 [P].
- **Spells, buildings, the Shaman, deselect and select all have no key at first** [P].
- **Deselect single and multiple:** one and five people [M] [S]. Whom it takes first we do not know.
- **Alt + click on an own building** is the action DISMANTLE BLDG, a row of its own beside Shift + click for PERSON LEAVE BLDG [P]. Its makers called it a way to try things at first [M].
- **I** shows the ally a place, **K** writes to the own team only [P] [M].
- **A key for several actions:** all can share keys, and the page warns when there are several [M]. Who gets the press is in the next part. Players use it: turning and taking down both on the space bar [S].

**Who gets a key** (0x4d3e10) [E]. It is the rule of the original (00489470):

1. Each key has a list. An entry fits if it is for this event, going down or coming up, if Shift, Ctrl and Alt are as it wants, and if its condition holds.
2. **The first one that fits gets the press, and no other.** What stands behind an entry that always fits never works.
3. When the key comes up, the same begins again with the entries for that. So a key can do one thing going down and another coming up. **Letting go of one or five comes when the key comes up**, all other keys of a player when they go down.
4. What moves the camera is asked apart from that (0x4d3eb0), in each tick and for each entry. So W can move and cast at once, and one key can move and turn. Here Shift, Ctrl and Alt must be just as the entry says, or it says any (64). The bits for not looking at them do not count. So D can move, and turn while Ctrl is held.

A new key goes behind the others in the list (0x4d36e0) [P]. When the program reads the file it takes its internal entries out (`Flags` 4) and puts them behind all others. So the keys of a player always come before these, such as the one that ends the spinning view with the space bar.

**Conditions.** Most actions have none. The program has names for them, and looks at the tool in hand first [P]:

| `Function` | For | Holds when |
| --- | --- | --- |
| 19 | pick or visit a group, the last ones again | not in the world view, and no box is drawn |
| 22 | take a building down, send people out | nothing in hand, nobody chosen, an own building under the pointer |
| 25 | turn, place or put away a building | one is in hand |
| 29 | let go of one or five, of all, give orders | people are chosen |
| 9 | the menu | nothing else waits for an answer |
| 10 | yes, no | a question is open |
| 3, 5 | Enter on a message or a tip | it is open |
| 11 | statistics | the encyclopaedia is closed |
| 32, 33 | the space bar at the end of a flight or a level | there is one |

Loading and saving at once (64 and 66, F8 and F9) have `Flags` 2, so they only work with cheats [P].

**The beacon,** from the code of build 4752 [P]. It is for network games only, and there is room for one in 18 turns. It is an order of its own (0x94), so all games know it, but only the player and his allies get something to see:

| What | How |
| --- | --- |
| At the place | the smoke of a full hut (class 7, model 74) in the colour of the player, for 10 seconds |
| On the round map | HFX 550, a yellow exclamation mark, for 10 seconds. It blinks: 4 turns there, 4 turns gone. Up to 8 at once |
| At the bottom left, for the allies | a message tab with the same mark for 120 turns, if the place is not near what they see |
| Sound, for the allies | one of its own, 0xea |

**Actions.** All numbers and names are in [version-1.5-keys.md](version-1.5-keys.md), from the function of the program that names them (0x4ce4f0) [P]. Up to 67 they are those of the original. Then the order is the same, but some are gone: those with 93 and 95 in the original are 8 less here, 96 to 99 are 7 less, and 123 to 206 are 6 less. Its own ones are 88, 110, 215 to 220 and 226 to 264. 62 and 63 are called SPEED UP and SPEED DOWN, but are slower and faster in the original.

## 2.1 People

- **From tree to tree with Ctrl:** they put the wood down at each tree and then cut the next one [S]. In the original their hands stay full, and the next tree keeps its wood. Improved gameplay does as 1.5. Where exactly the wood lies there, and what happens with a log in place of a tree, we do not know.

## 3. The key file

`key_def.json` in the folder SAVE. Players give it to each other. JSON with four spaces and no line end behind it [E]:

- `ControlTable` with `VERSION`, `Actions`, `HoldActions` and `keyCount`, in this order.
- `Actions` has one list for each key, `value0` to `value260`. An action without a key stands in `value0`. An action can have several entries.
- `HoldActions` is for what goes on while a key is held: the camera, and the two mouse buttons.
- `keyCount` is the number of all entries.

| In an entry | Is |
| --- | --- |
| `Value` | the action |
| `ActionFlags` | 1 press, 2 held, 4 release, 8 a key |
| `KeyValue` | the key, in the numbers of Windows |
| `ShiftFlags` | as byte 6 of the [original's table](original/interface.md): 1, 2, 4 for Shift, Ctrl, Alt, 8, 16, 32 for not looking at them, 64 for any |
| `Function` | the condition |
| `Flags` | 1 also for who is locked out, 2 only with cheats, 4 stays as the program has it |
| `KeyModifier` | `ShiftFlags` as a choice on its page: 0 none, 1 Ctrl, 2 Alt, 3 Shift, 4 Ctrl+Alt, 5 Ctrl+Shift, 6 Alt+Shift, 7 all three, 8 any |

**What its code does with a file** [E]:

- **Only `VERSION` 17 counts.** The same file with 16 is thrown away, and all keys are the first ones again. Files that go around in the forum have 16. They differ only in the `Flags` of eight actions, and lack the newest actions.
- `keyCount` may be wrong.
- Entries with `Flags` 4 are thrown away, and those of the start come back in their place, behind all others.
- It does not look at what stands behind `ControlTable`.
- An entry stays in the list where it stands, also if its `KeyValue` is for another.
- If a line of an entry is missing, it refuses the file.

**Checked against it:** we gave 100 random files to its own code and asked it 15,000 times what a key does, with random conditions. `app/controls/first-fit.ts` gives the same answers. The only difference is meant: F8 and F9 load and save here without cheats, when nothing else is on them.

What we do with these files is in [controls.md](../app/docs/controls.md), 5.3.

## 4. What a host can choose

In `features.dat`, and off at first but for one [P]. These words are the makers', shortened.

| Option | What it does |
| --- | --- |
| Max Pop | 50, 100, 200, 400 or infinite people. Infinite is the standard [M] |
| Max Bldgs | 40, 80, 120, 160 or infinite buildings |
| Cap Max Mana | mana and the recharge of spells stop at 199 followers and the Shaman, "so big armies do not recharge spells faster than the original game" |
| 4x Starting Population | each wild man and each unit stands there four times, never a Shaman |
| 4x Wood | four times the wood in trees |
| Disable Pause, MP Unpause Timer | no pause, and 5 seconds of countdown after one |
| Disable Blast Glitch | no cast that saves from the fall |
| Disable Burn Glitch | no cast that stops burning |
| Disable CoR Glitch | no cast that cuts the circle of reincarnation short |
| Disable Dismantle Glitch | no more Braves by dismantling a part of a hut |
| Disable Shaman Lightning Clicks | Lightning must be aimed at the ground and follows nobody |
| Disable FW Amendment | shots of Firewarriors land where they were aimed at first |
| Enable Ubering Units | back with the bug of 1998 in which far too much damage gives somebody a huge life |
| Shaman Firestorm Burn | she burns and takes the damage, but is not thrown |
| Swarm Ignores Allies | swarms leave allies alone |
| Build Near Allies | plans may touch the land of allies |
| Wood Allies | Braves take no wood from the land of allies |
| Disable Ally Change, Hide Ally Changes | no new allies after two minutes, and no news of them |
| Tower Plans Distract Enemies | on at first: plans of towers may stand near enemies, as always |
| Disable Wild Respawn | wild people do not come back |
| Hide Minimap Enemies, Fog of War | what one sees |
| No Tree Chop, Disable Auto Wood Collection | Braves cut no trees by themselves, or look for no wood at all |
| Old Path Finding, Smart Auto Use Vehicles, Take Boat When Faster/Safer | ways |
| Hide Player Names, Tribe Colored Plans | colours in place of names, plans of others in their colour |
| Smooth Terrain | softer land |
| Bigger Maps | a map four times as large, or in the middle of a larger sea |

Which of these we want is in issue 1930.

## 5. More people than 200

The original stops at 200. 1.5 had 800 in a beta, switched off because the engine was too slow with them [M]. Today infinite is the standard [M]. We know of no number at which it ends.

## 6. To look again

A new build can have another version of the key file. Then files of ours would be thrown away, so look at each new one.

1. The package is an Inno Setup file, [build 4752](https://www.populous3.info/releases/poptb/pop3-build-4752.exe), SHA-256 `49b8266275dfacc051c0f5b6b0f8a7fe34468a0d9360d2021a0d4861b31054a2`. Its data is one LZMA stream behind `zlb\x1a`.
2. Inno has changed the targets of all calls in the programs. Undo that, or the code makes no sense.
3. In the 32-bit program the first keys are at file offset 0x153fec8 and the version at address 0x162706c. The table of keys begins at 0x4ce060, loads a file with 0x4d0ae0 and saves one with 0x4d1080. All three run in Unicorn after the start-up code, with about 60 functions of Windows as stand-ins.
4. Let it save its first file, and compare that with `firstFile()` of `app/controls/key-file.ts`. Then let it load and save files of ours.

Nothing of the package belongs in this repository.
