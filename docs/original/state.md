# Game state, objects, turn order, land and tribes

Addresses are in `d3dpoptb.exe`. "Turn" is one run of `main_loop_inner` (004ec6f0). Offsets `state+0x...` count from the state block at 0089d178. Bits are given as values: "flag 2" is `flags & 2`. "Checked" means seen in the original running in an emulator.

## How it works as a whole

- **The rules use whole numbers only.** Of all rule functions, only the opening flyby (00449760, 004499e0, 00449b30, 00449d80, 0044a070) uses floating point.
- All rules data sits in one flat block, `game_state`, 0xd1964 bytes: random number, turn counters, 4 tribes, 128 x 128 cells, 2000 object records, orders, routes, walk maps, statistics. A saved game is this block written to disk, with a few pointers turned into numbers.
- Everything that lives on the map is a 179-byte object record. Ten or so classes reuse the bytes after 0x68 in their own way.
- Objects refer to each other by number (`object_by_id`), never by pointer. The pointers in records and tribes only link lists, and lists are rebuilt.
- Tribe totals and the per-tribe lists of people, buildings and plans are not kept up to date during a turn. `recount_tribes` (004ecac0) rebuilds them once, near the end of the turn. Everything before that point sees the counts of the turn before.
- There are 12 turns per second (`turns_per_second`, 0089d161). Demo playback uses 14. Drawing runs on its own clock.

## Time and frames

| Fact | Where |
| --- | --- |
| One displayed frame: video commands, camera, `queue_computer_packets`, turns that are due, interface, drawing, then `step_animations` | `draw_main` 004a4960 |
| A turn takes 1000/12 = 83 whole milliseconds | `main_loop_outer` 004a5590 |
| Frame limit is 40 per second by default (0089ce62) | 004a42a0 |
| `frame_counter` (00897981) counts frames, not turns | 004a4450 |

- **A slow frame loses turns when a computer tribe is active.** A turn needs an order packet from every active tribe, and those of computer tribes are filled once per frame (0043e3c0). So a late frame runs one turn, and the clock still moves on. Below 12 frames per second the game slows down. Without an active computer tribe all missed turns run in one frame. Checked: one second late gives 1 turn or 12.
- While another window is in front (005cdc40 is 0), a single player game stands still: no input, turns, drawing or sound (004a4450). The clock is not reset on return, so the rule above decides.
- Game speed is a tribe command (0x15). It changes the number of extra turns per packet in 00895dac: 0 to 4, or up to 32 with flag 0x8000 of 0089c661. One packet then runs 1 + n turns, so `turn` runs ahead of `order_turn`. Checked.
- **Pause** (flag 2 of 0089c661) stops the turn, scripts, computer players and animation, not the packets: `order_turn` goes on and orders are still carried out. `main_loop_inner` then only clears flag 1 of `render_flags`.
- While a campaign message box is open (0089bb81 is 2 or 3), 004af640 runs in place of the turn.
- A player's order is read into the queue after the current packets are applied, so it takes effect one turn later.

### Animation belongs to the rules

`step_animations` (004ee770) runs after drawing, once per frame. Objects with `flags3 & 0x40000` (all people, the heads people pray at, splashes, the visible model of the Angel) only advance if they were visited in that same frame (`visit_stamp == frame_counter`). So at normal speed a person's animation advances exactly once after each turn. At higher speed all turns of one packet share a single advance. A new core must do the same, because rules read it: worship (0043bcc0), resting (004d73e0) and sermon gestures (0043a4d0) wait until the last frame is reached with `frame_time` 0, marching (00501000) until `frame` and `frame_time` are both 0. Other objects advance per displayed frame. Effect state 0x40 also reads `frame_time`, but only to hide itself. The Angel of Death uses it for a sound.

A change of picture does not restart the animation. `set_object_model` (004ee700) keeps `frame_time` if it fits the new draw type, and `set_person_animation` (004d4040) keeps `frame` if the new animation has that many. Rules that wait for 0 depend on this.

