# Combat, Firewarriors, Blast, towers, boats and balloons

Checked against the decompiled C, the disassembly and the emulated original. "(emulated)" marks behaviour that was seen running.
Units: a cell is 512 position units, a full turn is 2048 angle units, 12 turns make a second. Tribe -1 (255) is wild or nobody. Flag bits are given as values: "flag 2" is `flags & 2`.

## How it fits together

1. Each person looks for enemies every few turns (`automatic_combat_scanner`, 004d4690). On a hit he usually gets an **automatic order 21** (attack area). See "Who reacts by himself". Player orders are 19 (attack area or building) and 28 (attack one target).
2. `step_attack_order` (0051a2a0) runs orders 19, 21 and 28. It walks to the area, picks a target, chases it, then starts a fight, joins one, attacks a building or shoots.
3. Hand fighting uses two group objects. Class 10 model 9 is a **meeting** of two people. Class 10 model 8 is a **fight** of 2 to 6 places. Person states: 29 in a meeting, 25 in a fight.
4. Firewarriors never fight by choice. They launch pairs of class 8 model 6 shots.
5. Damage only lowers `life`. Death is handled later, when the person is visited.

Turn order in 004ec6f0: marching formations, all meetings, all fights, all active objects (people, buildings, vehicles, Blast waves; newest first), then Firewarrior shots. A shot therefore already flies in the turn in which it is fired, but a Blast wave made by an object does its first damage on the next turn. The whole list is in [state](state.md).

## Who reacts by himself

| Who | Looks for | Gets |
| --- | --- | --- |
| Brave, Warrior | anyone he may attack; while idle also buildings | order 21 on the area around him |
| Firewarrior | the same, only when loaded, also aboard a vehicle | order 21 |
| Preacher (0051e7b0) | 1. an enemy Preacher or Shaman in his range | order 21 |
| | 2. if he is not preaching: any other enemy person in the 3 by 3 cells around him | **order 32**: preach on the spot |
| | 3. if he preaches to nobody: a person of his own tribe in the 3 by 3 cells who listens to an enemy sermon | order 21 on the cell of that enemy Preacher (emulated) |
| Shaman | enemy Preachers and Shamans, only during orders 4, 19 and 28. These use range 1, so only in her own cell. An **idle Shaman never starts a fight** (emulated) | order 21 |
| Spy, Angel | nobody. The Angel has her own search in state 28 | |
| Ghost | ghosts and Shamans | order 21 |

- The new order is an immediate order. The interrupted one waits and goes on afterwards. Order 21 is shared with people of the same model, tribe, state and order in the same cell who have no immediate order. Order 32 is not shared.
- Order 32 also stops a Preacher in the middle of a walk (emulated). He is the possible victim here, so the *enemy's* alliance mask counts. The enemy must not be wild, in a fight or listening to a sermon.
- The search square reaches `range / 2` cells to each side: range 5 is 5 by 5 cells, 3 is 3 by 3, 1 is only the own cell. Order 21 gets the same square.
- Nobody reacts (004d44e0) while he has order 11 or 21, is on the way to a fight, hits a building, is being trained in a school (assignment 4), is in the air, or is in a state with flag 0x40 (see Tables). A Preacher with listeners does not look at all. People in vehicles do not react, except Firewarriors. Invisible people react only during order 28.
- People who pray (order 27, after the walk) react only while the head still has its trigger and their life is 512 or more. Guards of the Shaman (order 30) react even if the player insisted on the order (flag 0x40).
- `level_flags_2` (00895da4) has two switches: 0x2000000 turns off all automatic reactions (emulated), 0x4000000 all damage to people, buildings and vehicles.

## Tables

Constants come from `levels/constant.dat`, which overwrites the built-in values by name at startup. The program's name list is at 005aa5f0 (341 rows of 31 bytes: name[25], size, flags, pointer). Flag 1 means percent, stored as n*256/100. Flag 4 means the file set it. Names that do not match are silently ignored: `SW_BLAST_RATE_TOWER` 100 and `FIGHT_DAMAGE_SHAMAN` in the file do nothing.

