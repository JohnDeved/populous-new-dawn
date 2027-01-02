# Orders, selection and movement

How an order gets from a click to walking people. "Emulated" marks facts seen while running the original in an emulator (mostly Mission 1). One turn is 1/12 s, one cell is 512 position units.

## Overview

1. The interface puts one **order packet** per tribe and turn into a buffer. It is carried out one turn later (emulated).
2. A packet changes the selection, or writes an order into the tribe's **staged** orders and gives it to every selected person.
3. An **order** is a shared 10-byte record with a reference count. A person holds references: a circular queue of 8 plus one immediate slot. A whole group shares one record per click (emulated).
4. A person in **state 10** works on the current order: the immediate one if set, else `orders[order_cursor]`.
5. The order sets a **goal**. A **route** (shared, up to 23 waypoints) leads there. `step_physics` walks one step per turn toward the current waypoint.
6. On the way people may join a **marching formation**. Guards stand in a **guard circle** that a helper object rotates.

### Order of one turn
| Step | Function |
| --- | --- |
| Take packets, carry them out per tribe 0 to 3, clear the buffer | `collect_orders` 0043e480, `process_tribes_cmd` 0043e890 |
| Computer tribes | `process_tribes` |
| Simulation turn 004ec6f0: cancel orders whose target is gone, wood searches, formations, meetings, fights | 00436db0, 00493af0, 00501000 |
| Every object, most recently allocated first: restart and re-plan flags, reaction, **physics, then state/order** | `step_person` 004d32b0 |
| Vaults and order helpers (area scan), places in guard circles, places around the Shaman | 005028b0, 004ef7f0, 004f0460 |
| Short-lived objects (guard posts), recount of tribe lists, ageing of failed routes | 004ec6f0 |

- Physics runs before the order of the same person. A new goal set by an order body moves the person on the next turn. A player packet restarts people before the object loop, so they already walk in that turn (emulated).
- The game speed setting (0 to 4) runs 1 to 5 simulation turns per packet turn. `order_turn` and `turn` therefore differ. Panel blinking uses `order_turn`.
- Most order bodies test arrival only on some turns of `counter & 1` or `counter & 3`. Counters differ per person, so members of a group do not arrive together.

## Order record and command table

Record: command, flags, references, object (a helper the order owns, deleted with the last reference), `a`, `b`. There are 800 records; 0 is never used. Allocation starts at a moving cursor. A record with 0 references is free. With none free the order is not given, but the old orders are already gone.

| Order flag | Meaning |
| --- | --- |
| 1 | cancelled; removed when the queue reaches it |
| 4, 8 | order 7 only: 4 = standing tree, 8 = loose log, both = any. If the wished kind is missing, any kind is taken |
| 4 | order 19 only: target is building model 19, wide range |
| 2, 0x10 | attack orders: may attack buildings, may choose full fights ([combat](combat.md)) |
| 0x20 | given by the program: resumed job or defence call. Attack range stays the idle one (not for Firewarriors) |
| 0x40 | given with Shift, or by the last stand: leave the vehicle when no order is left (not after order 22), and do not break off to fight |
| 0x80 | more orders of the row follow; suppresses 0x40 |

**Table at 005a7db8**, 22 bytes per command, commands 0 to 34: +0 i8 task group (panel), +1 u16 icon, +5 u16 cursor picture (row of 005add60), +9 and +0xa u8 smallest and largest drag extent, +0xb u8 attack range kind (0 none, 1 idle, 2 ordered, 3 ordered + 2), +0xc u32 mask of person models allowed, +0x10 two u8 cursor offsets, +0x12 u32 flags. Ghosts ignore the mask and need flag 0x4000000.

