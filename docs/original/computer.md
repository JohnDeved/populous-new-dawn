# Computer tribes

How the original (`d3dpoptb.exe`) plays a tribe of `player_type` 1. Addresses are functions unless noted. "Turn" is one simulation turn (12 per second). Cells are packed `y << 8 | x` with even bytes; one cell is 2 packed units. The script language is in the [missions](missions.md) document.

## Overview

Three layers work together:

1. **Level script** (`run_level_script` 0048c6b0) runs every turn. It sets 48 attribute bytes, switches task types on and off, and asks for attacks, guards, towers and spells directly.
2. **Task producers** run once every 64 turns and fill free task slots with routine work: build, convert, train, fill huts, staff towers, gather wood.
3. **Tasks**: 10 slots per tribe, each a small state machine. On nearly every other turn exactly **one** active slot advances one step.

Shaman spells outside attacks, idle people and vehicles are handled by separate per-turn steps.

**Tribe numbers:** 0 Blue, 1 Red, 2 Yellow, 3 Green. **Models:** person 1 wild, 2 Brave, 3 Warrior, 4 Preacher, 5 Spy, 6 Firewarrior, 7 Shaman; building 1 to 3 Huts, 4 Tower, 5 Temple, 6 Spy Hut, 7 Warrior Hut, 8 Firewarrior Hut, 13 Boat House, 15 Balloon Hut.

## Order of one turn

`process_tribes` 00461510 walks all tribes; a human tribe only refreshes its territory, and a tribe frozen by command 1221 (flags2 bit 0x40) is skipped completely, script included. `process_computer_tribe` 004615f0 then does, in this order:

| Step | When | What |
| --- | --- | --- |
| spell delays | every turn | `spell_delay` counts down; spell use counters recover (see Spells) |
| check targets 00461f90 | every turn | sets the cancel bit on tasks whose person or building is gone; an attack only loses its target number |
| level script | every turn | |
| **one of these three:** | | |
| - base radius | `(turn + tribe + 13) & 63 == 0` | changes nothing before the base is set, but still uses the turn |
| - producers 004625e0 | `(turn + tribe + 1) & 63 == 0` | first time: tribe 3 on turn 60, tribe 2 on 61, tribe 1 on 62 |
| - one task step 004623e0 | all remaining turns | round robin over the 10 slots, empty slots are skipped |
| Shaman defence post 0045ff30 | every turn | see below |
| shore Blast 004c6a20 | `(turn + tribe + 7) & 31 == 0` | |
| swap hut residents 004c6760 | `(turn + tribe + 3) & 63 == 0` | |
| territory 004f6c20 | `(turn + 8*tribe + 17) & 127 == 0` | radius `defense_radius`, default 11; human tribes always 11 |
| 004c6680 | never does anything | its trigger, tribe+0x59e, is only ever set to -1 |
| spells 004d0860 | every turn, unless shore Blast was cast | |
| stuck people | `(turn + 2*tribe - 5) & 15 == 0` | a person whose route failed gets task 17 if a slot is free; guards and preaching Preachers are reset instead |
| people in parked vehicles | `(turn + 2*tribe + 3) & 15 == 0` | starts task 19 at phase 3 for the first idle driver outside own territory |
| useless Boat House | `(turn + 2*tribe) & 255 == 239` | only the first Boat House in the list; if it has under 100 connected water cells in front: attribute 45 = 1, dismantled if attribute 44 is set |
| answer to Firewarriors | when tribe+0x596 bit 0x80000 | see Defence |

Because one step runs per turn, a task with `n` active neighbours moves every `n` turns. Task clocks therefore **add the number of active tasks** at each visit, so they count roughly in turns.

## Task record (0x52 bytes, tribe+0x36)

Common part: +0x32 target, +0x36 requested, +0x3a extra, +0x3e flags (bit 0 in use, bit 1 cancel), +0x42 phase, +0x44 next phase, +0x48 to +0x4d percentages, +0x4f type. Bytes 0 to 0x31 are scratch with a different meaning per type. `set_task` 00462790 does not clear them; 00462ca0 clears a few object numbers.