| Constant | Address | Value |
| --- | --- | ---: |
| Firewarrior reload, ground / tower | 005aa46c / 005aa474 | 25 / 36 turns |
| Firewarrior damage, ground / tower | 005aa470 / 005aa478 | 100 / 400 |
| Shot at a Shaman in a vehicle, part of her full life | 005aa5e8 | 128/256 |
| Blast damage, building / person or vehicle | 005aa50c / 005aa510 | 40 / 50 |
| Allies pushed by one Blast | 005aa5b8 | 5 |
| Bloodlust: melee factor, damage-taken shift, reload shift | 005aa5ac, 005aa5b0, 005aa5b4 | 3, 3, 3 |
| Height factors, one per 128 height units | 005aa558, i32[8] | 204, 230, 256, 281, 307, 332, 358, 384 |

Person models (005a7060, 50 bytes each):

| Model | Life | Fight damage (+1b) | Fight rank (+17) | Range idle / ordered (+18, +19) | Building damage per turn (+16 >> 2) | Shot damage /256 (+2c) | Kill value (+1e) |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| 2 Brave | 1000 | 60 | 1 | 5 / 1 | 7 | 256 | 1 |
| 3 Warrior | 1800 | 360 | 2 | 5 / 1 | 12 | 12 | 2 |
| 4 Preacher | 1100 | 60 | 1 | 3 / 1 | 7 | 256 | 2 |
| 5 Spy | 600 | 60 | 1 | 0 / 0 | 7 | 256 | 2 |
| 6 Firewarrior | 700 | 60 | 3 | 11 / 5 | 16 | 256 | 3 |
| 7 Shaman | 2000 | 60 | 2 | 3 / 1 | 10 | 256 | 5 |
| 8 Angel of Death | 10000 | 60 | 0 | 7 / 7 | 31 | 25 | 0 |

- +2f is the scan mask: scan when `counter & mask == 0`. It is 3 for all, 1 for the Preacher. The Spy never scans because his range is 0.
- +30 flags (u16): 0x40 ranged fighter with a reload; 0x80 ducks when a shot of his own tribe passes within a cell and he stands still; 0x200 is not knocked back by a shot while alive (Warrior, Preacher); 0x800 does not react by himself while the order has flag 0x40; 0x1000 preferred target (Firewarrior, Shaman, Angel); 0x2000 may chase people who sit in vehicles.
- Orders (005a7dc0, 22 bytes each): +3 is the range mode: 0 never looks, 1 idle range (orders 11, 16 to 18, 21, 25, 30 to 32), 3 ordered range + 2 (27, 33), 2 ordered range (all others). Automatic orders always use the idle range, except for Firewarriors. +a is u32 flags: 0x800 payload is an area (cell and half sizes in cell bytes), 0x400000 Firewarrior may return fire.
- Order flags byte: 1 cancelled, 2 may attack buildings, 4 no range limit (hand fighters may choose a target at any distance), 0x10 also accept full fights, 0x20 automatic, 0x40 player insisted, given with Shift (a Preacher with order 28 may then hit anybody).
- Person states (005a6f78, 5 bytes each): +1 bit 8 idle, also reacts to buildings; +1 bit 0x10 valid member of a fight; +1 bit 0x40 never reacts; +2 bit 4 cannot be targeted; +2 bit 8 may return fire.
- Building model +21 is the number of attackers that counts as full, +22 (u16) the radius of the circle around its inside point (the centre for model 19) where they hit it. A Shaman stands on the point itself.

## Who may be attacked

The same test is copied inline into about ten functions. A target person must have life over 0, not be dying or busy in the Vault (flags2 0x10000), not wild, not own or allied, not invisible (flags4 0x1000), and neither side may be a Spy who looks like the other's tribe. Extra rules by attacker:

- Preacher: only Preachers and Shamans, the nearest one, also in a tower. In the final battle (`game_flags` 2) the rule lets him hit everyone, but his search still looks only for these two.
- Firewarrior: everyone, but not a Shaman in the final battle. Passengers and fighters too, but nobody inside a building or tower (flags2 0x800000), and nobody in state 23 (listening to a sermon). He can only shoot the building.
- Only the Angel and the Firewarrior may target an Angel. The Angel also finds people in towers.
- Hand fighters also skip people in buildings, in vehicles, in state 23, airborne or already in a fight. Such fighters are reached through the fight object. People in a meeting can be chosen; the attacker then waits (step 8).
- Invisibility ends (004da170, sound 0x35) when the person enters a fight, enters a building to attack it, shoots, sets a building on fire as a Spy, or preaches to a listener.
- The alliance mask is u8[4] at game_state + 0xc373e. It is read one way only: attacker's mask, victim's bit.

