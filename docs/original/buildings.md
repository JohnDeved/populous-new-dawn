# Buildings, plans, wood and scenery

Checked against the decompiled C, the disassembly, the data files and the emulated original. "(unchecked)" marks the few exceptions. One turn is 1/12 second. A cell is 512 units wide. Angles run 0 to 2047, one quarter turn is 512. Flag bits are given as values. Wood is counted in units of 100 per log. Offsets such as 0x9c are into the 179-byte object record.

## How it works as a whole

1. A **plan** (class 9, model 1) is one object that lies on the ground cells of the future building. It exists before the building and is made again for every repair, burn or dismantling.
2. Builders register at the plan with order 6: at once if they were selected when the plan was placed, else idle Braves nearby join later. The plan hands each of them a task number. The builders level the ground, clear it and bring the first log.
3. When the site is empty, flat and holds 100 wood, the plan makes the **building** (class 2) in state 1. It turns into state 2 when the plan holds the full wood cost. Wood is the only measure of progress and of health.
4. Damage never lowers a health value. Every 2000 points of damage take 100 wood out of the plan. No wood left means the building is gone.
5. Finished buildings run their job once per turn: huts grow people and themselves, schools convert, workshops make boats, towers and huts call people in.

Order of one building visit, `step_building` 00403280:
settle footprint (first visit) > queue delay > ground change > ignite flag > entry jam > shake > assault check > self-destruct damage > apply damage > clean training queue > state handler. In state 2 the order is: call people in, or train, or launch; then hut upgrade; then birth; every 32 turns the chimney smoke. A Vault is not visited with the others but after all of them (bit 0x40 of `level_flags_1`, see [state](state.md)).

## Models and the building table

Table at 005a7228, 76 bytes per model, index = model. `levels/constant.dat` overwrites part of it at startup (`read_levels_const` 0049c1a0; name list at 005aa5f0). **The values in the exe file are not the values in play.** Always dump the table from a running game.

| Model | Original name | Wood | Slots | Notes |
| ---: | --- | ---: | ---: | --- |
| 1, 2, 3 | Tepee stage 1, 2, 3 | 300 | 3, 4, 5 | Huts. Population value 3, 5, 7 |
| 4 | Drum Tower | 500 | 1 | No "near own building" rule |
| 5 | Temple | 800 | 1 | Makes Preachers (person 4) |
| 6 | Spy Train | 800 | 1 | Person 5 |
| 7 | Warrior Train | 800 | 1 | Person 3 |
| 8 | Super W Train | 800 | 1 | Firewarriors, person 6 |
| 9 | Reconversion Centre | 300 | 1 | Unused, no model |
| 10, 11, 12 | Wall, Gate, Ignore | 200, 500, 500 | 0, 4, 3 | Unused |
| 13, 14 | BoatHut 1, 2 | 500, 1100 | 4 | Vehicle 1, 2 costs 400, 600 wood |
| 15, 16 | AirHut 1, 2 | 1100, 800 | 6 | Vehicle 3, 4 costs 300, 1000 wood |
| 17 | Guard Post | | | Only a menu entry; the object is class 10 model 16 |
| 18 | Library | 0 | 0 | Vault of Knowledge |
| 19 | Prison | 0 | 1 | Only one, in Mission 15. Blue's Shaman sits in it (person state 42): she cannot be selected and takes no orders |

Schools hold **one** person. The exe says 5, but `read_levels_const` replaces the slot count of every training model with the `CONV_*` value of the person it makes, and those are 1. A live run shows one trainee inside and the rest in the queue.

Column names are in the names file (`building_type`). What they do not say:

- Damage per 100 wood (0x2e) is 2000, Prison 22000, Wall 16000.
- 0x33 is the size index of a hut (0, 1, 2) and at the same time the socket for smoke and panels.
- Builders: 0x12 is the minimum to go on, 0x14 the number of slots, 0x16 the number at which idle Braves stop joining.
- 0x1f is the most builders that level at once. Half of it may cut trees.
- 0x42 is the ground step of one hammer strike: first hut 40, others 24.

No reader was found for 0x1e, 0x28 to 0x2c (`CONV_TIME`) and 0x30.