| Type | Work | Started by | Limit in 004627f0 |
| ---: | --- | --- | --- |
| 0 | build (004c6da0) | producer 1, commands 1082 and 1107 | needs 2 idle people. Attribute 9 limits only producer 1 |
| 1 | gather wood (004c7a60) | producer 11, stalled building site | 2 |
| 2 | Shaman converts wild people (004c7370) | producer 0 | 1 |
| 3 | send a homeless person to a hut (004c81a0) | producer 5 | 1, and 5 free slots |
| 4 | send ghosts at tribe 0 (004ccb40) | command 1075 | 1 |
| 5 | bring converts home (004c8070) | producer 10 | 1, and 5 free slots |
| 6 | train (004c8490) | producer 3, command 1095 | none |
| 7 | staff a Tower with a Firewarrior or Preacher (004c8910) | producer 2, command 1097 | 1 |
| 8 | defend against an intruder (004c5f70) | task 9 | attribute 15 |
| 9 | look for intruders (004c5cf0) | before the producers | 1 |
| 11 | Preacher to a spot (004c8c50) | command 1074, task 9 | 1, a Preacher, 5 free slots |
| 13 | Spy sabotages a building (004c9340) | producer 9 | attribute 23, a Spy |
| 14 | Shaman walks and casts at a marker (004c9580) | command 1064 | 1 |
| 15 | one Warrior or Firewarrior guards a random own cell, only while under half of them guard (004c8fe0) | task 9 | 1, a Warrior or Firewarrior, 5 free slots |
| 16 | crew a Boat House or Balloon Hut (004c9920) | producer 4 | 1, and 5 free slots |
| 17 | fetch a stranded person by vehicle (004c9bf0) | producer 6 | 1 |
| 18 | bring an empty vehicle home (004ca320) | producer 7 | 1 |
| 19 | park or unload vehicles (004caac0) | producer 8 | 1 |
| 20 | attack (004cb400) | command 1059 | attribute 25 |
| 24 | guard or patrol markers (004cedd0) | commands 1083, 1084, 1092 | no test |
| 25 | gather everybody at a marker, also the Shaman and people at work (004cf2e0) | command 1086 | no test |
| 26 | worship near a marker (004cf4c0) | command 1096 | no test |
| 27 | Firewarriors tour markers in boats or balloons (004cf970) | command 1101 | no test |
| 28 | guard the Shaman (004d04c0) | command 1102 | 1 |

- `task_types_allowed` (tribe+0x59a) has one bit per type. Script command `1028 + type` switches it (types 0 to 20, 22, 23; 1038 is the Shaman defence post instead). The bit only blocks **new** tasks; a running one continues.
- Commands 1064, 1082, 1083, 1084, 1086, 1092, 1095, 1096, 1097, 1101, 1102 and 1107 call no test of 004627f0: the bit is ignored, and only 1064 and 1102 keep to one task of their kind. They just need a free slot. Commands 1059, 1074 and 1075 do test.
- "5 free slots" means more than 4 of 10 are free.

### Selecting people

Only one task at a time may hold the tribe's selection (tribe+0x596 bit 1, owner +0x5b3, 10 = nobody). `acquire_task_selection` 004f5c80 sets the next phase only when the lock is free or already held. Attacks (type 20) take it first: other tasks wait while an attack is in phase 2, 7, 11 or 14. (**Quirk:** 004f2290 reads the travel byte +0x26 of the waiting task, not of the attack. If that leftover byte is not 0, it waits for phases 3 and 15 instead.)

Chosen people enter state 14, which gives them the selection mark (+0x7a bit 0x80). The task queues orders, releases the lock, gives the orders to everybody of the tribe with that mark, then puts all people in state 14 back in their default state. `command_delay` (tribe+0x5b1) is set to 20 each time but **nothing reads it**. The step after a selection simply follows on the task's next visit.

**Quirks, the lock stays taken:** a worship task (26) that finds nobody starts over without releasing it. A land attack on a Shaman with attribute 34 = 2, or 3 without a waypoint, keeps it for the whole hunt (004cba5d; 850 turns in one emulator run), and its people stay in state 14 for one visit. All other tasks that need people wait that long.