`select_combat_target` (0051c4c0) collects at most 64 candidates, row by row through the area. It sorts them by distance with a stable bubble sort. Distance beyond the nearest is cut into bands of one cell. Inside a band the order is: fight with a free place, person, building, plan. The first pass skips reserved targets, the second takes them anyway. Fights without a free place count only when there is nothing else at all, and a reserved one only with order 19 or flag 0x10. Computer tribes ignore building model 10.

**Reservations.** Each choice adds 1 to the target's `reaction_timer` (+31) and sets `reaction_duration` (+32) to 48. When the count reaches 3 on a person, or the building table value on a building, flags4 0x100000 is set: reserved. While it is set, the count falls by 1 every 2nd turn and the duration by 1 every turn; when either is used up, both marks are cleared. A fight starts with count 1, gets duration 32 and has the limit (fight damage of its centre person / Brave fight damage) + 4: 5 around a Brave, 10 around a Warrior. It is marked only by the next choice after the limit is reached, and unmarked when a fighter leaves. Firewarriors use a separate mark, 0x200000, without a count.
- When someone on his way to a fight gives up or loses his order 19 or 21, `release_attack_reservation` (0051ff40) takes 1 off the fight's count and clears the mark, whatever the count is.
- Quirk: on a person or building the count only goes down while 0x100000 is set. A part-filled count stays.
- Quirk: the Firewarrior mark is only cleared together with 0x100000. A person once shot at stays marked for the rest of his life (emulated, 200 turns), so Firewarriors prefer unmarked people.
- Quirk: `step_attack_reservation` skips class 10, so the duration on fights never runs down.

## Attack order steps

`substate` of the person in `step_attack_order`. Within a step, `animation_mode` (+a8) is the mode. `flags2` 0x40000000 marks the first visit of a step, assignment 0x10 the first visit of a mode.

| Step | Meaning |
| ---: | --- |
| 0 | Walk to the area. Look for targets every 4th turn, but only once in range of the area. If it has none, an automatic order looks around the person, others are finished |
| 1 | Go to a fight. Modes 0x22 approach, 0x26 walk to a waiting place, 0x27 / 0x28 stand there facing away / towards it |
| 2 | Chase a person, 64 turns at most. Within 280 units on each axis this starts a meeting |
| 3 | Attack a building. Modes 0x1e to the door, 0x1f go in, 0x25 pull defenders out, 0x17 walk to a random inside point, 0x2e hit for 8 to 23 turns. Building model 19 has no door: 0x34 walk to a random point around it, 0x35 hit without end |
| 4, 5 | Walk to a building plan, then trample it for 18 turns |
| 6 | The target stands in a building: go in and fight him there |
| 7 | Joining failed: wait 16 turns, retry |
| 8 | The target is in a meeting: wait up to 8 turns, then choose again |
| 10, 11 | Shoot a person / building. Modes 0x2c firing (5 turns on foot, both shots leave on the first), 0x28 stand still until the shot is gone, 6 turns at most, 0x2d reloading, 32 turns at most. Then back to step 0; an automatic order ends after each volley and must be triggered again |
| 12 | Chosen target (order 28) cannot be reached now: wait 8 turns |

During steps 1 to 11 an automatic order searches the person's own cell again every 4th turn and switches to what it finds. Up to eight attack marches (not Firewarriors) that are more than 0xa00 units from their goal are grouped by payload in the table at 00afc288. When a group gets within 0x600 units, `announce_combat_marches` plays a voice for 1, 2, 3 or more people. **Original bug:** `order_attack_object` (0043b670) and `order_forced_attack` (0041cc20) set only half of the payload. The rest is what lay on their stack, so people with the same goal can count as several groups.

## Meetings and fights

Group fields: see `names.json` (`melee_encounter`, `fight`).