| Flag 0x48 | Meaning |
| --- | --- |
| 0x1 | Trains people |
| 0x20 | Housing: calls people in (huts, tower) |
| 0x40 | Workshop |
| 0x100 | Hut 2 and 3: counts as own ground even while under construction |
| 0x200 | Needs a shore (boat house) |
| 0x400 | Births |
| 0x800 | Uses the waiting queue (schools, workshops) |
| 0x1000 | Smoke when occupied (huts, tower) |
| 0x2000 | Three random looks per tribe |
| 0x4000 | 3D object + tribe number |
| 0x8000 | Cannot be damaged (Vault, Prison). `init_building` clears it again on the Prison |
| 0x10000 | Cannot burn |
| 0x20000, 0x40000 | Ground uses the average height, not the lowest; border cells are graded too (Vault, Prison) |
| 0x80000 | The first loss of wood destroys it (Prison) |
| 0x100000 | People of any tribe may enter (Prison) |
| 0x200000 | Set on models 6 and 13 to 16; no reader found |

## Building fields and states

Offsets are in the names file (`building`). What they do not say:

- The anchor (0x7a, 0x7c) is the map corner of the cell the building was placed on. Shape, door and placing start there.
- The object position is near the middle (`building_model_position` 00403d50). The building is in the object list of that one cell only. So everything that searches cells for objects (Swarm, Volcano, Earthquake, the extra hit of a Blast wave) finds it only there. The ground cells hold its id on the whole footprint.
- 0x63 is the 3D object of the finished building. Huts: 107 + 12 x (random family 0 to 2) + 3 x tribe + size index. An upgrade adds 1, so the family stays.
- Stage 0x78: 4 = finished, else `(wood * 4 - 1) / (cost - 1)`, at most 3. It is only updated when wood changes, so a new building shows stage 0 with 100 wood.
- 0xa4 is birth work in huts, wood in workshops, the trigger id in Vaults. 0xa0 is growth in huts, a list link in schools.
- Occupant slots (0x86) do not shift. A free slot is 0.
- Damage waiting at 0x9e shrinks by 1 every 4 turns.
- 0xab delays the queue: 12 turns after someone left, 16 after someone was called.
- The **rest point** of a building is not in front of the door but beside it: one cell from the outside point in the direction building angle + 512 (checked in the emulator), then the middle of that cell. Newborn, trained and leaving people go there.

Flags 0x9c: 0x2 shaking, 0x4 set every 32 turns (no reader found), 0x8 finished and open, 0x10 under assault, 0x20 workshop has staff, 0x40 self-destruct (adds a random 24 to 151 damage per turn), 0x80 training runs, 0x400 has just trained someone, 0x2000 queue must close up, 0x4000 birth due, 0x8000 is being dismantled.

| State | Meaning |
| ---: | --- |
| 1 | Under construction or damaged. Closed; nobody can enter and it does no work |
| 2 | Finished |
| 3 | Ground collapsed. Two turns: people out, then debris (substate 1) or a sinking object (substate 2) |
| 4 | Burning |
| 5 | Vault closing and sinking |
| 6 | Follows a linked object. No code that starts it was found (unchecked) |

## Shapes

`objects/shapes.dat`: 64 records of 48 bytes, then the masks. The four signed bytes at 0x2c of a 3D object record name its shape for each quarter turn.

| Offset | Meaning |
| --- | --- |
| 0, 1 | Width and depth in cells |
| 2, 3 | Offset of the anchor cell from the first cell, in units of 256 (2 = one cell) |
| 4, 5 and 6, 7 | Point inside and point outside the door, signed, units of 64 from the first cell |
| 0x08 u8[18] | Six sockets x, height, y. x and y in units of 32, height in units of 16. 0 to 2 smoke, 1 the person in a tower, 3 to 5 hut annex. Vault: 0 prayer panel, 1 reward picture |
| 0x1a u8[18] | Six fire points x, flame size, y. All zero = no fire point. Damage smoke picks one at random, up to the first with y = 0 |
| 0x2c u32 | Mask offset counted from the end of the records (byte 3072), pointer in memory. One byte per cell, row by row |

At quarter turn 0 the door faces low y.

| Mask bit | Meaning |
| --- | --- |
| 0x01 | Building stands on the cell |
| 0x02 | Ground corner that must be level (corner = low x, low y of the cell) |
| 0x04 | Border. Must hold no scenery that blocks building; the queue walks on it |
| 0x08 | Dock cell: must be land with water within 2 cells |
| 0x10 | Cell where a boat starts. The air huts have one too; it must exist but its place is not used |
| 0x20 | Cell where a Spy stands to sabotage |
| 0x80 | Dock corner that must be at height 0 |

