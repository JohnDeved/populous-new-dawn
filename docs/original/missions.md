# Missions: level files, scripts, goals, campaign order, tutorial, demos

How the original (`d3dpoptb.exe`) sets up and runs a mission. Addresses are functions unless noted. `state+0x..` is an offset in the state block at 0089d178. A turn is one simulation turn, 12 per second. Tribes: 0 Blue (player), 1 Dakini, 2 Chumara, 3 Matak, -1 wild or nobody. Cells are packed `y << 8 | x`, bytes even; coordinates below are such bytes. What the computer player does with script requests is in [computer](computer.md).

## How it works as a whole

1. A mission is five kinds of files: `levl2NNN.hdr` (settings), `levl2NNN.dat` (land and objects), and per computer tribe `cpscrNNN.dat` (script) and `cpatrNNN.dat` (its known spells and buildings). `levl2NNN.ver` byte 0 is the version, 11 in all shipped levels; below 10 only heights are read.
2. Objects are created from the file. Objects linked to a trigger are parked as templates, not removed.
3. Every turn each living computer tribe runs its whole script from the start. The script steers the computer player **and** all mission logic: messages, flybys, timers, faults, special wins. Blue has no script.
4. Every 16 turns `process_outcome` 00418e30 checks who is out of people. That, or a flag set by a script, decides the mission.
5. A win is stored in the campaign record and unlocks the next level on the star map.

Two start paths exist. The campaign uses `start_campaign_level` 004858f0. The single-level menu uses 00410d00, sets flag 1 of `game_flags`, never unlocks anything and lacks the two bonus spells below. `tests/original/original.py` starts missions through 00410d00. The tutorial uses 004b1e10.

## Files

### levl2NNN.hdr, 616 bytes, loaded to 0089b741

| Offset | Meaning |
| --- | --- |
| 0x00, 0x04 | u32 spells, u32 buildings Blue knows (bit = model number). High bits are junk |
| 0x14 | 32 bytes, always zeroed after loading (they overlay the stock bytes) |
| 0x34 | u16 vehicles Blue knows |
| 0x38 | 32 characters: editor name, not shown |
| 0x58 | number of tribes, 2 to 4. Tribes without objects are allowed |
| 0x59 | 3 bytes: script and attribute file number of tribes 1, 2, 3 |
| 0x5c | 4 bytes: who tribe n is allied with (bit per tribe). A tribe always counts as its own ally, even when the bit is 0 (levels 6, 10) |
| 0x60, 0x61 | landscape bank, object bank |
| 0x62 | flags: 1 fog of war (missions 9, 18); 2 Blue has no Shaman and casts from anywhere (mission 25, tribe flag 0x80000); 8 "final battle" start, network only |
| 0x64 | 256 u16 cells: the **markers** that scripts refer to by index |
| 0x264, 0x266 | start cell and angle of the opening camera, 0 = use the Shaman. Set in 3, 5, 79; angle only in 21 |

The 14 dwords at 0x00 are Blue's profile record (`state+0xc3592`, 4 records of 56 bytes, one per tribe). `cpatr` bytes 0x50 to 0x87 fill the record of a computer tribe; its first 48 bytes are wiped by the loader. At level start 0042ca00 copies the header over Blue's record, gives every tribe building 17 and takes away all spells of type 0 and 2 (Burn, Armageddon, Bloodlust, Teleport). So **nothing Blue learned in an earlier mission carries over**; the header lists it again.

### levl2NNN.dat, 192137 bytes, read by 00484a10

| Bytes | Content |
| --- | --- |
| 0x8000 | 128 x 128 heights, i16, row = y |
| 2 x 0x4000 | read and thrown away |
| 0x4000 | non-zero sets cell flag 4 (only missions 2 and 79 use it) |
| 0x40 | 4 records of 16: two u16 to tribe+0x8a1. Always 1,1 2,2 3,3 4,4 in campaign levels |
| 3 | sun values, only the third is used (32 or 64) |
| 2000 x 55 | object records |
| 0x96 | read and ignored, always 0 |

Object record: +0 model, +1 class (0 = empty), +2 tribe (i8), +3 x, +5 y (u16), +7 class data. Rules while loading, in file order:

- A record whose tribe number is not below the header's tribe count is skipped.
- Class 6 model 6 (trigger) and class 7 model 81 always belong to tribe 0.
- Skipped after counting: class 9, class 6 model 9, class 7 model 83 (and class 3 in network games).
- Buildings: angle = i32 at +7, turned into a quarter 0 to 3. Scenery: angle u16 at +10.
- Effects (class 7) have a second point: x = low 16 bits of the i32 at +7, y = the same at +11. Only two models use it. Land Bridge (24) runs from the record's own place to that point (missions 2, 5, 6, 9, 79), wherever the worshippers or the Shaman are. For Lightning (17) it is always the record's own cell.
- A gift with permanent reward makes a **second object** at once: class 6 model 10, tribe -1, the picture that floats above the Vault. On its first visit it makes a third one, the glow (class 6 model 8). Leaving them out shifts all later object numbers.
- Effect 89 is visited at the end of loading, before turn 1. Only mission 10 has it, see there.
- Each person draws the game random number once after creation, for +0x87. The Shaman's cell becomes the tribe's home cell.
- A tribe with **no record at all** gets `defeat_timer` 97. That is how missions 2, 3, 4, 6, 7, 9, 10, 11, 13 and 15 have tribe holes that are neither played nor counted as beaten.
- `levlspc2.dat` and `objectiv.dat`: see Bonus knowledge. `constant.dat`: balance values. `levels/complete.txt` (1 to 25) is read into the star map entries; no use of it was found.