## Order of one turn

`main_loop_outer` does the packet work: `collect_orders`, `process_tribes_cmd` (apply orders), `take_interface_order`, `queue_order_packet`. Then for each turn: `process_tribes` (00461510: cast cooldowns of all tribes, then per tribe 0 to 3 script and computer player, or territory for a human), `step_countdown`, `main_loop_inner`.

`main_loop_inner`, in this order:

1. `turn` + 1. Per-turn counters reset. The loss notice of each tribe (tribe+0xc24, set to 40 when one of its people is killed) counts down.
2. `process_outcome`, then 004e4f40, which checks the level's objectives (not during land shaping, nor with flag 0x200 of `load_level_flags`, the level behind the front end). Both act every 16 turns, first on turn 32.
3. 00436db0 cancels orders whose target is gone. Wood searches. Landing reservations expire.
4. Marching formations, tribe by tribe. Then all pre-fights, then all fights.
5. Every active object whose `state` is not 0: `counter` + 1, then `step_object`. Newest object first.
6. The "late" list (00890360): Vaults of Knowledge, effect 0x5a, shot 6 (Firewarrior), guard control (class 10 model 10). These run after all others. In step 5 their `counter` goes up but their real work is skipped. The Vault knows step 5 by flag 0x40 of `level_flags_1`.
7. `step_guard_orders`, `step_shaman_guards`.
8. Short-lived objects, newest first: `counter` + 1, then `step_object`.
9. `recount_tribes`, terrain lights.
10. Dying objects count down and are freed.
11. Tower coverage, trigger links, forced attacks, `process_terrain_updates`, autosave, failed routes, burnt ground, `distribute_all_mana`, land shaping timer, 004f42c0 (follower task bits, one tribe per turn: `turn % tribes`).

- Step 5 reads the next pointer before each visit and new objects go to the front of the list. So an object made during step 5 is first visited on the next turn, unless its maker calls `step_object` itself. Triggers do that with everything they create. Short-lived objects made in steps 1 to 7 are first visited in step 8 of the same turn.
- Lists built by the recount hold objects in the opposite order: oldest first, right after a level starts.

## Random numbers

- Both generators: `r = r * 0x24A1 + 0x24DF`, then rotate right by 13. The rotated value is stored and used. There is no function, the code is repeated in over 400 places.
- `clear_level_state` (0042bfa0) sets both to 0x09d78afe at each level start. Network games add a session number in 0042ca00.
- `cosmetic_random` (0089bc72) lies outside the state block and is not saved. Drawing code and sound draw from it too, so its sequence depends on frame rate. A few rule functions use it for idle poses and write the result into person records (`timer`, `disguise`, `substate`).
- **Many "pictures" draw from the game's generator.** A flying start stone draws 40 numbers per turn and its landing 96, 3 for each of 32 sparks. Turns 37 to 51 of Mission 1 use up to 137 numbers, most other early turns 0 to 3. Checked. Leaving out such an effect shifts everything after it.
- `update_terrain_lights` starts from a copy of the game random number and does not write it back.

## Objects

| Class | Meaning | Class | Meaning |
| --- | --- | --- | --- |
| 1 | person | 7 | effect |
| 2 | building | 8 | shot |
| 3 | creature | 9 | building plan ("shape") |
| 4 | vehicle | 10 | internal: formations, beacons, fights, guard control |
| 5 | scenery | 11 | spell |
| 6 | general: lights, rewards, triggers | 0 | free or dying |

`get_unit_name` (00401bf0) holds the original's own name for every class and model. It is the best source for model names.