- `start_meeting` (0051e150) kinds: 0 in the open, 1 attacker pulls a defender out of a building, 2 both go inside. Steps: 1 to 3 building, 4 stand and face, 5 run at him (40 turns, then the meeting ends), 6 shove, 7 fly back, 8 run at him again. When they are within 315 units it becomes a fight.
- `game_flags` 0x40 skips all shoving, here and in fights. Mission 1's script sets it (script opcode 0xb0 with 0x3ff). Missions 2, 5, 10 and 25 do not have it on their first turn.
- A fight has 6 places but at most 3 per tribe. When both sides have 2 or more, the last person of each side leaves into a new fight at once, so the largest fight is 3 against 1 (emulated). Someone of higher fight rank replaces a weaker one of his own tribe when the side is full. Firewarriors never join: `available_fight_slot` returns 255 for them, which target choice reads as "free" and joining rejects.
- The lone fighter stands in the centre; with two people it is the one who was attacked. The others stand 180 units away, at 0 and 90 degrees for two, at thirds for three. When the centre changes, the group jumps there and turns by half. Every 32 turns, with a chance of 1 in 2, the angle changes by 113 to 453 units.
- Every 32 turns, and when created, the fight checks its ground and moves up to 8 cells if it does not fit. A fight on a building cell is moved to the building's door at once.
- A fighter in place (step 1, within 11 units) draws one random number each turn. The centre draws a second one to pick an opponent. The others always fight the centre.

| Opponent | Draw 0 to 15 | Action |
| --- | --- | --- |
| Ready (step 1) | 0 to 4 | Step 2, punch that shoves |
| Ready | 5 to 13 | Step 4, special |
| Ready | 14, 15 | Step 3, hit |
| Ready, attacker is a Shaman | 0 to 6 / 7 to 15 | Step 2 / step 4 |
| Busy but within 360 units of his place | 0 to 3 | Even: 4, odd: 3. Only with 3 or more in the fight; 4 if he is not in state 25 |

- Damage falls on the first turn of the action: `max(32, fight_damage * life / max_life)`, times 3 with Bloodlust. Steps 2 and 3 also hurt the attacker with the opponent's damage. The special (4) does not. Both damages are computed first.
- A ready victim goes to step 5 (4 turns, then 7: thrown back 35 to 104) after a punch, or to 6 (his hit animation, 7 turns for a Shaman) otherwise. A Shaman always goes to 6. A busy victim just loses life.
- Melee damage ignores Shield. Bloodlust divides all damage taken by 8.
- A person over 2048 units from the centre drops out. The winner's tribe gets one battle won.
- Quirk: `clean_fight_roster` clears places by the index in the packed list, not the place itself. After an earlier place became empty it clears the wrong one. `fight_center` mixes the two indexes in the same way.

## Firewarriors

- Range in cells across: `(height factor * range >> 8, plus 4 in a tower) | 1`. A target is in reach when both axis differences are below `range * 256 + 56`. On low ground that is 9 cells, in a tower 13. The final battle uses 19. While he has order 19 he reacts only within the ordered range 5, but the shot test always uses 11.
- Line of sight (0051f990): 1 to 16 samples, one per 384 units. It fails where the ground is more than 140 above the straight line between the stored heights. The tower's extra height is not used here.
- Target choice (0051d0b0): the nearest person closer than 1153 units wins at once, marked or not. Otherwise: Angel, Shaman, Firewarrior, person in a balloon, person in a boat, other people, buildings, plans. Unmarked ones first. Aboard a vehicle, an automatic order first accepts only the first three kinds, then looks around itself for anyone.
- A volley is two shots, started 96 units to each side. **Only the second one does damage**; the first is for show. Shots fly 512 units a turn, follow the target and cannot miss. If the target is gone they hit the last known point. Each shot leaves a trail effect (class 7 model 3) every turn, which takes an object slot.
- Shots at a point (victory shots, 1280 ahead and 3072 up) only make a sound, but the reload starts as usual.
- The hit does two things. Every person in the cell of the hit who is not own, allied or wild takes a fixed 100, a vehicle of another tribe (allied too) takes 100. Then the target person takes `shot damage * 100 / 256`, or 400 instead of 100 from a tower. Totals on the target (emulated for Warrior and Shaman): Brave and most others 200 / 500, Warrior 104 / 118, Angel 109 / 139.
- A Shaman in a boat or balloon takes half of her full life from each hit, plus the 100.
- A building takes 100, from a tower 400. A ghost's shots do nothing.
- "From a tower" is decided when the shot hits: the shooter must still be alive and in a cell of building model 4.
- Shield stops the damage to people. **Bloodlust does not raise shot damage**: the code tests the flag on the shot, but nothing ever copies it there (emulated: 200 stays 200). It only shortens the reload to 3 or 4 turns.
- The reload counter is byte +b2, the same byte as a Spy's disguise. So the player can block an enemy Firewarrior by pointing at him ([interface](interface.md)). It falls by 1 a turn, but the step from 1 to 0 happens only when `counter & 3 == 0`.
- **Original bug:** when someone fires, the 1st, 2nd, 3rd... Firewarrior of his tribe in the same cell gets 0, 1, 2... subtracted from the reload byte, to spread the volleys. It wraps around. If they are already loaded, 0 becomes 255 and they do not shoot for 20 seconds. Of four stacked Firewarriors only two kept firing (emulated).
- Return fire: a Firewarrior who is loaded when a shot hits him remembers the shooter. When he lands, is still loaded and has a clear line (range + 2), he enters state 36 and fires back (004df220).
- Knock back: 64 units flat and 110 up. Living Warriors and Preachers and living passengers are not thrown; they only hop 36 up.