`select_computer_person` 004f7dc0 returns one person, `select_computer_people` 004f8490 up to 100 into the shared list at 00a0d108 (distance, object number). Both skip the Shaman, ghosts, people needed by a vehicle, and the crew of a full workshop. A person qualifies when idle and unassigned (+0xaf = 0), or by a flag:

| Flag | Meaning |
| ---: | --- |
| 1 | also people on their way into a school (person+0x76 bit 0x800) or in training there (bit 4), and those a task sent to a workshop. Without this flag they are never taken |
| 2 | also guards and patrols, and Preachers preaching inside the base (0x10 excludes those Preachers) |
| 4 | also builders (order 6) |
| 8 / 0x20 | not from the "inside a school" group / not from any building group |
| 0x40 | not from Towers |

- Candidates are visited by the group in bits 12 to 14 of person+0x76, set by 004f42c0 for one tribe per turn: 0 free, 1 building, 2 in a large Hut, 3 in a Hut with room, 4 in a full Hut, 5 in a training building, 6 anything else.
- The single pick returns the **first** candidate within 18 packed units on both axes, else the nearest by |dx|+|dy|. The group pick sorts by |dx|+|dy| over all groups; ties keep the visiting order.
- "Idle" means state flag 8 (table 005a6f78): states 1, 13, 17, 18, 19, 21, 30.

### Producers (table 0059d878, copied to tribe+0x36e)

12 records of 20 bytes: id, function, number of calls, priority, group size. Start order `1 | 0 3 4 5 6 7 8 9 2 11 | 10`. Each opportunity first tries task 9, then calls producers in order until one succeeds. With no free slot nothing is called. Every call counts, also failed ones. Then one pass of neighbour swaps moves less-called producers forward inside the middle group. So building always goes first, bringing converts home always last.

| Id | Function | Asks for |
| ---: | --- | --- |
| 0 | 004e5900 | converting, if any wild person lives |
| 1 | 004e5580 | a building |
| 2 | 004e5bf0 | a Tower crew. A full Tower also counts if it holds no Firewarrior and the tribe has one; task 7 then ends at once if a Preacher or the Shaman is inside, and throws anyone else out |
| 3 | 004e59a0 | training |
| 4 | 004e5ca0 | a vehicle workshop crew |
| 5 | 004e5950 | housing: first an idle person outside; else someone in a large Hut or alone in a Hut |
| 6, 7, 8 | 004e5ee0, 004e5f30, 004e5f80 | vehicle tasks 17, 18, 19 |
| 9 | 004e5c40 | Spy sabotage of a random building of an enemy tribe. The choice is uneven (004f6040): draw random % (tribes - 1), then take the last enemy among tribes 0 to that number. So the last tribe is never chosen, and with no enemy in that range nothing starts |
| 10 | 004e58b0 | converts home (person flags4 bit 0x40000) |
| 11 | 004e5810 | wood, only if the script switched it on (command 1165); command 1166 sets inner and outer search radius and centre |

## Attributes

48 bytes per tribe at `009607ea + 48 * tribe`; script value `1000 + n`. All start at 0 except 43 = 12. The first 48 bytes of a `cpatr*.dat` file are thrown away at load; only the script sets attributes. Percentages in brackets are of the population.