- **Records.** Number 0 means "none". 1 to 639 is the low bank, 640 to 1839 the high bank, 1840 to 1999 the short-lived bank. A free list hands out the last freed record first. After a level load that means the highest number first.
- **Which bank** (`create_object` 004ed8a0, class table 005a6830, 3 bytes per class, third byte):
  - Buildings and plans always use the low bank, because a cell has only 10 bits for the building number.
  - Trees (scenery models 1 to 6) take turns between low and high. The turn bit is `state+0xd195d`. Wood piles always use low.
  - Everything else uses high. When 1101 or more high records are in use, scenery, effects, shots and spells go to low, as long as at most 592 low records are used.
  - No room means `create_object` returns 0. Callers must cope.
- **Counter.** `counter` starts from a per-class running number (`state+0xd1949 + class`). Class 10 does not advance it. Rules like `counter & 7` therefore spread over the objects in creation order, and an extra object changes the timing of all later ones of its class. Short-lived objects copy the number without advancing it.
- **Creation arguments.** Before `create_object` the caller may push a 20-byte record on the stack at 00892443 and set 0089243a. The type initializer pops it. If creation fails, `create_object` pops it. Setting 0089ce37 to 1 makes a bare record without the type initializer.
- **Removal.** `remove_object` sets `class` 0, `flags2` bit 0 and `counter` 3, and moves the record to the dying list. The record becomes free at the end of the third turn, counting the current one (one turn later when removed after step 10). Always test `class` and `flags2 & 1` after a lookup by number.
- Short-lived records are free at once. `secondary_pool_has_room` (004edae0) keeps some of the 160 back, for example 20 for smoke and 32 for effect 0x33.
- `delete_object` (004ef180) is the right way to remove something. It does the extra work per class. `remove_object` does not.
- `remove_object` takes the record out of its cell and the global list, **but not out of its tribe's list**. It stays there until the next recount, so every walk over a tribe's list must skip `class` 0. Do not clear a record before its three turns are over.

### Flags worth knowing

| Field | Bits |
| --- | --- |
| `flags2` | 1 dead; 4 ground under it changed; 8 hit; 0x400 has creation arguments; 0x20000 is in a cell list; 0x100000 state may not change; 0x800000 is inside a building; 0x4000000 owns a light |
| `flags3` | 0x80 selected; 0x100 velocity is set from the distance moved; 0x200 keep velocity; 0x1000 training building got 32 mana or less; 0x40000 animate only after a visit; 0x800000 its info panel is open |
| `flags4` | 0x10 one of its sounds is playing; 0x800 ghost from Ghost Army; 0x4000 hypnotised; 0x20000000 set up and counted; 0x40000000 template linked to a trigger |

- `move_object` (004ee580) relinks the cell list only when the cell changes. The object then goes to the front of the new list. A move inside the cell keeps the order.
- Rewards and effects linked to a trigger are templates. 004edf50 switches them off after loading: state 0, not on the map, not counted. The trigger makes a copy when it fires.
- Two bits of `level_flags_2` (00895da4) are handy for tests. 0x2000000 turns off all automatic fighting; Armageddon sets it. 0x4000000 turns off all damage; nothing in the program sets it.

## Land

- The map is 65536 x 65536 units and wraps on both axes. A cell is 512 units. Heights are signed 16 bit, normal ground 1 to 1024.
- A cell number in the code is 16 bits: `x * 2` in the low byte, `y * 2` in the high byte. `(c & 0xfe) * 2 | (c & 0xfe00)` is the array index times 4. Odd bytes mean half cells and are only used by the walk maps.
- Angles run 0 to 2047. 0 points to +y, 512 to +x, 1024 to -y (`move_by_angle` 004e6a70, checked). **Trap:** `calc_angle` (00586074, by table, not exact) counts y the other way, so map code passes it `dx, -dy`.
- `cell_distance_squared` (0049c720) counts whole cells. 00450590 counts half cells.

### Cell record