## Blast wave

Class 7 model 1 (0050b740). The Blast spell uses model 78, the same wave, which also gives enemies in the middle cell a trail of fire for 16 to 31 turns (it costs them no life). Lightning, Firestorm, Tornado, Volcano, the Angel, collapsing buildings and wrecked vehicles use the same wave.

- It lives 3 turns with radius 2, 4, 5 cells. The cell search (0049a2f0) visits the middle cell twice, and also the first cell of each inner ring, straight along +y.
- Each visit does 50 to every enemy person and vehicle in the cell. Totals for people (emulated), with the push:

| Cells from the middle | 0 | 1 | 2 | 3 | 4 | 5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Most directions | 200 | 150 | 150 | 100 | 100 | 50 |
| Straight along +y | 200 | 300 | 250 | 200 | 150 | 50 |

- In the middle it is 100 on the first turn, then he flies off and takes the rest elsewhere. A vehicle in the middle stays and loses 300.
- Buildings are hit on the first turn only, but 40 for every visited cell of their ground, plus 40 for each visit of the cell that holds the building object. One wave in the middle of a 3 by 3 hut does 520, two cells to the side 280, four cells 0 (emulated).
- **Original bug:** the hit on the cell with the building object does not test the building's owner. It reuses the answer "friend or not" of the last person, vehicle or effect the wave looked at, "not" if there was none. So a wave on an own hut does 80 damage (emulated), or 0 if a friend was looked at just before. The sparks of the Blast spell count as friends, so the spell itself does 440 to the hut above, not 520.
- Push falls off evenly to zero at 1280 units, from 140 flat and 98 up.
- Allies are pushed on the last turn only and take no damage. At most 5 are pushed, in cell-list order. People in the middle cell count twice, so three of them use it up. With four in the middle and three next to them, only the four flew (emulated).
- The caster's own Shaman, Angels, passengers and shielded people are not pushed, but each one of the own side still uses up one of the 5 (emulated: with the Shaman first in the list only four others flew). Enemy passengers still take damage. Shield also stops the damage. People with flags3 0x20000 are ignored.

## Boats and balloons

Models 1 and 2 are boats, 3 and 4 balloons. Table at 005a7938, 23 bytes: +0 life, +4 mesh, +6 name text, +8 seats (boats 5, balloons 2), +9 seat layout, +a rest state, +b moving state, +d height above buildings and blocked cells (560), +f height above ground (200), +13 wood, +15 flags (1 = flies). Seat 0 is the driver.

| State | Meaning |
| ---: | --- |
| 1, 2 | Boat at rest, balloon at rest |
| 3, 4 | Boat moving, balloon moving |
| 5 | Boat sinks by 8 a turn and is gone below -191. Over land it bursts at once |
| 6 | Balloon rises by 80 a turn and bursts above 1023 |
| 7 | Empty and at a spot where nobody can board: drifts at speed 8 to a better one |
| 8 | Boat on dry land: crew thrown out, tips over, 160 to 287 turns to live. Goes back to rest if water returns |
| 9 | Tumbling wreck. No code sets it |