- `data/smoke.txt` moves sockets 0 to 2 of towers and huts of the Red, Yellow and Green tribe. Columns: object (0 to 2 towers, then 27 huts), quarter turn, X, Y, Z, multiplied by 4. The file's Y is the height. Blue uses the sockets as they are. Loaded by `load_smoke_offsets` 00404640.
- Ground cells store the building or plan id in the low 10 bits of cell+8. Cell flag 0x200 = building, 0x400 = plan.

## Placing a plan

Player commands:

- 0x0e places a plan: arg2 = cell, arg1 = model + 256 x quarter turn.
- 0x11 cancels the plan on cell arg2, whoever owns it: only the interface checks that. Wood already delivered is lost. The builders stand still for 24 turns (state 35) and go on with their next order.
- 0x69 (arguments as 0x0e) removes the tribe's own plans without a building under that footprint. The interface sends it for a click where the preview is red because of such a plan.
- 0x40 switches dismantling of building arg2 on (arg1 = 1) or off. On: the occupants come out with order 10, and orders others hold for this building become order 10. Off: these orders end.

`can_place_building` 004b9a20 returns yes only if all of this holds:

1. Buildings plus plans of the tribe are fewer than 80.
2. No scenery that blocks building (models 9, 12, 14 to 16, 18, 19; not trees) lies on a border cell. Every cell with mask bit 1 passes `building_cell_valid` 0044ee50. The first failing test sets one tribe flag, which picks the message: scenery in the way 0x20000000; start site 0x4000000; burnt ground 0x8000000; fog, humans only, 0x40000000; other building 0x800000; too steep 0x10000000; water 0x1000000.
3. "Too steep": the height range of a cell is more than 160. A computer tribe also tests the 8 cells around it.
4. No other building or plan on the cell or the 8 cells around it. A **tower plan** of another tribe does not block.
5. All 9 cells around a normal footprint cell are land.
6. At least one footprint cell has own ground at distance 4: a finished own building, an unfinished hut 2 or 3, or the own start site. The test walks **only the square ring at exactly that distance**, not the area inside. The boat house also tries distance 6. Tower, wall and gate skip this rule.
7. The cell outside the door is free to stand on.

What happens when the plan is placed (`apply_plan_to_ground` 004b9190):

- Foreign tower plans anywhere on the new shape, border included, are removed first, even if no object record is then free for the new plan. Their builders get state 35.
- **Every selected person** of the tribe gets order 6 at once, whatever his kind (004ba9b0). The chain counter is the one of the Guard Posts: the first plan clears the old orders, the next ones are added behind it, from the ninth on nobody gets an order. Command 0x7a resets it.
- All resting people (state flag 8) in the 8 x 8 cells around the plan, offsets -4 to +3, get state 35 and look up for 24 turns: **of every tribe**, Shamans too (004e3300).
- The plan object moves from the clicked cell to the middle of its shape. The cell outside its door carries cell flag 0x4000 as long as the plan exists.
- Guard Posts do not block. Only the preview turns red over one.

The preview of the building tool writes into the cell flags (0x10, 0x80 under the pointer, 0x100 not allowed, 0x800 door) and clears bits 22 to 30 of the tribe flags. Both are part of the game state: keep the tool closed when comparing states.

Target height (`building_plan_height` 004b8220) = average of the graded corners, rounded to a multiple of 64, between 64 and 1024; exactly halfway goes down. With bit 0x4000 of `level_flags_1` it is the height at the outside point, rounded the same way. Dock models use 1.

## Plan and builders

Plan state 1 = no building yet, 2 = linked to a building.

Task number of a builder = person substate in order 6 (`step_building_order` 00495520): 1 walk to the site, 2 wait or hammer, 3 clear scenery, 4 send own people away, 5 and 6 enemies and creatures (both do nothing and return to 2), 7 fetch wood, 8 level, 9 leave the site. Within a task, person+0xa8 is the phase and 0xaa = 0 in task 2 means "free for a new job".

**State 1**, `step_unbuilt_plan` 004b8470, every 16 turns:

- It counts needs in a table of byte pairs at 005a80c0, in this order: wood below 100, uneven ground (error above 1), scenery, own people, enemies, creatures, builders still on the site.
- It gives free builders to needs in that order. Levelling takes as many as column 0x1f, scenery half of that if a real tree is there, everything else **one** builder. So one Brave alone fetches the first log.
- So nothing is built while a person of another tribe, a wild one included, or a creature stands on the site. No builder removes them.
- With no needs left except builders on the site, all get task 9. When one has reached phase 6 and the site is empty, the building is made. Its first 100 wood is already counted.
- When the ground around it changed, the plan tests its cells again (rules 2 to 5) and is removed if one fails.
- A plan without builders cancels itself: the count at 0x9d rises every 128 turns and the plan goes at 51, after about 9 minutes.

**State 2**, `step_construction_crew` 004b8bb0:

- Up to half of the crew, at least one, fetches wood. The original compares missing wood (100 per log) with a number of people, so near the end too many go.
- After damage nobody is sent for wood until the repair wait has run down from 1200 turns (100 seconds). The last step needs at least one builder there.
- A burning building makes its builders panic if they stand on it, otherwise they leave.
- At full wood all builders get task 9. The plan is removed when all stand outside.
- Being finished puts nobody inside. Builders enter later like anyone else.

Idle Braves join by themselves (004d9bd0). After 256 idle turns a Brave takes the **first** plan of its tribe in the global object list that has room and lies within 16 cells, 48 for a computer tribe. Game flag 0x4 turns this off. If there is none, an idle person of a computer tribe enters the first hut with room within 16 cells. If nothing was found it tries again after 128 turns. Braves join repair plans too, also of a building that is being dismantled. The original then really repairs and dismantles at the same time.

Original bug, a crash that improved gameplay repairs: people who wait at a school are linked by the numbers in their records (+0x85). A trainee inside can also stand in the queue outside, when his order starts again. When his training ends he is deleted, and `remove_person` takes him out of the queue only if somebody waits behind him. So the last one stays in it. A new object that gets his record later brings its own bytes at +0x85, for a marching formation (class 10, model 1) the place of a man. A number of 2000 or more makes the original read behind the end of `object_by_id` and leave its memory, in `step_building` at 00403506. Seen in the running original. With improved gameplay the queue ends there (`next_in_queue` in `buildings/queue.h`). A smaller number can belong to somebody before it in the queue, or to the new object itself. The original then goes in a circle and never stops, which nobody has seen in a game. With improved gameplay the queue ends before it comes back (`end_queue`). Every other number is followed like in the original.

Original bug, a hang that improved gameplay repairs: a trainee can be thrown out of a school by a Blast, or by an enemy who went in after him (`start_meeting` kind 2). He keeps his place in `occupants`. When he leaves or dies, `leave_building_slot` gets the building in the cell where he is then, and without one it searches the buildings of his tribe. So if he dies on a cell of another building or plan, his number stays. It also stays in a school or workshop if he dies hypnotised, for he gets his own tribe back before that, and then his buildings are searched. It goes to other objects, such as effects. When the training ends, `remove_trainees` finds a living object with this number and lets it out. Then it can be in the lists of two cells, and who goes along one of them never comes to an end. Seen in our copy only, in one of some thousand matches of two bots: turn 12093, and the page stood still. In 80 matches 48 people were in the list of a school and far away from it. With improved gameplay he leaves the building that has him (`engine/buildings/occupants.cpp`), and a school forgets numbers of those who are not inside, as an older save can have them.

Original bug: the boat house can stall. The plan wants dock corners at height 0 and calls an error above 1 uneven. Builders look for corners that differ by more than 1 from the plan height, which is 1. A dock corner at height 2 is uneven for the plan but no builder finds it, so building never starts unless something else changes the ground.

Reference run, Mission 1 in the emulated original (`tests/original/original.py`): command 0x0e with cell 0xcefc and model 1, given in the step from turn 30 to 31, nobody selected. The plan exists on 32. Six idle Braves join on 258, one fetches while five level, the building object exists on 543, it is finished on 649 and the plan is gone on 703.

## Entering and leaving

Order 8, `step_enter_building_order` 00434610. Substates: 1 walk to the door, 2 join the queue, 3 wait in it, 4 and 5 go in, 6 and 7 called from the queue, 8 and 9 turned away, 10 and 11 work in a workshop, 12 and 13 sit in a school.