| Offset | Meaning |
| --- | --- |
| 0x0 flags | 1 split line runs from the +x corner to the +y corner, else from own corner to +x+y; 2 holds scenery that matters; 4 closed for walking, vehicles, fights and Guard Posts, not for a player's plans. It comes from the level file, only mission 2 (40 cells) and the tutorial use it; 8 explored; 0x10 updated; 0x20 all 9 corners between 1 and 511 (left as it was when all 9 are at or below 0); 0x80, 0x100, 0x800 marks of the building tool: under the pointer, not allowed, door; 0x200 building stands here; 0x400 plan; 0x4000 cell outside the door of a plan; 0x10000 reincarnation site; 0x20000 ground changed under a building; 0x40000 this cell or the one at +x, +y or +x+y burns strongly (`cliff` 0xab or more, only possible on burnt ground); 0x80000 scenery that blocks walking; 0x1000000 flat beach: coast cell with all corners at 0, low land around and no building beside it. Boats can land here; 0x4000000 burnt ground |
| 0x4 height | height of the cell's own corner. The other three corners are the cells at +x, +y and +x+y |
| 0x8 building | bits 0 to 9 building or plan number, bits 10 to 15 light level (0 to 31) |
| 0xa cliff | 0 when all 9 corners around are at or below 0; else (highest - lowest) / 8, limited to 1 to 127. On burnt ground it holds the burn strength instead |
| 0xb | low half: tribe + 1 of a reincarnation site; high half: one bit per tribe, seen by any of its manned towers |
| 0xc category | low half: terrain category; high half: seen by a tower with a Warrior |
| 0xe | low half: shade cast by buildings and trees; high half: which of the 9 corners is lowest |
| 0xf territory | low half: seen by a tower with a Spy; high half: ground near a tribe's buildings |

- **Category** = `table_005aa318[own + 2*(+y) + 4*(+x+y) + 8*(+x)]`, each term 1 if `cliff` of that cell is not 0. 0 is land, 1 is open water, 2 to 15 are coast shapes.
- The table at 005aa328 has 14 bytes per category. Byte 0: 1 land, 2 water, 4 to 0x20 coast. Bytes 6 to 13: which of the 8 x 8 parts of the cell carry a person.
- Ground height at a point (0044e940) uses the triangle under it. Each of the two slope terms is shifted right by 8 on its own, as signed 16 bit.

### Changing the ground

1. `queue_terrain_update` (0044ddf0) marks cells in a square. At 1024 marked cells it updates at once, in the middle of the queueing. A radius of 64 is the whole map and is done twice.
2. `process_terrain_updates` (0044df40) makes four passes over all marked cells: split line, flags and `cliff`; category; coast repair and texture; globe texture.
3. `notify_terrain_objects` (0044f2f0) sets `flags2` 4 (ground) or 8 (damage) on objects in the area and on buildings that touch a changed corner. It refreshes the walk maps (two maps of 256 x 256 bits, steepness limits 384 and 210) and drops wood routes.

- The split line uses bit 1 when the own or the +x+y corner is furthest from the average. A tie sets the bit.
- **Quirk:** a land cell of height 0 whose -x, -y and -x-y neighbours are land is raised to height 1 during the update.
- **Quirk:** at level load the walk maps are built before cell flag 4 is read. Those cells stay walkable until the ground near them changes. Checked in mission 2.
- Burnt ground: up to 100 marks at `state+0xccd27` (8 bytes: age, kind, phase, width, height, cell). After 6000 turns the burn strength drops by 2 every 16 turns until below 0x5d. When all 100 are in use the oldest is wiped at once.
- The reincarnation site covers 77 cells: rings 0 to 3 plus all neighbours, except cells with a building or plan. Nobody can build there.

### Territory and towers