| n | Meaning | n | Meaning |
| ---: | --- | ---: | --- |
| 0 | search distance for wild people, packed units | 24 | disguised Spy found after standing still this many turns (person+0x87) |
| 1, 2, 3, 4 | wanted Spy Huts, Temples, Warrior Huts, Firewarrior Huts | 25 | attacks at once |
| 5, 6, 7, 8 | wanted Spies, Preachers, Warriors, Firewarriors (%) | 26 | unload balloons at the regroup point; used up like 22 |
| 9 | building tasks at once | 27 | Spies in an attack renew their disguise every 4n visits; must be a power of 2 |
| 10 | wanted housing places | 28 | attack goes home below this % of the number of people the script **asked for**, not of those found |
| 11, 12, 13 | share of Braves, Warriors, Preachers in a group (%) | 29 | attack goes home when the own base has an intruder |
| 14 | cells added to the base radius | 30 | random direction for the building search |
| 15 | defence tasks at once | 31 | between alarms, send a Preacher or a patrol |
| 16, 17 | share of Spies, Firewarriors (%) | 32 | extra Blasts, and Lightning by commands 1125 and 1127, every 4n turns; 0 = none; must be a power of 2 |
| 18 | not read by the program, scripts only | 33 | most people trained at once |
| 19 | non-zero: the Shaman joins attacks | 34 | attack grouping, see Attack |
| 20, 21 | crew the Boat House or Balloon Hut while the tribe has at most population / n boats or balloons; 0 = never | 35, 36 | wanted Boat Houses, Balloon Huts |
| 22 | attackers never take a vehicle on their own (person flags3 0x2000, read by the route builder 004ea970); used up by the next accepted attack | 37, 38 | idle boats, balloons kept with a driver |
| 23 | Spy tasks at once | 39 | attack regroups this many cells before the target, 0 = 20 |
| | | 40 | chance in % to unmask a Spy |
| | | 41 | conversions count as attack damage |
| | | 42 | attack leaves without gathering at the base; used up like 22 |
| | | 43 | turns between two spells |
| | | 44, 45 | dismantle a useless Boat House; one was found |
| | | 46 | do not train Preachers in answer to Preachers |

## Building

The **base** is the cell where the tribe's Shaman stood in the level file (tribe+0x5a2) until the first ordinary Tower site is accepted. Then it becomes that site's entrance (tribe+0x36a, byte +0x5b4 = 1) for good, and the base radius starts at 0. Towers placed by the level, or by command 1082, do not count. The base radius (+0x36c) is half the packed distance to the farthest own building, which is its distance in cells, plus attribute 14. From then on it only grows.

`request_building` tries in this order: a Tower if none exists (unless switched off by 1109), a Tower while no base is set, schools in the order Warrior, Spy, Temple, Firewarrior by their target numbers, Boat House, Balloon Hut, and last a small Hut while housing places are below attribute 10. The count of a building type includes unfinished ones, plans and requests that still search. Housing places add the capacity of every finished Hut (3, 4, 5) **and Tower** (1), plus that of every building plan of these kinds. The plan object stays until 40 to 80 turns after the building is finished. So a Hut under construction counts through its plan, and a just finished one counts twice for that time; no Hut is requested then. Requests that still search for a site do not count.

Task 0:

- Command 1069 sets a cell where ordinary Towers are searched instead of the base. Command 1082 starts at its own cell. The search never tries the start cell itself (`spiral_cell` 0 is the first ring).
- It tries 40 spiral cells per visit, at most 2000, with a fixed random rotation of the building. A Boat House (13, 14) tries 10 cells per visit, at most 3500, in all four rotations, and needs 100 connected water cells in front.
- At most 5 valid cells per visit get a walking route test. Command 1094 limits the search to one side: 1 to 8 = y>=, y<=, x>=, x<=, y>=x, x+y>=0, x+y<=0, y<=x, relative to the search centre.
- Crew: 2 Braves that are really idle. Each visit with fewer than 2 workers adds 1 to a counter that is not reset by better visits. The 17th such visit picks a new crew of up to 2 and starts the count again.
- No progress for more than 200 turns: a wood task is started for the site.

Wood (task 1): walks the spiral, 40 cells per visit, to a tree or to an own idle person carrying wood. Sends up to 2 Braves with orders 7, 3, 9 (gather, walk, drop).

Housing (task 3) picks, in list order: the last small or medium Hut within 10 cells with exactly one free place; else the nearest within 10 cells; else the last Hut with room.

`swap_hut_residents` 004c6760 acts for one person per 64 turns. The first large Hut with a resident sends him to the first small or medium Hut with room, ready to grow or not. If that Hut is full, has no Brave, and he is a Brave, he changes places with one of its residents. A small or medium Hut that is ready to grow but holds no Brave sends one person to a small or medium Hut that has room and is not ready.

## Training

A type is a candidate when its building is allowed and finished, and fewer people of it exist than attribute % of the population. One candidate is drawn at random. The request needs as many idle people **plus builders** (order 6) as the school has places, which is 1 for all schools. Amount: target - existing - already committed, at most attribute 33. Command 1095 gives a fixed amount without that limit. At the start, everyone in the school who is not a Brave is thrown out, and one more if it is full. The task waits until the school is full or 300 turns pass.