- `enter_building` 00407150 takes the first free of six slots. A Shaman pushes out the first occupant of a full building.
- "At the door" means less than 112 units away on both axes, from the outside point and then from the inside point, where the slot is taken. It is tested only when the person's own `counter` is even, so two who arrive together can enter a turn apart.
- Buildings with a queue: someone less than 1336 units from the outside point on both axes joins the queue if anybody waits or all slots or doorway places are taken. Otherwise he walks straight in.
- People in schools and workshops stay visible, where they are and in the object list of their cell. In a tower the person moves to socket 1 and stays in the list too, as does a Shaman in the Prison. In all other buildings people are hidden and in no cell (`set_person_occupancy` 004d80e0).
- Only as many people as there are slots may be in the doorway at once (0xad). The rest are turned away. The count returns to 0 when nobody started for 16 turns. A longer block exists as flag3 0x40, but no code can set it.
- Queue places run around the building in steps of 128 units. They are computed by walking along the mask (`building_queue_point` 00409710).
- `leave_building_slot` 00407490 does not move the person. He becomes visible where he stands and, without orders, walks to the rest point.
- `leave_building` 00409ed0 trusts the building id of the person's cell. Only when that is 0 does it search the tribe's buildings.
- Everybody but Wildmen and the Angel of Death may take order 8. A trained person can so be trained again to another kind. Ghosts can enter only schools; the new person is a ghost too, and the mana stays in the school.
- Huts (all tribes) and towers of computer tribes call people in, `call_people_inside` 004055f0, every 16 turns of the building's own counter. Huts take the first own Brave that has been idle for more than 16 turns, in the 9 cells around the rest point. Towers take only non-Braves standing on the door cell. Game flag 0x8 turns this off; game flag 0x20 stops all work of finished buildings.

## Huts

- **Birth** 00404c80: every 4 turns, birth work grows by 2 x (people inside + 1). An empty hut still breeds. A finished hut starts 54 below the goal.
- Goal = birth work of the model (4000, 3000, 2000) x band / 256. Band = one of 20 percentages at 005aa47c, chosen by (followers + 1) / 10, from 30% for a small tribe to 200%.
- A birth needs followers + 1 < housing. Housing = 6 + 3, 5 or 7 per finished hut, at most 200. Followers exclude Wildmen and the Shaman. At the limit the work is reset to 0. Tribe flags2 bit 0x40 stops all births.
- The newborn appears at the inside point but is not an occupant. It walks to the rest point.
- **Upgrade** 004050c0: every 16 turns growth rises by 8 per person inside. At 2400 the hut needs 300 wood lying on the cell in front of its door. Trees on that cell count.
- From 1800 on, every 128 turns, one occupant is sent for wood (orders 7, 8, 6). If the search found no wood outside, the hut only shows "no wood" (flag3 0x1000).
- The upgrade makes the next model on the same anchor and then removes the old hut. Without a free object record the old hut keeps its growth and tries again 16 turns later. The new hut starts with 100 free wood, the wood at the door stays and is used by the old occupants, who get order 6. So an upgrade costs 200.
- **Annex**: hut 2 and 3 get a small extra building (class 6 model 9, `init_hut_annex` 004fc330) with chance 6 in 16. The random number is drawn whenever a hut 2 or 3 is made without an annex to take over, for no other model. It has 3 looks, sits on socket 3, 4 or 5 and is kept through upgrades.
- **Smoke** 0040c4e0, only for the local player: class 7 model 74 when full, 75 when partly full, none when empty. Checked on every entry, exit and every 32 turns. A hut that leaves state 2 loses it at once: in a fire that is 8 turns before the people run out.

## Schools

- Cost = mana of the person made (human 3500 or 4000, computer 1000) x a band by how many **of that kind** the tribe has: up to 3: 100%, 7: 125%, 11: 150%, 15: 175%, 20: 200%, more: 250% (`training_cost` 0041b0c0).
- A tribe gets its mana every 4 turns. `distribute_mana` 0041a590 then gives half of it to all training schools in equal parts, at most 1/32 of its cost to each. When no spell is charging, the other half is shared out the same way and what is left is lost. So training lasts at least 65 turns, or about 130 while a spell charges. An idle school gives its stored mana back, up to 100 each time.
- The cost is set again every 16 turns. At full cost `step_training_conversion` 00405b80 makes a **new** person, copies the waiting orders and deletes the old one. The object id changes. Without orders the new person walks to the rest point.
- A computer tribe gets the stored mana back on conversion, so training costs it only time.
- A person who already has the right kind, or the Shaman, costs nothing and changes nothing. It leaves when someone who can be trained is waiting, and in the queue it is moved behind such people.