- `refresh_building_territory` (004f6c20) runs for each tribe once every 128 turns, when `(tribe * 8 + turn + 17) & 127` is 0. It only adds bits. Bits go away when a building is removed.
- Radius: 11 for humans, `defense_radius` (5, 7, 9, anything else means 11) for computer tribes. The disc covers 2r - 1 rows.
- **Quirk:** the lower half reuses the widest row first, so the disc is wider to +y than to -y. For 11 the rows are 11, 13, 17, 17, 19, then 12 rows of 21, then 19, 17, 17, 13. Only land cells are marked.
- `mark_tower_coverage` (00502090) redoes the tower bits for tribes in the mask `state+0xd1956`. Buildings set that mask when someone enters or leaves a tower or a building goes.
- Ring searches (0049a2f0, 0049a3f0) use `data/mwsearch.dat`: 32 pairs of start and count (i16), then signed x, y byte pairs from 0x80. There are 16 slots and slot 0 is unused. All callers use type 2 (these rings); type 1 is dead code. The order in the file decides who is found first. **Quirk:** every ring except the last one returns its first cell a second time at its end. Checked. Code that acts per returned cell acts twice there, for example the wave that levels a reincarnation site (48 returned cells, 45 different ones).

## Tribes

- Tribe 0 to 3 are Blue, Dakini (red), Chumara (yellow), Matak (green). Owner -1 is wild or nobody. `player_type` 1 is the computer, 2 a human. `state+0xd1948` is the number of tribes in the level.
- `people_count` leaves out ghosts, Wildmen and the Angel of Death. People inside buildings and vehicles count.
- `flags`: 1 a levelling wave (effect 8) runs, a second one removes itself at once; 2 the Shaman's start is done; 0x20 people may board vehicles on their own, always on for computer tribes; 0x80 "only nearby" mode (packet 0x5f); 0x200 a ghost of any tribe has entered a fight (Blue's flags only); 0x10000 Shaman does not come back; 0x20000 script says lost; 0x40000 script says won; 0x80000 the tribe casts without a Shaman, at any range (option in the level header, human tribes only); 0x80000000 a sermon caught a Blue person. Why a building may not stand here: 0x800000 other building; 0x1000000 water; 0x4000000 reincarnation site; 0x8000000 burnt ground; 0x10000000 too steep; 0x20000000 scenery; 0x40000000 unexplored.
- `flags2`: 1 victory pose given; 2 its converts vanish in buildings (script command 1197); 4 to 0x20 the player's camera places 1 to 4 are set; 0x40 forced attack on (while set, neither script nor computer player of the tribe runs); 0x80 its last target was the Shaman; 0x100 has boats; 0x200 has balloons; 0x400 repeat the forced attack at the next turn divisible by 32.

### Winning and losing (`process_outcome` 00418e30)

The campaign rules are in [missions](missions.md). What the state keeps:

- A tribe with no people at a check is defeated: `defeat_timer` becomes 1 and grows by 16 each check up to 97. Below 97 its script and computer player still run. Tribes absent from the level start at 97. Checked.
- Checks are 16 turns apart, so a Hut can give birth in between and save a tribe. The results are bits 0x2000000 (won) and 0x4000000 (lost) of 0089c661. The game goes on running.
- `defeat_tribe` (0041b8b0) deletes the tribe's ghosts, gives its Angel of Death 2 life and damages its buildings by `limit - 16 * (id & 15)`, so they collapse one after another.
- Limits: 200 people, 80 buildings and plans together (0041b4c0).

### Mana

- Every 4th turn outside land shaping (`turn & 3 == 0`, mask at 005aa44c) `recount_tribes` adds up the tribe's income. [`person_mana`](../../engine/tribes/mana.cpp) (0041af80) counts a follower as busy when indoors or when `order_state` is nonzero. A Brave earns 15 when busy and 4 when idle. A Warrior, Spy, Firewarrior or Preacher earns 5 when busy and 4 when idle. A Preacher giving a sermon outdoors counts as idle until someone listens. The Shaman earns 30 either way. The sum times 320/256 (human) or 128/256 (computer) goes to `mana_available`.
- `distribute_mana` (0041a590) spends it in the same turn, in this order:
  1. Mana from the slow store (`mana_pending`). It pays out over 24 to 240 turns, normally 1500 per turn. The killer's share of a dead Shaman's mana goes in here and makes the whole store wait 1000 turns (50 in network games). A mana reward goes in here too, but clears the wait, so the whole store starts paying at once. Checked.
  2. Training buildings that are not training give back up to 100 per turn, but only on a turn with new mana.
  3. Half goes to buildings that train, split evenly, at most 1/32 of the price each.
  4. A computer tribe stores the rest in `mana`, at most 1,000,000. It pays spells from that.
  5. A human tribe splits the rest evenly over all spells that charge. When a full spell gives mana back, the split repeats. Fractions are lost.
  6. With no spell to charge, buildings in training that are not full share the rest, again at most 1/32 of the price each. What is left is thrown away.