- **Life (+98) is a timer.** It loses 1 a turn and is refilled to 5000 each turn while the vehicle moves or has passengers. An empty idle vehicle breaks after 5000 turns, about 7 minutes. A crewed one is only lost when about 5000 damage comes within one turn.
- Quirk: exactly 0 stops the timer. That vehicle neither ages nor refills. The next damage destroys it (emulated).
- `damage_vehicle` (00466f00) ignores the vehicle's own tribe but not allies. Only the Blast wave (50) and Firewarrior shots (100) call it. A breaking vehicle throws its crew out and does not hurt them; the water may.
- Driver (00466760): each turn the first seat whose person has an order still to do swaps into seat 0. "Board this vehicle" does not count as such an order. A Shaman who is casting counts as having one.
- Speed: 110. From a stop it jumps to 10, then times 56/32 a turn. Without a driver's walk it falls times 22/32, and below 6 becomes 1. A balloon that must turn more than 55 units slows to 27. For 9 to 38 turns after a collision: times 24/32, not below 6. Balloons climb 22 and sink 16 a turn at most and take the highest wanted height at three points ahead, 2, 4 and 6 steps away.
- It only comes to rest exactly on a cell centre that passes the landing test. Otherwise it slides there by 12 units a turn. The same check repeats every 32 turns at rest and also turns boats along the coast.
- Boats may rest on open water or on a marked shore cell. An empty balloon needs land or shore, a crewed one may hang over open water. One vehicle per cell.
- Boarding (004657d0) takes the first free seat and sets the hold timer (+9a) to 7. The vehicle takes the rider's tribe, or a Spy's pretended one. A rider whose goal is within 440 units of the driver's takes over the driver's route.
- The hold timer falls by 1 a turn, and by 1 more when the driver is walking (his speed is not 0) and his boarding jump is over. A boat boarded by one person with a route left on the 6th turn (emulated); 20 lasts 10 turns.
- Leaving port (00465c50): when the timer is 0 and a seat is free, it is set to 20 again while an allied person within 6 cells, not over open water, is on the way. For a boat his route must pass this cell; for a balloon any balloon route counts. An empty craft counts all tribes. It never checks that the object is a person.
- `find_vehicle_exit` finds one landing point for all: one cell off the boat's bow (two for a balloon) or the shore side of the cell. Then seven more directions, at 768 or 1024 units. Then the vehicle's own position with result 0. A person leaves with 160 flat and 60 up. Unloading by command also needs a place where people can board and a speed below 12 (00466f30).
- Quirk: `route_vehicle_available` (004ebab0) looks for a boat even on balloon routes, so people walking to a balloon plan again every 16 turns.
- A vehicle dips by 16, 8 and 4 after someone boards, leaves, shoots or is hit (+a0). Balloons bob with period 32: up to 4 a turn, about 28 from top to bottom, passengers included (emulated).
- New vehicles move to the nearest landing cell, then 162 units along the shore direction, even from a good spot. Navigation flag 0x200000 skips this; every balloon sets it.
- Reward vehicles are created at the hidden template's place, then the template's record is copied over the new one (004ede10, also used for other rewards and the Angel) and the object is stepped once. Position, state, id, list links, counter and four flag bits stay new. Heading, life and navigation flags come from the template.

Terrain category table at 005aa328, 14 bytes each: +0 kind (1 land, 2 water, 4, 8, 0x10, 0x20 coast shapes), +1 shore direction 0 to 7 in steps of 256, -1 for none. "Coast" is kind & 0x3c. Shape 0x10 cannot be a landing place.

## Statistics

`game_state + 0xccc4e` holds u32[4 tribes][12]: 0 battles won, 1 own people lost in melee (someone hit again before he is removed counts again), 3 followers killed, 4 buildings destroyed, 5 Shamans killed, 6 followers lost, 7 buildings lost, 8 Shamans lost. Kills by a member of a computer task (person +af, 1 to 9) add the victim's kill value to that task.