## Workshops

- Only Braves may work there (person mask at 005a7e48, bit 2).
- Workers fetch wood and put it in building+0xa4. A single worker fetches after 80 work turns; with more, one is sent whenever fewer than half are out. The vehicle appears on the first turn the stock reaches its cost. The stock then drops to 0.
- The worker first in slot order who is not fetching becomes the driver. A computer tribe sends all others out as well.
- **Unfinished vehicle**: once there is any wood and at least two people work there, one of them not out for wood, class 6 model 7 shows it at a fixed point (number in building+0x84): 512 units (boats) or 1280 (balloons) from the inside point. A single worker never gets one. Every 8 turns its stage is `(stock * 4 - 1) / (cost - 1)`, 0 to 3 (`step_workpiece` 004fc090). It is deleted when the vehicle is ready or the workshop leaves state 2.
- The boat starts on the cell with mask bit 0x10. The balloon starts 1280 units from the inside point, at building angle - 512.
- When a dock is finished and its lane is not at height 0 (tested again whenever its ground changes), effect 7/83 (`step_dock_lane` 00515710) lowers three lanes of 6 cells in front of it to height 0. The wave speeds up by 96 per turn. If another building lies within 3 cells to the side of a dock corner, that building is told to destroy itself when its door point is no longer land.

## Damage, fire, removal

- `damage_building` 00409200 only adds to building+0x9e; Vaults ignore it, and all buildings do while bit 0x4000000 of `level_flags_2` is set. `process_building_damage` 004092a0 applies one step of 2000 per turn at most.
- A person who hits a building does (attack value) / 4 on every turn: Brave 7, Warrior 12, Firewarrior 16, Shaman 10.
- One step costs exactly one log's worth of damage (0x2e): make or reuse the plan, take 100 wood, set the wait to 1200 turns, state 1, everyone out (if it was finished or at stage 3), smoke, faces fly off. So a hut takes 3 steps, a tower 5, a Temple 8.
- **Fire** 00408ab0: lasts 127 turns. At 119 everyone runs out in panic (state 26) with a trail of fire, at 79 it loses 100 wood, at 0 it is a damaged building. People of the owner standing in the cell of a fire point panic at once.
- A Tornado (2 in 8 chance per building it touches per turn) and effect 0050fe60 knock out one loose log per hit and take 100 wood. A Tornado never harms Vault or Prison. If the log cannot be made, no wood is lost.
- **Ground** 00408080, when the ground below changed, every 4 turns: every corner moves back by 2 toward the average height of the corners. An error above 200 collapses the building. If more than 62.5% of the corners are at 0 or lower, it sinks at once. If fewer are, corners at exactly 0 wait: they rise only from the 7th check on after the number of flooded corners last changed. A Vault or Prison checks every turn and never sinks this way.
- **Sinking** 00503550 (class 10 model 19): 80 turns, tips toward the side with most water.
- **Dismantling** 00497a30 (order 10): each Brave hammers 32 to 63 turns, carries 100 wood out and drops it. All wood comes back. A building hit in the last 1200 turns cannot be dismantled yet.
- **Assault**: an attacker sets flag 0x10. Every 4 turns `clear_ended_assault` 00408ed0 clears it when no hostile person stands on the footprint.
- When a tribe is defeated, its buildings get flag 0x40 and near-full damage, staggered by object id.
- A building or plan whose wood ran out through damage leaves burnt ground (cell `cliff` 127 and flag 0x4000000). Nothing can be built there until the mark has faded, after about 6300 turns ([state](state.md)). Collapse, sinking and dismantling do not do this.
- Flying faces (`collapse_building_faces` 00407860, class 10), damage smoke and dropped logs draw from the **game** random number, and the number of faces comes from the 3D object (face flag bit n = the face exists at stage n, 0 to 3). So they belong to the simulation: same order, same count.
- A destroyed building is credited to the last tribe that damaged it (building+0xaf, copy in plan+0xa0). Any wood added to the plan clears that. A hut that was hit, lost no wood and is then upgraded also counts as destroyed. The tribe counters are number 4 (destroyed) and 7 (lost because the wood ran out) at game state + 0xccc4e.