- `mana_available` ends every turn at 0, whatever was not spent.
- Every tribe starts with 30,000 mana. In Mission 1 the player turns it into 3 Blasts on turn 1.
- **From mission 6 on** a level starts with all known spells paused except Blast and spell 17 (Convert). Checked in missions 5, 6 and 8.
- "Charging" needs: spell known, not paused, stock below the limit. `count_charging_spells` also reports the most expensive one. It is used for the estimate shown to the player and the warning about low mana.

### Land shaping

Level flag 8 in network games starts with a building phase of 120 seconds (`game_flags` 0x20). Shamans are gone, spells have their own limits, no mana, no win check. 0041c140 starts it, 0041c520 ends it. No campaign level uses it.

## Level start

1. `start_campaign_level_direct` (0042c790): computer settings, header, random numbers, orders and routes cleared.
2. `load_level` (0042b230): cells cleared, `load_level_files` (00484a10) makes the objects in file order, first recount (this already pays one round of mana), then per tribe: camera, reincarnation site, order 18 for the Shaman. Then known spells are copied from the header and unusable ones removed.
3. The files and which of their objects are created are described in [missions](missions.md). Each person draws one random number.

### The Shaman's start (order 18, 00433a10)

Every Shaman does this at the start of a level, about 51 turns when she already stands on her site. Checked in mission 2.

1. She walks to the site. Within 120 units on both axes she goes on. In mission 1 the player's Shaman could also be held back by a counter (005aa5dc), but `constant.dat` sets it to 0.
2. 12 turns of animation 0x5d.
3. New height of the site: average of 10 x 10 corners + 10, rounded to a multiple of 64 (a tie goes down), limited to 64 to 1024. **Quirk:** the square is not centred. It runs from 3 cells before the site's cell to 6 after it on both axes. Checked in missions 1 and 3.
   Then effect 8, the levelling wave, is created. Its radius grows by 160 per turn up to 2560. Each turn it moves every corner of the search rings 0 to 3 inside the radius by at most 128 toward the new height, turns Wildmen there into Braves, removes swamps and sets trees on fire. It lives at least 21 turns, and **longer while trees, plants or logs, burning or not, are left in its cells**. One tree on the site in Mission 1 made it 84 turns and delayed the stones as much. Checked.
4. When the effect is gone the site is marked again and 8 stones are thrown, one every second turn of her `counter`, last place first (places at 005a9f10).
5. Tribe flag 2 is set. With tribe flag 0x80000 she is then deleted.

With tribe flag 0x10000 (no reincarnation) all is skipped after step 1. When a dead Shaman returns, the same wave has a second mode, see [people](people.md).

## Balance file `levels/constant.dat`

- Text, lightly hidden: it starts with `@~`, and byte i is `~((1 << ((i - 3) & 7)) ^ b)`. Lines are `P3CONST_NAME = number`, `#` starts a comment. `read_levels_const` (0049c1a0) copies known names over the built-in values. The name table is at 005aa5f0, 31 bytes per entry: name[25], size, flags, address. If flag 1 is set the value is stored as `n * 256 / 100`.
- About half of the 341 built-in values differ from the file, so never take a number from the program image alone.
- **These file lines do nothing**, because the program does not know the name: `MANA_UPDATE_FREQ` (says 15, real value 3), `CONV_TEMPLE`, `CONV_WARRIOR`, `CONV_SUPER`, `CONV_RECONV`, `SW_BLAST_RATE_TOWER` (says 100, real value 36), `BLAST_DAMAGE_AOD`, `WOOD_SPY`, `WOOD_SHAMAN` (file 0, real value 100 for both), `FIGHT_DAMAGE_SHAMAN`, `SP_1_OFF_MAX_ARMAGEDDON`, `TRIGGER_REACTIVATE_TIME`. `CONV_SPY` appears twice and the first one (1) counts.