### Triggers (class 6 model 6): worship sites and hidden switches

Data in the record: +7 type, +8 radius in cells, +9 chance (1 in n, 0 = sure), +10 uses, +11 wanted people (type 1: turns, type 2: tribe), +13 ten links (1-based record numbers), +33 work, +35 starts off, +36 results belong to the worshippers' tribe, +37 extra work. Missions 1 to 25 and the tutorial always have chance 0 and starts off 0.

| Type | Fires when |
| --- | --- |
| 0 | people of any tribe worship. Totem Pole, Stone Head |
| 1 / 2 | n turns passed / tribe n is out (mission 18: the Dakini) |
| 3 | as 0 but only Shamans count, and it fires 50 turns after the work is done. Obelisk |
| 4 | Blue's Shaman has been inside long enough. Vault of Knowledge. The trigger only counts; `step_vault_task` 0043c7a0 fires it, see below. The loader (004866a0) also turns a type 3 with a permanent reward into this and its head into a Vault, but no shipped level has one |
| 5 | as 3 with other looks and no delay (mission 5 Angel site) |

- `step_trigger` 004fb270 counts every 4 turns (by the trigger's own counter). Only the tribe with most people there counts, at most `wanted`. Progress per visit is `w*w / (w - n + 1)^2` in whole numbers; needed is `work * w*w`. A full crew needs `4 * work` turns, one person short makes it 4 times slower.
- With nobody there, progress falls by `w*w` per visit, as fast as a full crew builds it up.
- A Vault goes up and down by 1 per visit, so it is full after `4 * work` turns. Then the statue opens for 40 turns, the Shaman walks up to it, 24 turns pass, and only then does the trigger fire.
- `work` 0 means: fires as soon as anybody except wild people stands in the radius, worshipping or not (mission 9, cell 246,150).
- Firing clones each linked template in link order and gives it its first step at once. A linked object of model 2 is skipped while another object of the same class and model is in its cell, but the use is spent. That is meant for gifts, but the test (`model_may_share_cell` 004f0d20) looks only at the model, so it also holds back a Brave or a building of model 2. Model 6 is tested too; a nested trigger is made anyway. After the last use the templates (unless another trigger uses them) and the trigger are deleted. Uses 0 = endless.
- `extra work / 4` is added once, after the first use. 0 in the file means the default 768, so +192.
- Triggers with silly numbers (11 to 31 wanted) and no head are switches for script command 1151.
- A gift (class 6 model 2) has category (2 building, 6 mana, 11 spell), model and mode. Mode 1 teaches for the level and adds one shot, mode 3 gives a single use. +10 is 1 in every gift and means: **nobody picks it up**. The tribe that worked the trigger gets it 82 turns after the trigger fired, wherever its people are (seen in the running original). With 0 it would lie there until a person with order 29 (fetch a gift) stands in its cell; walking over it is not enough.
- The 82 turns are the rule of the simulation. With a screen, Blue gets **spells and mana** earlier, when the flying picture reaches the panel. Buildings always take 82. See [spells](spells.md), also for which people count and where they must stand.

### cpscrNNN.dat

| Offset | Content |
| --- | --- |
| 0 | 4096 u16 code words. Word 0 is the version, 12 |
| 0x2000 | 512 fields of 8 bytes: i32 kind, i32 value. Kind 0 constant, 1 variable, 2 game value |
| 0x3000 | 64 i32 variables, 0 in all files |
| 0x3100 | pointer to the fields, code position (filled by the program) |

Loaded to 009608ba, 0x3108 bytes per tribe, tribe 1 first. Short files (081, 099) leave old memory behind them. A missing file gives an empty script.

## Script language

| Word | Meaning |
| --- | --- |
| 1003, 1004, 1019 | begin block, end block, end of script |
| 1000 cond block [1001 block] 1002 | if, else, end if. An end if is required |
| 1005 field [field] block | EVERY mask, offset |
| 1006 command arguments | DO |
| 1007, 1008, 1009 a b | a = b, a += b, a -= b |
| 1025, 1026 a b c | a = b * c, a = b / c (0 when c is 0) |
| 1012 to 1017 | > < == != >= <=, signed |
| 1020, 1021 | and, or. **Both** sides are always read |
| 1022, 1023 | on, off as a bare argument |

- EVERY runs when `mask & (turn + tribe + offset) == 0`. The mask is the raw value of its field. So the tribes run the same block one turn apart, higher tribe first.
- All mission scripts have one top block: `if turn == 0 { set-up } else { ... }`. The set-up runs in the first turn, before `turn` becomes 1.
- Destinations may be a variable or an attribute (values 1000 to 1047, stored as bytes). Query commands write to `variable[value of the field]`, whatever its kind.
- Arguments are field numbers, except on/off and these bare words: 1118 to 1121 tribe 0 to 3, 1058 wild people, 1070 to 1072 target marker, building, Shaman, 1078 to 1080 by land, boat, balloon, 1087, 1088, 1099, 1100, 1104, 1105.
- **Original bug:** 0048c620 clears the wrong memory at level start: the variables of tribes 2 and 3 and then 256 bytes at state+0xcfa5a, not those of tribe 1. The scripts do not notice, but **path finding does**: those bytes are part of the second walk map (gentle slopes, tried before the normal one) and were filled just before. In every mission the 2048 quarter cells in reading order from (x 192, y 8) to (x 191, y 16) count as blocked in that map until the ground near them changes. Classic mode must copy this.
- Command 1221 on stops the script of that tribe for good, with all mission logic in it.

### Game values (kind 2), `script_read_value` 0048f350

| Value | Meaning |
| --- | --- |
| 0 | turn |
| 1; 2 to 5 | people of the own tribe; of tribe 0 to 3 |
| 6 | own people killed by Blue |
| 1000 to 1047 | the 48 attributes |
| 1048 | own mana |
| 1049 to 1064; 1065; 1242 | mana cost of spell value - 1048 (Burn to Volcano); of Armageddon; of Shield |
| 1066 to 1081; 1082 + 16t | own finished buildings, model 1 to 16; of tribe t. Right after command 1136: unfinished ones too, for one read |
| 1146 to 1151; 1152 + 6t | own people, model 2 to 7; of tribe t |
| 1176 to 1179; 1180 to 1183 | tribe n's people I killed; my people tribe n killed |
| 1184 to 1199 | spell numbers 1 to 16. 1200 Armageddon, 1243 Shield, 1244 Convert, 1245 Teleport, 1246 Bloodlust |
| 1201 to 1206; 1207 to 1214 | person models 2 to 7; building models 1 to 8 |
| 1215; 1216 to 1221 | 0 (a gap: building 9 is missing); buildings 10, 11, 13, 14, 15, 16 |
| 1222 to 1224 / 1225 | 0 / 999 = any |
| 1226 | own **free** boats (004f2340): parked and able to take people, or at home; not reserved by a task; empty or with an idle driver whom no task holds |
| 1227; 1228 + 2t | own balloons; boats of tribe t, then balloons: all of vehicle model 1 and of model 3 |
| 1236 | free computer task slots |
| 1237 | random 0 to 99, draws the game random number |
| 1238 | value of 004f3350 (see [computer](computer.md)) |
| 1239 to 1241 | camera angle, x, y |

### Commands of `run_script_command` 0048cc60 that carry mission logic

`m` marker number, `x y` cell bytes, `v` result variable, `T` tribe, `r` radius in cells (square).

| Command | Effect |
| --- | --- |
| 1068 T m r v | people in the cells around a marker (most people inside buildings are in no cell) |
| 1194 T m r v | is a Shaman there |
| 1076 T spell v; 1077 T spell v | times cast; one-shot uses held |
| 1085 m v | ground height at a marker |
| 1098 1099/1100 model v | does the own tribe know a spell / a building |
| 1106 model x y T r v | first finished building of that model of tribe T within r cells: (dx + dy) / 2 with **signs**, else 0. So it can be negative, and a building with dx = -dy reads as "none" |
| 1131 x y v | uses left of the trigger in a cell. **0 also when there is none** |
| 1167 T v; 1168 T v; 1192 T v; 1135 v | people of T converted by enemies so far; people being preached at; Angels; own Shaman free for an attack |
| 1202 v; 1223 v | countdown ran out; a Prison exists |
| 1151 m; 1171 x y | fire the trigger at a marker now; delete the trigger in a cell |
| 1199 x y r; 1216 x y r | delete effects 66, 75, 79, 85; delete **all** people |
| 1115 spell T; 1138 T n | one shot of a spell; mana |
| 1144 T what; 1163 T what | teach / take away a spell or building, chosen by the *value number* above. Of the buildings only 1 to 8, 13 and 15 work |
| 1164 off; 1193 | own Shaman / Blue's Shaman does not reincarnate |
| 1169; 1170 | **Blue loses; Blue wins**, at the next check |
| 1200 s; 1201 | start countdown in seconds; stop it. One counter for the level |
| 1222 off | script messages, 1111 to 1114, 1132, 1153 and 1154 do nothing from now on (0089c669 bit 0x01000000). Flybys still run. Missions 5 and 10 use it for the ending |
| 1112; 1113 | lock and unlock player input |
| 1174 n | opening message n; table 005ae310 maps n to the language text |
| 1175, 1176 n; 1177 n x y angle | message; message that jumps to a place |
| 1178 to 1187, 1189, 1218 | change the newest message: place, life, flags, tag. 1187 opens it by itself. Flags (see [interface](interface.md)): 1180 0x200, 1181 0x400, 1182 0x800, 1183 0x1000, 1184 0x100, 1185 0x4000, 1186 0x2000, 1189 0x100000 |
| 1217; 1219 v; 1220 n | let the messages expire 3 turns apart in random order (`cosmetic_random`), the newest last; tag of the newest; remove all with tag n |
| 1111 x y angle; 1114 n | move the camera; message box, which stops the simulation |
| 1190 x y r | wild people there are never used up by births |
| 1196 n | defence radius |
| 1197 | people this tribe converted by preaching vanish when they enter a building (mission 3, Chumara) |
| 1198 | each own Tower held by a Warrior with an enemy in range sends all own people around it to attack |
| 1204 off | no shoving in fights, whole level (mission 1) |
| 1221 on | last stand: script and computer player stop, everybody attacks Blue's Shaman, or without her a building, a person or their own start place. At the start people (not the Shaman) leave their vehicles, ghosts vanish, Spies lose their disguise, hypnotised people have only 8 to 71 x 8 turns left, and a dead Shaman does not come back (0041ca10). The order itself: [orders](orders.md) |
| 1129 v; 1130 x y r v | not 0 once a ghost has entered a fight, never cleared; guarded places in the square (helpers of order 11, not guard posts) |
| 1132 m; 1155 v; 1156 v; 1160 v | always for **Blue**, whatever tribe runs the script: her Shaman walks to a marker; open building plans; people in huts; builders |
| 1133 angle; 1134 speed | the camera follows Blue's Shaman at a fixed angle; and turns steadily. 0 ends it |
| 1162 T | the tribe this one strikes with Lightning ([computer](computer.md)) |
| 1191 v x y | 1 if a sermon has caught a Blue person, and his cell. Without one x and y keep their value |
| 1195 x y kind time | tooltip fixed to a place: kind 0 stone head, 1 building in the cell |
| 1139 to 1161 | tutorial queries, panel and highlight; see the table in 0048cc60. 1145, 1149, 1150 and 1157 read bits that the interface sets in Blue's tribe flags (0x400, 0x800, 0x1000, 0x2000), but no shipped script asks |

Attack, guard, building, spell and training commands (1028 to 1110, 1117, 1122 to 1128, 1165, 1166, 1172, 1173) are in [computer](computer.md). No script of missions 1 to 25 or the tutorial uses 1040 to 1042, 1049 to 1051, 1065, 1075, 1083, 1089, 1090, 1107, 1114, 1116, 1124, 1126, 1128 to 1130, 1133, 1134, 1137, 1145 to 1150, 1152 to 1154, 1157, 1158, 1161, 1162, 1167, 1175, 1178, 1181 to 1186, 1188, 1189, 1191, 1194, 1195, 1203, 1207, 1212, 1215, 1218 to 1220.

### Flyby

1205 clear, 1209 x y start length (position), 1210 angle (0 to 2047), 1211 zoom %, 1212 look at a cell, 1213 tooltip, 1215 message box, 1214 end view, 1208 may be skipped, 1206 go. At most 32 events, sorted by start.

- `start` and `length` are tenths of a second. The first 6 frames measure the frame rate, clamp it to 8 to 24 and turn all times into **frames**. 00449320 then runs once per drawn frame, so it slows down or speeds up with drawing.
- Each track speeds up, cruises and brakes; positions take the short way around the world. Input is locked (mask 0x40) and released as soon as the last events have started and the camera is near the end point.
- Skipping blends to the end view in 2 seconds (3 when the measured rate is below 11).

## Winning and losing (`process_outcome` 00418e30)

Tested when `turn & 15 == 0`, first on turn 32, in this order:

1. Each running `defeat_timer` (1 to 95) grows by 16. A tribe counts as alive, and its script keeps running, until it is above 96: 96 more turns.
2. Blue already beaten: nothing. Blue has no people, or flag 0x20000 is set: all remaining Blue people are killed, Blue is beaten, 0089c661 gets 0x4000000 (lost).
3. Every other tribe with timer 0 and no people is beaten: timer 1, `defeat_tribe` 0041b8b0 condemns its buildings and removes its ghosts, Blue gets one "tribe destroyed" whoever did it.
4. All beaten, or flag 0x40000: 0x2000000 (won), Blue's people cheer (state 41), the campaign record is written. This repeats every 16 turns, the cheering only starts once.

- **Buildings do not matter**, only people. A dead Shaman does not lose a mission by herself.
- **The statue in Mission 5 can decide the game between checks.** When one of its Angels strikes a Shaman, `angel_strike_person` (004e0a30) sets bit 0x80000000 of `flags4`. As the Shaman dies, `step_dying_person` (004d5cf0) calls `set_player_result` (0041c9b0) directly. Blue wins if the victim is the Dakini Shaman and loses if she is Blue. The script has a separate win for a dead Dakini Shaman while Blue has an Angel.
- A loss is tested before a win. Both flags in one interval: loss.
- Most scripts end a tribe with a last stand: checked every 32 or 64 turns, fewer than 8 people, more than 10 (or 5) killed by Blue and, from mission 6 on, usually no hut left. Missions 1 and 2 only guard their Shaman instead.

### Bonus knowledge (`check_level_objectives` 004e4f40)

Easy to miss. Right after the outcome check, three objectives per level (`levlspc2.dat` +0x40, 24 bytes per level: three times {objective, 1 spell / 2 building / 3 vehicle, model, 0}, then the level number) are tested against `objectiv.dat` (16 bytes: type, value, ...). The campaign only uses objectives 0, 1, 2 = Dakini, Chumara, Matak have no people. **Wiping out a tribe teaches Blue its knowledge for the rest of the level**, even without the Vault. Seen in the running original in missions 1, 6 and 11. Never in the tutorial. It only matters where another enemy is left:

| Mission | Dakini | Chumara | Matak |
| --- | --- | --- | --- |
| 6 | | Convert | Land Bridge |
| 11 | | Hypnotise | Swamp |
| 12 | Tornado | Spy Hut | Erode |
| 13 | | Balloon and Balloon Hut | Earthquake |
| 14 | Firestorm | Shield | Flatten |

## Campaign order (`unlock_next_levels` 00412960)

- 1 to 15 in a row. Winning 15 opens 16, 17, 18 and 19 together. 16 and 17 won opens 20; 18 and 19 won opens 21. 20 and 21 won opens 22, then 23, 24, 25. The outro film follows 24, not 25.
- Won 20 (Angel Vault): missions 18, 19 and 21 start with Angel. Won 21 (Volcano Vault): 16, 17 and 20 start with Volcano. `start_campaign_level` adds these bits to the header.
- Campaign record at 0089a3a9: Blue's profile (56 bytes, saved but always replaced), then from +0x58 on 164 bytes per level, 30 levels: +8 flags (1 won, 4 open, 0x200 << n objective n done), +0xc attributes, +0xa0 alliances. +0x1396 is the current level index.

## Missions

Vault = permanent reward. Heads give single uses, `n x` = uses. All missions are also won by removing every enemy.

| No. | Title, enemies (script) | Rewards | Special rules in the scripts |
| ---: | --- | --- | --- |
| 1 | The Journey Begins, 1 (10) | Vault Warrior Hut; 4x Lightning; endless Land Bridge | Input is locked until turn 71. Every 32 turns: land at any of markers 35-40 and at any of 25-29 removes the Land Bridge head. Command 1151 for marker 41 finds no trigger. Dakini Shaman stays dead. |
| 2 | Night Falls, 3 (74) | Vault Swarm; Totem Land Bridge effect; 3x Tornado | Matak Shaman stays dead. Towers answer once when Blue is near marker 0. |
| 3 | Crisis of Faith, 2 (12) | Vault Temple; Totem Erode | Message when a sermon hits Blue. |
| 4 | Combined Forces, 3 (13) | Vaults Tower, Lightning; 4x Convert | |
| 5 | Death From Above, 1 (58) | Angel site; 3x Convert; 2x Land Bridge gift; 2 Totems that make land; Boat | Blue wins as soon as the statue's Angel kills the Dakini Shaman, even with Dakini left. The script also gives a win 128 turns after it sees a Blue Angel and no Dakini Shaman. After 15 minutes the Dakini go for the statue themselves. |
| 6 | Building Bridges, 2 (14), 3 (15) | Vaults Land Bridge, Convert; 3x Hypnotise; Firestorm; 3x Swamp | Totem (120,118) makes a land bridge between the enemies; the script then also fires the Erode trigger at (144,22). In their last stand the Chumara fire that trigger and delete the Totem. |
| 7 | Unseen Enemy, 2 (21) | Vault Invisibility; 2x Erode | |
| 8 | Continental Divide, 1 (16) | Vault Firewarrior Hut; 3x Shield; 4x Tornado | Message 53 asks an empty cell (200,128) for its uses, so the test "head not used up" always passes (original bug). |
| 9 | Fire in the Mist, 2 (28) | Vault Boat House; Totem Land Bridge (120,136); Earthquake; Volcano; 2x Tornado | Fog. |
| 10 | From the Depths, 3 (59) | Totems (36,58) and (2,226) | See also below. Blue Shaman does not come back; without her Blue loses. From turn 134 the Matak Shaman casts Erode on markers 0 to 10, about every 64 turns; without input Blue loses at turn 592. The first Totem raises an island and starts a clock of 480 s. The second stops it, erodes at 10 places at once and 64 turns later at 10 more (trigger at (128,70)); that sinks the Matak base. Once the clock has started, two Erodes at (146,148) follow as soon as no Blue person is within 4 cells of (36,56), checked every 128 turns. Time up: the new island sinks and Blue loses. |
| 11 | Treacherous Souls, 2 (17), 3 (22) | Vaults Hypnotise, Swamp; 3x Flatten; 3x Swamp | |
| 12 | An Easy Target, 1 2 3 (60 61 62) | Vaults Tornado, Spy Hut, Erode | |
| 13 | Aerial Bombardment, 2 (30), 3 (29) | Vaults Balloon Hut, Earthquake; Firestorm; 3x Shield; Volcano | |
| 14 | Attacked From All Sides, 1 2 3 (38 39 37) | Vaults Shield, Flatten, Firestorm; Angel; Earthquake + Land Bridge | The three enemies are allied. |
| 15 | Incarcerated, 2 (75) | Obelisk Volcano; Totem Erode | The Shaman sits in the Prison and cannot be selected. 450 s, then the input is locked and the Chumara cast Lightning on marker 8. While a Prison stands, **any** enemy Lightning, wherever it hits, kills the captive Shaman (`strike_lightning` 00511f70). Prison gone: clock stops. Blue's first Volcano also fires the Erode Totem. Shaman dead: loss. Without input the original loses at turn 5776. |
| 16 | Bloodlust, 1 2 3 (25 26 27) | endless and 1x Bloodlust; Angel | |
| 17 | Middle Ground, 1 2 3 (76 77 78) | Armageddon | Enemies fight for the head at (10,130). |
| 18 | Head Hunter, 1 2 3 (19 20 32) | Armageddon; 2 Volcanoes | Fog. After turn 400 the script fires the type 2 trigger (effect 81) anyway. |
| 19 | Unlikely Allies, 1 (31), 2 (41) | 3x Teleport; Firestorm; Volcano | Chumara are Blue's allies. Chumara gone: loss. Dakini gone: win, by the Chumara script. |
| 20 | Archipelago, 1 (43) | Vault Angel; chain Land Bridge, Flatten, Firestorm, Volcano | Each head creates the next (5, 6, 7, 8 people). |
| 21 | Fractured Earth, 1 (40) | Vault Volcano; 2x Erode | Four faults, see below. The one-use head at (40,130) flattens the first one. |
| 22 | Solo, 1 2 3 (64 65 66) | mana 600000 and 1000000; effect 92 | One Shaman, no reincarnation, no buildings. |
| 23 | Inferno, 1 2 3 (23 24 18) | 3x Firestorm | |
| 24 | Journey's End, 1 2 3 (53 54 55) | none | |
| 25 | The Beginning, 1 2 3 (33 34 35) | 23 shots on turn 0 | Blue has 50 Braves and no Shaman, casts anywhere, and cannot get one. |

Some heads also set off an effect at a place from the level file. By mission and gift: 6 Firestorm, an Earthquake; 8 Tornado, 13 Volcano and 14 Earthquake, Lightning; 9 Tornado, a fire; 14 Angel, a Flatten; 19 Volcano, a Volcano; 20 Land Bridge, an Earthquake; 20 Flatten, Lightning; 20 Firestorm, a Firestorm and a Volcano.

Mission 10, the island: the level file holds a finished Blue village at (128,12). While loading, effect 89 (00478c60) copies the 25 x 25 cells around it, heights and up to 50 objects, then sets the ground to 0 and deletes what stands there. When the first Totem fires, effect 90 (00478ee0) lifts the copy out of the sea **at (2,68)**, 4 height units per turn. After 280 turns it is done: 3 large huts, Tower, Temple, Warrior Hut, Firewarrior Hut and Boat House, all Blue, with trees and 18 wild people (seen in the running original). The same Totem also starts two Earthquakes and brings in the second Totem.

Mission 21: every 32 turns the script compares a marker's height with the start height. **Any** change seals the fault. Marker 17: quakes from turn 127, eruption after 1950. Marker 45: after 2250, eruption after 3700. Marker 94: after 7500, 8100. A fourth erupts at (94,64) after Blue used the Vault, but the script only looks while the Dakini have more than 5 Warriors. After turn 4096 one more erupts at (144,66), which nothing can stop. Every 128 turns Lightning strikes one of 13 places in turn, and every 1920 turns an Earthquake hits (248,16).

### Routes to try for a win

The missions with [recorded times](tactics.md#recorded-wins) start as single levels. See [tactics](tactics.md) for how to repeat them and which tricks were checked in the original program. The other routes were tried in an inexact copy, so fights may go differently.

| No. | What the player does |
| ---: | --- |
| 1 | Use Blast to push a Brave towards the head where he prays twice for Land Bridge. Throw another across the first channel to earn Lightning. Send three after the Vault guard and a runner across the second bridge with the Shaman. When the runner draws out the defenders, Blast the doorway and use Lightning on the Dakini Shaman. |
| 2 | Queue the tree and the Warrior Hut so the builders bring wood. Send one Brave to the Totem. The Shaman lures the guards to the inlet and Blasts them into the water. As the last logs arrive, send two builders to pray for Tornado. Queue training and the march to the inlet for the others. Split off one Warrior to cover the east tower while the Shaman attacks the west. |
| 3 | Queue (18,72) and (14,61) for all twelve Braves, then turn west towards (116,48). Send the three nearest the pass after the Chumara Shaman before she can Convert anyone. The rest fight the builders. Blast the tower once, follow the builders up the hill with two shots and aim beside the path of the last one. |
| 4 | Send the eight new Braves past the hut and on to the pass. Call all Braves again to bring the new recruit. Have them approach the tower from the south and the Shaman from the north. Blast the woodcutter on the narrow bank, then the builders. Chase the Matak Shaman west and turn back for the last fight. |
| 5 | Send a Warrior to earn Convert and the Shaman to the Tower. Cast Convert across the strait. A new Brave prays for a Boat and sails back to pick up the Shaman. Queue open water west of the small island before the Angel statue. Swarm the patrol from the Boat. Shift-click the statue as soon as the beach is clear and cover the climb with two more Swarms. |
| 6 | Queue wood, construction, training and the march south while the Shaman learns Convert. Recruit the wild people on the way. Blast the guard off the island. Send one new Brave for Firestorm and Blast another to the Totem to make the bridge. Send the Warriors across to the Matak while the Shaman and the Braves fight the Chumara. Hit the standing hut with Firestorm. |
| 7 | Convert the two groups along the shore. Keep the Braves walking to charge Land Bridge. Cast at the west tip and send the Braves to the pond as the land rises. Share mana between Blast and Convert. Recruit three more Braves below the hill on the far bank. Blast clusters of defenders clear of the fight. |
| 12 | Convert with the Shaman, who starts alone, and build a Temple and a Boat House. Land Preachers at the Matak on about turns 1920 and 2250, before they train Firewarriors. Take the Chumara next and train Firewarriors on their land. Bridge to the Dakini on 6208 and let one Preacher draw them into the Firewarriors. Attack from 6873, Warriors to the towers. Hunt the last ones in small squads. |
| 14 | Queue the tree near (44,10) before the Warrior Hut. Convert along the way and send the new Braves for a second load of wood. Cross south to the Chumara, attack the Temple builders and march west to the Dakini. Recruit on the way back. Use two Land Bridges to reach the Angel head. Take the east side of the Matak village while the Angel fights. |
| 15 | Send the builders to a tree and then the Boat Hut. Send five Braves to each school. Bring the first Boat back to the bank and board two of each. Land at (66,10). Let the Preachers turn the guards. Attack two towers, then the Prison. Send the Warriors to the west tower while the freed Shaman prays at the Obelisk. Cast Volcano at (37,9) and use Lightning on the repair crews. |
| 16 | Let the first six converts pray for Bloodlust and build a Warrior Hut meanwhile. Cast it beside the hut on turn 1336. Lead the first five Warriors one by one, Preachers first, against the Dakini. Send three ahead to the Chumara when 14 Dakini are left, and let new Warriors follow. The Matak come last. A few Firewarriors take the balloons and the last Preachers. |
| 17 | Send the first eight Braves to the head at (5,65). Give each of two pairs a tree and a hut. Send a Preacher west to draw Swarm away from the head. Hide the worshippers and Blast the approaching Shamans. Train the residents without recalling the worshippers. Convert on the way back and box all seven new Braves for the Firewarrior Hut. Gather the Preachers and Firewarriors side by side. Leave Swarm charging. Aim Armageddon at (5,73) ten turns after the gift. |
| 18 | Convert along the western bank and send a different pair for each hut. Take seven Preachers as group 1 and send them to pray at (32,91) under Invisibility. Send a second group to relieve them. Retrain the Preachers at the forward Firewarrior School after the prayer. Move the Firewarriors before the last five residents start training. Swamp the pass once, use Hypnotise on three groups and cast Armageddon before the recruits change sides. |
| 20 | Gather people from the islands by boat until about 70 live at home. Join the southern islands with three Land Bridges. When a raid is at sea, land a few Braves in the country of the Dakini as a decoy. Set out with 46 soldiers by turn 8100 and cross the fourth bridge on about 10760. Take the huts first; the last large one falls on about 17100. Hunt the rest from a boat with Swarm and Lightning. The chain of heads is not needed. |
| 21 | Convert the west and build three schools by turn 1450, one of them for Warriors, on level ground near (27,89). While the army of the Dakini is out, the Shaman walks to the village alone and kills theirs with Lightning on 4356. Attack at once on 4497. Warriors empty the towers, and every hut loses a stage so that nobody is born. The faults, the Flatten head and the Vault are not needed. |
| 22 | Pray at (124.5,15.5) first: that head fills every spell. Leave after 20 turns, the gift still comes. Send an Angel against the Dakini and take their Boat. Fetch the 600,000 mana at (119.5,24.5) for a second Angel. Ruin the Chumara village with Earthquakes and the Volcano and leave the rest to that Angel. Land at the Matak and cast Land Bridge from the beach to (8,58). The recorded route fits the usual seed only. |
| 23 | Start two Warrior Huts and a Boat House at once while the Shaman converts the wild people nearby. Send four Warriors by boat to the Chumara near (97,37) and four to the Matak near (75,87). Walk six to the Dakini near (34,126) and sail three more there. Give each free Warrior the nearest enemy and a second one close by. |
| 24 | Stop the first party of the Matak on its own bridge with Lightning and Blasts, lure the rest onto Preachers and take their land by turn 8567. Build a second village there and hold the shallows until Blue has 125 people. Turn each full charge into an Angel from about 16700. Wear down the Chumara from 22989 and the Dakini from 29350 with a line of Firewarriors before the village, and hunt the rest with groups of Warriors. |
| 25 | Kill the three Shamans with Lightning before turn 51, while they stand on their start cells. Let all Braves build schools and Convert the wild people. Hit the Dakini crowd near (122,21) with two Firestorms around turn 930. Take the Dakini, then the Matak, then the Chumara with one army and split it into fives when few are left. |

## Undiscovered Worlds and the demo

The expansion is a program of its own, `d3dpoptbuw.exe`, compiled anew. Its files are in `levluw`. Addresses in this chapter are of that program.

- Its main menu has five rows: Single Level, Load Game, Multiplayer, Options, Quit (004fddd0). Single Level opens menu 15, which the base game has too, without a row that leads there. There is no star map, no order and no record of what is won: all worlds are open from the start. After a level the list comes again (0046e6be).
- `start_single_level` and the button Start are the same byte for byte. The menu over the game has all rows in every level (0046ec60); the base game leaves out Load, Save and Restart outside 1 to 25 and 28 to 30.
- Its `script_message_texts` (005b1228) has 18 more at the end: message 156 + n is text 5026 + n, and texts from 5000 on are those of `lang00uw.dat`.
- 16 of its 18 scripts have the name of another script of the base game.

| World | Title, level, enemies (script) | World | Title, level, enemies (script) |
| ---: | --- | ---: | --- |
| 1 | Aftermath, 60, 1 (31) | 7 | Protection Racket, 78, 1 (59) |
| 2 | Lava Flow, 56, 1 (29) | 8 | Prisons, 72, 1 (1) |
| 3 | Soul Survivor, 63, 1 (35) | 9 | Overshadowed, 74, 1 (2) |
| 4 | World Wide Web, 62, 2 (33, 34) | 10 | Fortress, 61, 1 (32) |
| 5 | Human Shield, 57, 3 (21 to 23) | 11 | L'Assassine, 59, 3 (24 to 26) |
| 6 | No Man's Land, 58, 2 (28, 27) | 12 | Natural Disaster, 76, 1 (60) |

**The demo** of 1998 has the missions 28, 29 and 30 with the scripts 44, 69 and 42. The base game still has their titles ("The Journey Begins", "Eye of the Storm", "Under Fire"), their messages and their rows in `levlspc2.dat`.

**Whether the two programs have the same rules is not known.** Their functions could not be compared one by one. With our rules each of the 15 plays like the base game's program does with the same files.

## Maps for several players

By the tribes in the header. The titles are those of `level_title` 004c3c40.

| Players | Base game | Expansion, folder `levluw` |
| ---: | --- | --- |
| 2 | 80, 82, 83, 84, 94 | 85, 86, 95, 96, 97, 99, and 134 of the demo |
| 3 | 100, 109, 110, 111, 112 | 101, 102, 119 |
| 4 | 120, 127, 128, 131, 133 | 124, 138, 139 |

- The expansion's own program `d3dpoptbuw.exe` gives the titles of its levels (004fe7e0), from `language/lang00uw.dat`. Each of its maps has a `*` before it.
- Its scripts often have the same number as another one of the base game. A match needs none.
- The fog bit in a header does not count in a match: `init_level_from_lobby` 00486240 sets it as the lobby says. Only 102 has it.

## Tutorial (level 79, script 57)

- The script is a set of state machines in variables: 9 opening, 49 released, 1 fighting (goal 8), 13 settlement (goal 10), 30 and 40 spells (goals 9 and 1). All three done and the last Obelisk (72,22) used: message 141, then command 1170 two visits later.
- People, enemies and even buildings of a lesson are templates, released by 1151. A failed Preacher lesson deletes everybody around (32,80) with 1216 and releases the endless trigger at marker 70 again.
- Blue gets 500 mana every 16 turns. The Dakini have 1,000,000 in every picture (`step_tutorial` 004b1f10). Idle Braves do not join building sites until the reminder (command 1140).
- It is not part of the campaign record.

## Rolling Demo (`rddata/`)

- `rdNNNgm.dat` is a whole state block (0xd1964 bytes; like in a save, some pointers are stored as numbers, see [state](state.md)), `rdNNNgp.dat` the player's orders, `rdNNNcp.dat` the camera. `rdmn001.dat` plays 1, 5, 2, 6, 3 and starts over; 4 is commented out. Playback runs at **14** turns per second.
- The land shows the source: demos 1, 2, 3 are mission 4, demo 4 is mission 10, 5 is mission 13, 6 is mission 23.
- Both streams: i32 turn, i16 size, u8 type, u8 extra, data. Turn -1 ends them; two u32 follow, first and last turn. Orders are 18 bytes: u32 checksum, then order turn, two arguments, command. Camera type 10 is x, y, zoom, angle.
- The checksum (004439d0) covers random number, people and building counts and the free-object lists. A mismatch is ignored. In the emulated original demos 1, 3 and 4 match for the first 2, 5 and 4 orders and then drift. The files have version 106, the program 107. So nobody sees today what was recorded.
- Version 106 has another cell: the light is a byte of its own, and `cliff`, `site_and_towers` and `category` lie one byte earlier. `read_state_file` (00428210) changes it. The `.ver` file beside a state says which version it is.
- The next demo is loaded in the middle of a turn, and the turn goes on with it. Camera and orders of a turn come before the scripts and the rules (004b3920). The camera file of 3 and 5 ends about 80 turns before the orders. The camera then stands still, and a flight to the control panel, as in 5, brings the panel back.
- `demo_flags` (0098f746): 4 the line shows and a key ends it, 8 the camera file runs, 0x10 the orders run, 0x20 the list runs, 0x4000 it has ended in this picture. While 0x10 is set no other order counts, no hint and no script flight comes, and spells and splashes behave as in a network game.
- Demos start from the menu (kind 2), or with a key for cheats in a mission (kind 1). After kind 1 the player goes on in the recorded game.