## Defence

- **Task 9** checks one enemy tribe per visit, people first, then buildings. An intruder is anyone in a cell of the own territory (cell byte 0xf, bit tribe+4). One search ends at the first intruder and starts at most one defence task. The target must be more than 5 cells from every running defence task. The radius and marker of commands 1066 and 1067 are stored but have no effect.
- An intruder sets tribe+0x596 bit 8, and bit 4 ("base under attack") if attribute 15 is not 0. Bit 4 clears after a clean search.
- A Spy disguised as this tribe costs one random draw. With chance attribute 40, or when he stood still for more than attribute 24 turns, all Spies in 3 x 3 cells lose their disguise.
- **Force** (004f4030, 9 x 9 cells): B = Braves and Spies, W = Warriors and Shamans, F = Firewarriors, P = Preachers. Invisible people are not counted. Needed Warriors `(B/4 + W) * 133%`, Firewarriors `F * 133%`, Preachers `(F + W)/4 + P * 133%`. When P > 0 and the tribe has no Preacher: F grows by P if it has Firewarriors, else the task is dropped. Unless attribute 46 is set, missing Preachers are trained: twice as many as are missing, but at least 10 Braves stay.
- **Task 8** selects Braves, Warriors, Firewarriors, Preachers, one kind per visit. **Bug:** chosen Firewarriors are added to the wanted number instead of subtracted (004c61df). Missing people are asked again as Firewarriors, then Warriors.
- At its start, with attribute 32 set and 50000 mana more than Blast costs, the Shaman casts Blast at the target if it is in range.
- The group attacks around the target cell, moves once to the first fight, then hunts anything within 7 cells. With nothing left it walks back to the base.
- **Answer to Firewarriors:** when a shot of theirs hits a person in own territory, the cells of the victim and of the shot at impact are stored (not the shooter's). If the tribe has no guard task (type 24), no defence task near and fewer than 5 Firewarriors within 4 cells, a type 24 task sends 4 Firewarriors to the free cell near the victim that is closest to the shot. **Quirk:** that task still uses marker 0 for the rest: people already guarding marker 0 are subtracted from the 4, and those nearest to marker 0 are chosen.

**Shaman defence post** (command 1038 with x, y): while no convert task runs and she is free, the Shaman enters the first own Tower on the post's cell or the 9 spiral cells after it, else stands near the post. State at tribe+0x474; it restarts on every turn divisible by 256.

## Attack (type 20)

Command 1059 takes: tribe, people, target kind (1070 marker, 1071 building, 1072 Shaman), building model or marker, damage, three spells, travel (1078 land, 1079 boat, 1080 balloon), keep a Brave as driver, waypoint marker, spell marker, one more marker that is never read. A missing building or Shaman is replaced by a random building (never model 10), then a random person. Command 1122 tests whether a target can be reached (1 yes, 0 no, -1 nobody or no target). It can store its chosen target for the next 1059, but only when the answer is 1.

| Offset | Meaning | Offset | Meaning |
| --- | --- | --- | --- |
| +0 | damage done | +0x22, +0x23 | target kind, building model |
| +4 | clock since the last order | +0x24, +0x29 | vehicles needed, vehicle model |
| +8 | visits; gates retargets and spells | +0x25 | recruiting step |
| +0xc | people recruited | +0x26 | travel: 0 land, 1 boat, 2 balloon |
| +0xe | waypoint cell, 0xffff none | +0x27 | keep a driver |
| +0x10, +0x12 | attack cell, regroup cell | +0x2b, +0x2c, +0x2d | attributes 28, 29, 34 |
| +0x18 | script variable for the result | +0x2e | empty searches, or a wait |
| +0x1a | first target cell | +0x2f | spell marker, -1 none |
| +0x1e | target tribe | +0x31 | bit 0 attribute 22, bit 1 attribute 42 |
| +0x1f | 3 spells | | |

- **Damage** adds points for each enemy killed by the group (Brave 1, Warrior, Preacher and Spy 2, Firewarrior 3, Shaman 5) and 1 per hit on a building. Kills are matched by person+0xaf (slot + 1). **Bug:** 004f3190 ignores value 10, so an attack in the last slot counts no kills.
- **Result:** a script variable chosen by command 1081 receives: 0 started, 1 type off or too many attacks, 2 no free slot, 3 no target, 4 nobody to send, 5 ended without another code, 6 no vehicles, 7 route blocked, 0x33 group lost, 0x34 went home. Not setting 1081 overwrites variable 0.

### By land

| Phase | What |
| ---: | --- |
| 2, 3, 4 | take the lock, recruit |
| 5, 6 | walk to the base, wait |
| 18, 19, 20, 13 | cast Invisibility or Shield on the group |
| 7, 8, 9 | leave, by the waypoint if there is one |
| 21, 22 | cast at the spell marker before leaving |
| 10 | walk until one member is within attribute 39 cells |
| 11, 12, 6, 14 | regroup where that member stands |
| 15, 16 | first attack orders, fight |
| 17 | chase a Shaman, instead of 10 to 16 |
| 6, 23 | walk home, end |

**Recruiting.** First the shares by attributes 11, 12, 13, 16, 17, then the Shaman (attribute 19), then anybody until the number is reached. All are taken nearest to the base cell (004f6020: the base, else the Shaman's start cell). Where the Shaman or her defence post is does not matter. Selection flags are 7, so pupils, guards and builders are taken too. At the end **everybody** of the tribe in state 14 gets the task number (+0xaf = slot + 1), picked or not.

**Waiting (phase 6, 004d14f0).** Ends when every member stands still (`speed` 0) and is idle, fights or preaches, or after 1800 turns. One member who fights (state 25, 29) or is in the air ends it at once. The walk home uses the same phase, so the slot can stay used for 1800 more turns, but a fight on the way frees the whole group.

**Blocked routes.** In phases 6 and 10 a member whose route failed (004f39f0) leaves the task and rests where he is. Result 7 comes only when the last member is lost this way in phase 10.

**Walking (phase 10).** Any fight, or a member in the air, jumps to 15. After 1800 turns the group regroups anyway. **Bug:** the regroup cell is then never written, so the group walks to the cell an older task left at +0x12.

**Rescue.** On every visit in any phase above 5, the first member in the tribe's list who is being converted (state 23) gets help: the last Preacher of the group in that list, else its Shaman, attacks around his cell (order 19, extents 4 x 4). Distance does not count. The order is given again on each visit, so it starts over each time. The helper is marked with person flags3 0x2 until he is idle in phase 16.

**Attribute 34:** 0 stop at the waypoint, 1 walk through it, 2 stop there and then attack without regrouping, 3 walk through it and attack without any regrouping.

**Spell marker (phases 21, 22).** Left out when a waypoint is still set and attribute 34 is 1 or 3. Only the **first** of the three spells can be cast at the marker, once, on a visit divisible by 8. On the next visit the Shaman walks home and leaves the group if no other spell is left or none can be paid. Then the group waits 32 more visits.

**First attack orders (004ce0a0).** Brave, Warrior, Firewarrior: order 19, extents 8 x 8. Spy: disguise as the target tribe (16), then 19. Preacher: preach at the attack cell (17). Shaman: walk there (3).

**The fight (phase 16).** The group looks 7 cells around the attack cell for up to 10 enemies and 10 buildings. Then 004ce2c0 goes through all members on each visit. Single attack orders are order 19, extents 4 x 4.

| Member | What he does |
| --- | --- |
| Brave, Warrior | idle: attacks the first enemy found, else the first building |
| Firewarrior | the same, but the first Preacher found comes first |
| Preacher | first visit, and later when idle: preaches at the attack cell. Preaching to nobody, he moves to the first enemy, else building, when `(id + visits) & 63 == 0`. With an attack order he goes to preach at the first enemy, unless he is a rescue helper |
| Spy | first visit: sabotages (order 15) the target building. If that burns, or there is none and he is idle, the first building found that does not burn. Later, when idle, the next one. No building found: walks home and leaves the task |
| Shaman | idle and more than 5 packed units from the attack cell: walks there. Casts on every 4th visit. If the best target is out of range, it becomes the new attack cell. No usable spell left: walks home and leaves, on the first visit if the script gave none. A spell she cannot pay for is dropped from the list |

- A Preacher's place (004f5770) is the wanted cell, else the first of 24 spiral cells around it. He must be able to stand there, and no own Preacher may preach there. No cell is given out twice in one visit.
- Person flags4 0x40 means "first visit done". Someone who leaves still counts as a member for that visit.
- Nothing found: the attack cell moves to a random point up to 32 packed units from the first target (14 by vehicle), with two random draws, also on the visit on which the group then goes home. Nothing else in this phase draws.
- The group goes home after more than 32 empty searches in all, enough damage, too many losses (attribute 28), or by attribute 29. Dead members and drivers kept for a vehicle do not count for attribute 28. When nobody counts, the task ends at once with result 0x33.
- Every fourth visit of phases 10 and 16 the attack cell moves to the first building found that is of the wanted model, or a Tower whose **first** place holds a Firewarrior or Preacher (004f2e40). In phase 10 the search is around the first member.
- With a spell marker, phase 6 also moves the attack cell this way, and the Shaman already casts there. She leaves there only if the script gave no spell at all, and keeps spells she cannot pay for.

**Chasing a Shaman (phase 17).** Everybody gets order 28 on her. **Bug:** the task asks whether a member has order 4 instead, so each visit gives every member who is not fighting or being converted a new order 28, and he starts again. While she is inside a building it is order 19 around it, and that test is right. The own Shaman casts at her on every 8th visit instead. If the target boards a vehicle, the group goes on to phase 16 against a random building or person of her tribe. If she is gone, or all members are idle, they go home with result 0x34 and the task ends without waiting.

### By boat or balloon

Vehicle attacks run 004cceb0 with other phase numbers: 2 reserve vehicles, 3 and 4 recruit at most what fits in them, 6 to 10 gather and cast on the group, 11 and 12 board, 13 and 14 travel to the waypoint and wait there (balloons unload with attribute 26), 15 to 17 attack as above, 18 end. Drivers get no attack orders. The way home is not waited for. An attack on a Shaman who sits in a vehicle is always changed to boats.

## Guard markers

Command 1091 fills one of 10 entries (tribe+0x476, 8 bytes): marker, second marker or 0xff, Braves, Warriors, Firewarriors, Preachers. Command 1092 starts one task for up to four entries. Each entry first subtracts people already guarding there, taking Braves off the wanted numbers first, then Warriors, Firewarriors, Preachers. One marker: Preachers walk there, all others get a guard order (11). Two markers: two guard orders, which become a patrol. Task arrays: +8 marker[4], +0x10 second[4] (u16), +0x18 Braves[4], +0x1c Warriors[4], +0x20 Firewarriors[4], +0x24 Preachers[4], +0x28 step, +0x29 entry.

Command 1117 before 1092 marks the chosen people as taken (+0xaf = 99) so no task uses them; they enter the building at the marker if there is one. 1116 frees them. 1093 sends guards of entries home. 1083 (one marker) and 1084 (two) guard without an entry; their last word 1088 asks for ghosts, 1087 for normal people.

Guards of the Shaman (task 28) have order 30. Script value 1238 is their number (004f3350), command 1103 sends them back to the base.

## Spells

The list at tribe+0x4c6 has 8 entries of 12 bytes, set by command 1108: +0 extra mana to keep (u32), +4 never read, +8 spell, +9 range now, +0xa least enemies, +0xb 1 = only in own territory, 0 = only outside.

`step_computer_spells` 004d0860 does in order: with attribute 32 and 50000 mana more than Blast costs, Blast at the Shaman's own cell when she fights, or, after a Firewarrior shot hit her (switch 1123), at the best cell around her; Lightning at the enemy Shaman (1125), then at Towers with a Firewarrior or Preacher (1127), both against the tribe of command 1162, only with attribute 32 not 0 and only for the normal price; then the list.

- An entry is usable when mana covers its price, its extra mana and the spells still reserved by the attack she takes part in.
- 80 spiral cells around the Shaman are searched per turn, out to the longest usable range. A cell with a visible enemy goes into 4 target slots. **Quirk:** the first one fills all empty slots with the same cell (004d0f0a), so a second group is seen only after a slot is free again.
- When `turn & 15 == 0` and she can cast, the slots are emptied in order up to the first one that still has an enemy near; only that one may cast. Enemies in 9 x 9 cells are counted; inside own territory only Warriors, Shamans, Preachers and Firewarriors count towards the least number. The first castable entry in list order is cast. The slot is empty afterwards, cast or not.
- During the search, an enemy Preacher holding a sermon in range is hit at once with Blast, else Swarm, else Lightning.

`choose_spell_target` 004f4680: Blast and Hypnotise take the cell (centre or 48 around) with the highest sum of +1 per enemy, -1 per anyone else not wild. Lightning, Tornado and Firestorm need a sum over 5 or a finished enemy building within 224 cells. **Quirk:** for a crowd in a neighbouring cell they still aim at the centre. Burn, Swarm, Invisibility, Erode, Land Bridge, Earthquake, Flatten, Volcano and Shield take the centre as given; Convert, Armageddon, Bloodlust and Teleport are never cast this way; Ghost Army, Swamp and Angel need a cell without a building.

- **Use limit** (command 1172): each spell may be cast as often as its stock size. One use returns after `64 * interval` turns; command 1173 sets the interval, default 1. Table at tribe+0x53e, 4 bytes per spell: used, interval, timer.
- **Shore Blast:** at a cell 24 to 78 on the spiral that lies on a coast and has more enemies than others, Blast lands one cell inland to push them into the water. Needs 50000 mana more when the tribe has under 10 people.
- **Convert** (task 2): of 64 map squares of 16 x 16 cells the one with most wild people wins, then the nearest. Its centre must be within attribute 0 of the base cell, in a straight line. The target is the average place of its wild people. If the Shaman cannot walk there and the tribe has no boat or balloon, the task ends. She walks there, then moves the target by 3 cells to denser spots. On the way she casts when the 7 x 7 cells around the target hold 4 or more and are in range; once standing, 1 is enough. With fewer than 4 there but 5 or more around herself, she casts at the target **without a range test**. She gives up after 600 turns. She needs the full mana price even when the tribe has a free cast in stock, which attack spells would use. The request does not look at mana, so a poor tribe waits those 600 turns. Command 1073 sets the first target.

## Last stand

Command 1221 stops the script and the computer player of the tribe and sends everybody against the Shaman of the local player (0041ca10, 0041cc20, 0041cb40). Seen in Mission 5.

- At the start all but the Shaman leave their vehicles, ghosts are removed, Spies lose their disguise, an Angel keeps 32 to 95 life, and hypnotised people have 8 to 71 steps of 8 turns left. The body of a dead Shaman is removed, so she does not come back.
- All people share **one** order record: order 28 on the enemy Shaman. When she is dead it is order 3 to the first building, else the first person of her tribe, else to the own start place. If no record is free, the next person tries again.
- The order has flag 0x40, so Preachers attack her too.
- Every 16 turns: new orders only if she has died or has come back since the last ones.

## Flags of a computer tribe (tribe+0x596)

2 selection taken, 4 base under attack, 8 intruder seen in this search, 0x10 marker for task 9 (no effect), 0x20 Tower cell set, 0x40 convert target set, 0x100 Shaman defence post, 0x400 no automatic Towers, 0x800 next marker task takes people, 0x1000 Shaman was shot, 0x2000 Blast shooters, 0x4000 Lightning at Shaman, 0x8000 Lightning at Towers, 0x10000 next building count includes unfinished ones, 0x20000 gather wood, 0x40000 spell use limit, 0x80000 answer to Firewarriors wanted.

Script switches, on / off: automatic Towers 1110 / 1109, Blast after a shot 1123 / 1124, Lightning at the Shaman 1125 / 1126, at Towers 1127 / 1128. 1065 clears the marker of 1066. 1089 and 1090 do nothing.

The step order of the vehicle tasks 17, 18, 19 and 27 is only read from the code, not seen in the running program.