## Vault of Knowledge

- Only its trigger (class 6 model 6 in the same cell) counts the prayer. Order 33, `step_vault_task` 0043c7a0, phases: 1 walk to the outside point, 2 pray, 3 door opens (40 turns), 4 walk in, 5 wait 24 and give the reward, 6 wait 24, 7 walk out, 8 door closes, 9 leave. The Shaman cannot be selected in phases 4 to 8.
- 3D objects: 152 while the door moves, 153 open, 154 idle, 155 closed after use.
- After use it goes to state 5: 40 turns closing, 64 waiting, then all 25 cells of its shape are closed for walking and it goes 6 units down per turn until the height is below -799. The footprint blocks until the end.
- It has no fire points and no idle flames. The picture of its reward floats at socket 1 from the start ([missions](missions.md)).

## Trees and other scenery (class 5)

Table at 005a79b0, 24 bytes per model: 0x04 full wood, 0x06 growth, 0x08 turns until it grows back, 0x0a sprite or object, 0x0c and 0x0e sinking step and depth, 0x11 first state, 0x13 shade, 0x14 flags.

Models: 1 to 6 trees (400 wood), 7 and 8 plants, 9 Head, 10 fire, 11 wood pile (one log), 12 reincarnation stone, 13 rolling rock, 14 portal, 15 island, 16 bridge, 17 marker "tree grows back here", 18 and 19 top and sub level scenery.

Flags 0x14: 0x4 gives wood, 0x10 must be chopped, 0x20 burns, 0x40 must be cleared from a site, 0x80 is cleared by burning it, 0x100 has a shadow, 0x80000 sets "scenery here" on the cell (cell flag 2), 0x100000 cannot be walked through, 0x200000 blocks building, 0x800000 does not sink.

- A tree gains 2 wood every 16 turns up to 400. Taking 100 only shrinks it; below 100 it disappears.
- It comes back after 4000 turns, or 2500 if a computer tribe took the last log, with 100 wood, on the nearest free cell. If none is free it tries again every 256 turns.
- Burning: 76 turns, 4 wood per turn. The tree goes as soon as it has less than 100 wood, so a full one on the last turn. It **comes back** after 4000 turns like a chopped one. Lightning and burning sites use the same path.
- A log on the ground disappears after 10,800 turns (15 minutes), on water almost at once. It lands on the nearest free cell. On the cell outside a door it is moved 200 units toward that building (`shift_point_to_door` 004a8ce0). Two random numbers scatter it by up to 32 units.
- Carriers reserve wood: wood / 100 carriers per tree (object+0x31, at least 1), released one per turn once 63 turns have passed since the last reservation (`reserve_wood` 004a8e20).
- On water, a tree keeps its wood while it sinks 16 per turn to 500 below the ground, and can still be cut.
- **Heads** (model 9): state 11 rises, 12 sinks, 3 units per turn, from 700, 600 or 550 below by look (object+0x97). Look 5 waits 128 turns first. While moving it hits buildings in the 3 x 3 cells with 500 damage every 32 turns. On arrival it does 2000, deletes plans and burns trees. A Head made before turn 3, so each one in a level file, does this the moment it is created. It hits only what comes **before** it in the file (trees burn in Missions 9 and 18).
- Reincarnation stones rise 16 per turn for 16 turns and sink 8 per turn for 32. Their places are pairs at 005a9f10: (0,6) (4,4) (6,0) (4,-4) (0,-6) (-4,-4) (-6,0) (-4,4) in half cells around the site.

## Computer and script hooks

- `building_counterattack` 0040bce0 (script) looks for a tower with a Warrior inside and an enemy in its range. It then sends all free own people in that range, and the occupants of huts there, to attack around the tower (order 0x13).
- Tower range = r x (1 + height / 2048) cells (0040b450). r is byte 0x22 of the person type: Brave, Preacher and Shaman 5, Warrior and Firewarrior 8, Spy 10. It serves this and the sight of the tower; what a Firewarrior can hit is in [combat](combat.md).
- Building permission per tribe is three bit masks by model: known (0096070e), a second mask that nothing sets in play (00960712) and "once" (00960716), one bit per model, 56 bytes per tribe. Placing a plan clears the "once" bit. A Vault can give either kind.