| Flag | Meaning |
| --- | --- |
| 1 | `a,b` is a raw point; plan a route at the start |
| 2, 0x40, 0x200 | `a` is an object: follower/scenery, building or vehicle, enemy |
| 4 | `a` is an object and `b` its packed cell |
| 0x400 / 0x1000000 | `a` is a tribe / a building model |
| 0x800 | `a` is a packed cell, `b` holds two extents (x, y; 2 = one cell) |
| 0x10 | may join a marching formation |
| 0x20 | rest anchor = target of the order, not the place where it ended |
| 0x100 | do not change the rest anchor |
| 0x1000 | clears `flags2 0x2000000`: walk straight, no route planning |
| 0x2000 | always the last order of a staged row |
| 0x4000 (Firewarrior: 0x100000) | carry it out from inside a vehicle; the route may end at the shore |
| 0x8000 | repeats: patrol |
| 0x10000 | keep a target on a coast cell; otherwise it moves 0x200 inland |
| 0x20000 | move a target inside a building to the point outside its door |
| 0x40000 | leave the vehicle before working |
| 0x80000 | becomes order 10 when the building is being dismantled |
| 0x200000 | do not set a goal at the start |
| 0x400000 | a Firewarrior hit by a shot may break it off and turn on the shooter (00520610) |
| 0x800000 | not broken off when a building calls defenders (0040bd20) |
| 0x2000000 | spread people over buildings (order 34) |

Which target field counts is decided in this order: 4, 0x800, object flags, raw (`004389c0`). Order 16 has none of them, so its "position" is the tribe number. That nonsense point is really written to `waypoint` for a person in a balloon.

| Order | Meaning | Body |
| --- | --- | --- |
| 3 | walk to a point | 004336c0 |
| 4 | walk after a person or object | 00433800 |
| 6 / 10 | build / dismantle | 00495520 / `step_dismantle_order` |
| 7 | harvest a tree or log and carry it | 004340a0 |
| 8 | enter a building, queue for training | 00434610 |
| 9 | walk to a point and drop wood | in 00432590 |
| 11 | guard an area | 00519f10 |
| 13 / 15 | Spy burns a tree / a building | 00439a00 / 00439d30 |
| 16 | Spy puts on the colours of tribe `a` | 004de760 |
| 17, 31, 32 | sermon at a point; 32 is a Preacher's own reaction to an enemy and ends if nobody listens after 32 turns | 0043a4d0 |
| 18 | Shaman's opening walk, see [state](state.md); she cannot be selected meanwhile | 00433a10 |
| 19, 21 | attack an area (ordered, automatic) | `step_attack_order` |
| 22 | board a vehicle | 00435160 |
| 23 | leave the vehicle toward a point | 00435550 |
| 25 | patrol point | 004336c0 + guard post refresh |
| 27 / 33 | pray at a stone head / Vault | 0043bcc0 / 0043c7a0 |
| 28 | attack an object | `step_direct_attack` |
| 29 | walk to a gift (class 6 model 2) and wait until it is taken (its +0x7a is set) | in 00432590 |
| 30 | follow and guard the Shaman | 0043daa0 |
| 34 | spread people over all buildings of a model (huts: its larger forms too); never stored, turned into orders 8 | 00435ef0 |
| 5, 14, 20, 24, 26 | end at once | |
| 12 | no body, never ends | |

- **Original bug:** a Shaman who casts during her opening walk (order 18) can walk on the spot and ignore walking orders for a while. In Mission 19 with the usual seed she casts Convert on turn 40. She takes the next walking orders (state 10, order 3) but was still at (22.5,101.5) on turn 420. Waiting until `order_state` is 0 avoids it. Seen in the running original.