## Saved games

| File in `SAVE` | Content |
| --- | --- |
| `SAVGAMnn.Lmm` | the state block, 0xd1964 bytes. nn slot (0 is the current game), mm level index |
| `SAVGAMnn.HDR` | campaign record, 0x1398 bytes, its first part is in [missions](missions.md). Name at 0x38, flags at 0x1390, slot 0x1394, version 0x6b at 0x1395, level index 0x1396 |

Four things have another form in the file than in memory. 004434e0 converts them before writing and back afterwards, and also after reading. A loader, also of the demo files `rddata/rdNNNgm.dat`, must do the second half:

| What | In memory | In the file |
| --- | --- | --- |
| Wood searches: +0x14 of 120 records of 24 bytes at 0093a7a0, and +6 and +0xa of 7680 records of 14 bytes at 0093b2e0 (00494930) | pointer to one of the 7680, 0 is none | its number, counted from 1 |
| Clock at `state+0xccc4a` (0041b5c0) | start time in ms, or elapsed ms in pause | elapsed ms |
| Tasks of computer tribes: +4 of 12 records of 20 bytes from tribe+0x36e (00462d70) | function pointer | meaningless, set again from the kind in byte 0 |
| `state+0xcd8fc` | pointer, always 0096aaba | meaningless |

### What a loaded game does differently

- The order queues are empty and `order_turn` starts at 0 again. `turn` goes on.
- After loading, `rebuild_object_lists` (004ee300) and `recount_tribes` make all lists again. **The object list is then sorted by number, highest first, not by age.** Checked: random numbers differ after 1 to 45 turns in missions 1 to 3.
- **Original bug: mana is paid twice.** When the saved `turn` divides by 4, that extra recount adds a second round of mana, which is spent on the next turn. Checked in Mission 1: 67 more for Blue on turn 16, nothing on turn 17.
- **Original bug: open messages are lost.** They are written to the save, but 004319e0 clears the saved copy before it reads it. Checked.
- All info panels are closed (00503f60).
- The camera comes back where it was, and so do the four stored camera places: positions at `state+0xc356e` (4 bytes each), angles at `state+0xcd6f0` (2 bytes each).
- Automatic saves every 64 turns exist (004f0bd0) but need flag 0x10 of `level_flags`, which starting a campaign clears.

## Comparing two states

Drawing, input, sound and the clock leave traces in the state block. Keep the camera still and the building tool closed, or leave these out:

| Trace | Where |
| --- | --- |
| Light level, only refreshed near the camera | cell +0x8 bits 10 to 15 |
| Stored camera places | see Saved games; tribe `flags2` 4 to 0x20 |
| Camera position, and counts of people and vehicles near it | tribe record, for example +0xa39, +0xb11, +0xbe9, +0xc0d |
| Some people turn to face the camera | `angle` |
| Queued for drawing in this frame | `render_flags` 1 |
| Building tool | cell flags 0x10, 0x80, 0x100, 0x800; the tribe flags that say why a building may not stand here |
| Info panels, some open by themselves | short-lived objects of class 10 model 3, `flags3` 0x800000 on the object they show |
| Click marks on the ground | short-lived objects, effect 0x3d |
| Sound is playing | `flags4` 0x10; rules only ask it before they start or stop a sound |
| Pointers and clock | the table under Saved games |

**One trace changes the game:** the picture of a spell or mana reward flying to the control panel shortens the reward's countdown. So the turn on which the player gets it depends on the frame rate, see [spells](spells.md).