## Queue rules
- Player orders go to the first empty slot from the cursor on. **If all 8 slots are full, slot -1 is used, which is the immediate order**: a ninth order interrupts everything (emulated).
- When an order ends (`step_person_orders` 00432590): set the rest anchor, remove it, go to the next one (`advance_person_order` 004366b0), then configure it and draw a new speed. With no order left, the state after orders follows (17 for all trained models).
- The search for the next order starts at `cursor + 1`, also after an immediate order. **The interrupted order is therefore not resumed next. It comes last, after all later ones** (emulated).
- Only an empty queue brings back an earlier job: first `saved_vehicle` (order 22, balloons only, distance up to 0x3000, free seat, `0043d2f0`; set when a person of a player's tribe starts an order inside a vehicle), then `order_cell` (order 8, or 6 if unfinished, `0043d0e0`). `order_cell` is the packed cell + 1, stored when an immediate order arrives, but not while `flags3 0x2000000` is set (an answered defence call keeps the first cell). It is used up even if it does not lead to a building of the tribe.
- Attaching a queued order clears `order_cell`. Attaching to a used fixed slot overwrites it and leaks the old record's reference.
- `00436db0` cancels orders whose target object is gone, order 26, order 27 when the head is in state 12, and orders 11 and 25 whose cell is no longer valid. The last case also deletes guard posts on that cell. It also checks staged orders.
- Order 7 brings the wood to a building site only if no later order waits in the slots after the cursor. Otherwise it ends as soon as the wood is in hand.
- Order 7 keeps carried wood when the previous order was also 7 (`assignment` bit 0x8000, set by `remove_person_order` 004364d0). Otherwise the wood is dropped at the start. So who is sent from tree to tree works at the second one for nothing: he can carry only 100 (run).
- When the queue reaches order 31, it is replaced by order 8 if its point is in an own building, else by order 3 (00436870).
- After 840 turns a sermon (17, 31, 32) ends only if an order waits in the slots after the cursor. Otherwise it starts over. An order that order 32 interrupted sits **in** the cursor slot, so it does not end the sermon.
- Entering an ordinary hut or a tower clears all orders. Schools keep them, and the trained person inherits them.
- A failed route sets `flags4 0x10000000`. The person then goes to state 33 and keeps the order.

### Guards and patrols (orders 11 and 25)
- `merge_guards_into_patrol` 0043b010 runs on every attach to the queue, but does nothing while an immediate order is set. The first run of two or more orders 11 (empty slots allowed between) becomes order 25. The record is shared, so this affects all its holders.
- The conversion stores the **corner** of the cell, not its centre, and drops the extents (emulated: cell 0x16 becomes x 0x1600).
- A repeating order stays in the queue. The next slot with the **same command** is taken, others are skipped. Patrols loop forever and queued work after them waits (emulated).
- **Original bug:** if a patrol point is cancelled, removing it sets `order_state` to 0. The search for the same command then fails and the whole queue is deleted, including work queued after the patrol (emulated).
- Packet 0x68 ("N") ends guard and patrol for all people of the tribe in state 10, selected or not, but only if a different order follows in slots cursor to 7 (no wrap) (emulated).
- The extents of order 11 are set to 6 x 6 at the start, except when `game_flags & 2`.
- Order 11 creates a helper object, class 10 model 10. It scans the area for enemies every second turn (005028b0, result at +0x78). With an enemy the guards act as in order 19. `order_aux`: 0 attack, 1 walk to place, 2 stand, 3 look around. It starts with 0, so the walk to the area is the walk of an attack.
- `step_guard_orders` 004ef7f0 spreads the guards evenly on a circle of radius 608 (0x260). All circles of a tribe on one cell are counted together. Radius is 224 on sides where a neighbour cell is not walkable. The helper stands 6 turns, then draws a random number: mostly turn the circle 45 of 2048 per turn for 6 turns, or (4 or more guards) shrink to 152 and grow again by 57 per turn, or (6 or more) a look-around wave. People get the nearest free place when the count changes.

### Guarding the Shaman (order 30)
- The order stores her object number. It ends when she dies or boards a vehicle. Guards do not follow the new Shaman after her return.
- `step_guard_shaman_order` 0043daa0 works on the first visit, then every 4 turns. If she is 824 (0x338) or more away on one axis, he walks to her. The goal is set again only when she has moved 440 or more from it. If she is in a building, he goes to the point outside its door.
- Nearer than that, `step_shaman_guards` 004f0460 puts the guards at radius 200 around her (emulated) and turns the ring 56 per turn while she stands. The ring becomes cell-centred if one of 8 points around her is blocked.
- While guards are next to her, she walks at the speed of the slowest one minus 1/8, at least 16 (emulated). When the last order 30 of the tribe is removed, she draws a new speed if she is walking.
- If she is inside an enemy building, the guards get an immediate order 21 there. Preachers do not, they keep standing around her.
- Packet 0x82 replaces all orders of the selected people by order 30. The Shaman herself does not count as selected. With nobody else selected it clears the whole queue of everyone in state 10 whose **current** order is 30; an order 30 that still waits, or a guard who is fighting, stays. Without a living Shaman the packet does nothing.
- **Original bug:** without "keep selection" (arg1 = 0) the first member of a vehicle's crew that gets the order deselects the others inside the same loop. Those later in the list get none.

### Guard posts
- A post is an object of class 10 model 16 in the short-lived pool. It exists only on the owner's machine. Orders store the cell, not the post.
- `tribe.guard_post_chain` counts guard posts **and building plans** placed in one go. Number n gives all selected people, of any model, an order in slot n: 11 for a post, 6 for a plan (`order_selected_to_site` 004ba9b0). The first one clears the old orders, from the ninth on nothing is given. More than one post makes a patrol. Only packet 0x7a resets the count.
- Age +1 per turn, deleted above 3000 or on a cell that is not plain land. A patrol arrival, or a guard once every 256 turns, sets the age to 0.
- Placing a post also makes unselected idle people of the tribe in that cell scatter (state 43).
- Removing a post does not change the orders of its guards.
- At 64 posts the oldest goes, or the farthest if all have age 0. Smoke every 2, 4 or 8 turns below 13, 22, 33 posts, none above. It uses the cosmetic random generator.
- Allowed cell (004b98f0): strictly walkable, no building, no scenery except model 17, no other post when placing.

## Packets

15 bytes: turn, arg1, arg2, command, one unused, checksum byte. Per tribe there is one buffer and a queue of 100. The first packet of a turn wins. 0x23, 0x25, 0x2d to 0x30 and 0x52 always overwrite it, 0x0c and 0x1c mean quit. Offline the queue is filled by `queue_order_packet` (player) and `queue_computer_packets` 0043e3c0.

| Command | Action |
| --- | --- |
| 0x37 + n / 0x57 + n | order for stage n (0 to 7): more follow / last one. arg1 = command + (value << 16), arg2 = packed cell, 0x20000 = keep selection, 0x40000 = Shift |
| 0x1e | end the staged row and deselect; people keep their orders |
| 0x2a, 0x7b | toggle person arg2; `arg1 & 2` = without the rest of the crew, `arg1 & 4` = leave the vehicle after the next orders (`flags3 0x10000000`); 0x7b with arg1 = 0 replaces the selection |
| 0x46, 0x47 | store group arg1 (bit 1 to 6 of `selection_flags`), recall it; arg2 != 0 replaces the selection |
| 0x48 | select all but the Shaman: arg1 0 everywhere, 1 within 12 cells, 2 also only idle and outside buildings |
| 0x53 / 0x54 / 0x55 | select by model / by task / by both; task 1 = deselect |
| 0x72, 0x7d | next 5 followers / next follower of a model and task |
| 0x61, 0x67; 0x66 | select people of building, vehicle or plan arg2; all guards of cell arg2 (arg1 = 0 deselects) |
| 0x71, 0x77 | select worshippers of a head / own people attacking inside the building in cell arg2 |
| 0x6d, 0x79; 0x7f, 0x80, 0x81 | box selection / add to it; select vehicle crews |
| 0x5f | "only nearby" mode on or off (arg1): selection packets reach only 12 cells from the middle of the cell they carry. The Shaman always counts as near (00451ac0) |
| 0x62, 0x7a, 0x68 | guard post, reset chain, end patrols |
| 0x7e | scatter: selected people on foot go to state 43 for about 12 turns and keep their orders |
| 0x82 | selected people guard the Shaman, or stop doing so, see order 30; arg1 != 0 keeps the selection |
| 0x7c | every building looks for attackers and calls defenders (0040bce0) |
| 0x60 | unload vehicle arg1: one, or all if arg2 != 0 |
| 0x0e | place a building plan: arg1 = model + 256 x quarter turn, arg2 = cell. Selected people get order 6 |
| 0x11, 0x69 | remove the plan in cell arg2, **whatever tribe owns it** / the own plans under the shape of arg1, as in 0x0e |
| 0x40; 0x2b, 0x43 | dismantle building arg2 or stop it; the first occupant (0x2b) or person arg2 (0x43) leaves building arg1 |
| 0x4e | end the disguise of Spy arg2 |
| 0x4f to 0x51, 0x6e, 0x84; 0x56, 0x74, 0x75 | cast a spell (0x6e: the Shaman walks to the point first, state 38); charging |
| 0x15 | change the game speed by arg1 |

- Stage 0 drops all old orders of the selected people, **even of those whose model cannot take the new one**. Later stages append. Every order packet restarts all selected people except those in states 25 and 29 (fighting) or protected by `flags2 0x100000`.
- The eighth stage and commands with flag 0x2000 always end the row. The eighth also deselects, even with 0x20000.
- Selection flag bit 7 = selected, bit 0 = selected at the last order. Selecting anyone in a vehicle selects the whole crew, except with `arg1 & 2` of packet 0x2a. People with `flags4 0x80` (for example the Shaman in a Vault, in the Prison or on her opening walk) cannot be selected.
- Orders of computer tribes also go to **selected** people (`commit_person_orders` 004359b0). Their tasks hold people in state 14, and entering it selects them. Leaving it deselects them. So when a computer guards one marker, its Preachers get a move and drop out, and only the others get the guard order.

### Which order a click gives

`update_click_context` 00437010 collects bits about the cell and the object under the cursor (at 00895e7a). `choose_context_command` 00437750 takes the **first** row that at least one selected model may do:

| Bit | Condition | Order |
| --- | --- | --- |
| 0x40000 and 0x100000 | own Shaman, with Shift or Ctrl+Alt | 30 |
| 4 | enemy person | 28; only Preachers selected: 3, or 28 with Shift or for Shaman and Preacher targets |
| 8 | tree or log | 7; only Spies: 13 |
| 0x400 | vehicle | 22 |
| 0x2000 | disguise chosen in the panel | 16 |
| 0x400000 and 0x100000 | building kind chosen in the panel, Shift | 34 |
| 2 | plan or building under construction | own: 6 (10 if being dismantled), enemy or challenged: 19 |
| 0x20 | finished building | own: 8 (10), challenged: 19, enemy: 19, or 15 if only Spies are selected |
| 0x1000 | Ctrl+Alt on ground, or a guard post in the cell | 11 |
| 0x200 | only the Shaman selected, special scenery 14 | 20 |
| 0x20000 / 0x800 / 0x80000 / 0x200000 | gift outside a building / stone head / Vault / building model 19 | 29 / 27 / 33 / 19 |
| 0x100 | standing enemies in the cell | 19; only Preachers: 3 |
| | otherwise | 3 |

- "Challenged" (0x10000) = an enemy on foot stands in the footprint of the own building or plan (0043d7d0).
- A selection of ghosts only uses a shorter list at the end of the same function.
- Bit 0x100000 = Shift, or Ctrl and Alt together. A guard post in the cell alone is enough for order 11.
- `move_command_allowed` 004380f0 then checks the target. An invalid order is ignored. It never falls back to a move. Order 3 allows coast cells, and water only if a selected person is in, or has an order to board, a vehicle. With the option `tribe.flags & 0x20` on, it allows only plain land.
- Extents for area orders come from dragging, per stage, limited by the table.

## Movement

Positions are u16 per axis, 512 units per cell, 65536 around the world. A packed cell is `(x >> 8) & 0xfe | y & 0xfe00`. Angles are 0 to 2047. Speeds are units per turn.

- Speed = base + random % (base / 4). The simulation generator draws at every order start and every resume. `flags3 0x80000` doubles it.
- Physics rows at 005a7b90, 26 bytes: turn per turn, ?, base speed, second speed, max horizontal and vertical walking speed, max horizontal and vertical push speed, steepest ground, gravity, friction on land, friction on coast or water, flags (4 no bounce, 8 slope test instead of walk mask).
- `flags2`: 0x80000 in the air, 0x2000 pushed, 0x800 steering around an obstacle, 0x20000000 walking out of a building, 0x80 `turn_to_x` is an angle and not a point, 0x1000 turn now, 0x10 restart the state on the next turn, 0x80000000 plan the route again (forgotten without a new route if 0x80 is set at that moment), 0x200 brake at the goal, 0x4000 frozen (in a seat), 0x40000000 first turn of a phase, 0x100000 state may not change, 0x200000 turn at once instead of by the turn limit, 0x8000000 drop route and orders on landing and stay aboard. `mark_orders_end_at_landing` 004ea300 sets the last one when a route is planned: for a passenger whom a human player ordered without Shift (`flags4` 0x200), if the vehicle cannot take people where it is, or the route does not start in it.
- Heading is recalculated every 4th turn or when 0x1000 is set.
- Slope (`ground_velocity`): compare the ground 32 units ahead. Speed changes in sixteenths, up to +100 % downhill and -100 % uphill, at least 3. Flat ground counts as slightly downhill: +1/16.
- Blocked: try 11 headings, step 170, left and right in turn, then again at double speed. Each block raises `motion_mode` (up to 48), which lengthens the steering time. If `recovery_counter` shows 65 or more free turns, a new block sets `motion_mode` to 0 and also asks for a new route.
- Obstacle steering re-plans when `counter % 32 == 0`.
- If all headings fail and the ground under the person is not walkable, he starts to slide (`flags2 0x80000`). He gets up only on walkable ground and at about walking speed.
- A landing on land with a downward speed of 200 or more costs 700 life.
- `velocity_*` is only the last displacement, for drawing between turns. `push_*` (0x49 x, 0x4b height, 0x4d y) is the real velocity, also when walking. It keeps its last value after a person has stopped (emulated). `speed` 0 is what stops him, so a `push_*` that is not 0 does not mean he moves.
- **Seam quirk:** many distance tests subtract signed 16-bit coordinates without wrapping (00432da0, all inline "goal reached" tests, order 30). Two points on both sides of the seam at 0x8000 count as far apart. `person_reached_order` 0043bb60 and `advance_route` do wrap.
- Arrival at order 3, tested every 4th turn: both axes less than 56 + 32 x type value (person type +0x2e: 12, Shaman 5) from the raw order point, not `goal`. That is 440, for the Shaman 216. A click stores the point in half cells (value x 256 + 128), so it can lie beside the route's end. In a vehicle: less than 0x161 from `goal`. On foot with `flags4 0x4000000`: less than 0x238 from `goal`. That flag is set when planning moved the goal off a coast cell or out of a building, or cut the route at the shore.

### Marching formations
- Object class 10 model 1, one per group of the same model. `join_marching_formation` 005018c0 runs in state 10 for orders with flag 0x10, unless `level_flags_2` has 0x40000.
- A person tries 8 turns after an order starts, then every 24 turns, after 24 undisturbed walking turns.
- It joins a group within 0x838 whose heading differs by less than 0x71 and whose free place is not farther from the group's goal than he is from his waypoint. Otherwise it needs 2 or more candidates within 3 cells. The one nearest its waypoint leads.
- 12 slots, but only 11 are filled. Layout: rows of 3, 288 apart. Seldom a triangle (table 005d6bc8, for 64 turns). A new group draws one simulation random number, and more while it marches. Offsets are stored in units of 16.
- The group moves only while the person in slot 0 is within 72 of the group's point. Late members run at 1.5 times base speed. Those in place wait at speed 0.
- A member leaves when its waypoint is within 0x238, when the direction to it differs by 0x72 or more, when it is over 2048 from its place, or when it hits an obstacle. A group below 2 ends.

### Routes and path search
- Route records 1 to 399 are used (record 0 means none), 23 waypoints at most. Longer paths are cut silently. A waypoint is x, y in half cells and a flag "in a vehicle". People walk to the centre of its **cell**. If the last waypoint is not in the goal's cell, a new route is planned there.
- Sharing (004ea550): same start and goal, or same goal, no vehicle leg and start within 1 cell. It looks back only over as many records as there are active routes, holes included.
- Route flags: 1 has a boat leg, 2 ends at a balloon to board, 4 reserved for recovery (not shared, survives its last user).
- Next waypoint when within 224 (0xe0) on both axes, 576 for boarding and landing.
- The search works on 256 x 256 half cells. Two bit masks say where one can walk: 0096caba (height difference up to 210) and 0096aaba (up to 384). The gentle mask is tried first, then the steep one. `update_walk_masks` 00422a60 rebuilds both around a changed cell. The masks cover height and blocked cells only; buildings and water are tested during the search.
- Search (00421130): walk a straight line. At an obstacle follow it on both sides in step and take the side that finishes first. There is no shortest path. Limits: 200 points, 1500 steps. Then remove detours (`smooth_search_path` 00421b70): from each point try the straight line to the 5th point ahead, then the 4th, 3rd and 2nd, and drop the points between. Both ends must be on foot or both in a vehicle. Try again from the same point after each success, and go over the whole route again until nothing changes. A leg of 128 or more half cells gets an extra point in the middle (00421960).
- World wrap (`list_path_wraps` 00420dd0): the goal is tried on the shorter way round first, on both axes, then shifted by 256 the other way. That gives 2 variants, or 4 when both axes differ. The first one that finds a route wins, even if another would be shorter.
- Boats: `flags4 8` (guards) forbids them. People on foot board vehicles by themselves only if `tribe.flags & 0x20`. It is always on for computer tribes. For the player it needs `level_flags` 0x20, which is off, and the shipped game has no menu row for it. So the player's people never board on their own (emulated). A balloon within 0x800 is tried first if the way is longer than 5 cells. If no route exists, one between 0x800 and 0x2800 is tried.
- 8 failed searches are remembered for 16 turns. The same start and goal cell then fails at once.
- **State 33** (004d9650): 3 tries with waits of 8 turns, with vehicle tribes up to 8 more, then one every 128 turns. After about 400 turns for the player, about 990 for computers, or about 40 if a computer script asks for it (`tribe.flags2 0x40`), the person loses 56 life every 8 turns and **dies** (emulated).

## Wood searches
- Up to 120 records of 24 bytes at 0093a7a0 (`wood_search`), shared by everyone with the same entrance cell. 7680 candidates of 14 bytes at 0093b2e0, each a block of 2 x 2 cells.
- A search looks at rings 0-6, 7-10, 11-13, 14-15, 16 around the entrance, two such steps per turn for all searches together. Candidates are sorted by estimated distance, then get their real route length: one check every 3 turns, one per turn from 300 waiting on, 2 from 500, 3 from 1000.
- Query result: 0 found, 1 still searching, 2 no record, 3 nothing. The first pass skips wood that neighbouring buildings need at their door, the second takes it. Unused for more than 320 turns, a search is dropped.
- A route that crosses the territory of another tribe, allied or not, counts as no route (00494d10). Tribes that are out of the level do not count.
- A route check needs a live person (`+0x10`). Terrain changes reset the checks nearby (004951b0).
- For the player only explored cells count.
- Order 7 creates a helper (class 10 model 18) that shares the carriers among up to 16 sites within 0x2800. **Original bug:** the wood a site needs is kept in one signed byte. A site that needs 200 or 400 wants 0 carriers, 300 or 800 want 1 (emulated, `plan_wood_deliveries` 005032a0).

## Other quirks
- Order 22 ends when the vehicle is 5 or more cells from the clicked cell. For players it also ends if the person already sits in a vehicle of that model, and boarding drops all later board orders for the same model.
- Order 8 on a training building queues people outside. Anyone who is already of the model the building trains swaps places with a different one directly behind him, tested every 16 turns.
- A guard or attack cell inside a building is replaced by the point outside the door only for the rest anchor.
- The last stand (script command 1221, [computer](computer.md)) gives a whole tribe **one shared** order with flag 0x40. It is not given once but again every 32 turns: giving it restarts everybody, and entering state 10 sets the mark (tribe `flags2` 0x400) that asks for the next round (emulated in Mission 5: a new record on turns 64, 96, 128, ...).
