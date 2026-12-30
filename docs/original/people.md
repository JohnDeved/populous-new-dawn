# People

A person is a class 1 object: wild person, Brave, Warrior, Preacher, Spy, Firewarrior, Shaman or Angel of Death. Record: `person`, 179 bytes. Code: mainly 0x4d23d0 to 0x4e3450. One turn is 1/12 s. One cell is 512 position units. Distances are tested separately on x and y unless noted. Angles run from 0 to 2047.

## How it works

- `person.state` (+0x2c) picks the behaviour. `init_person_state` (0x4d2740) enters a state, `step_person` (0x4d32b0) runs it once per turn. The switch in `step_person` is on `state - 1`.
- Ordinary people live in state 10 and follow their order queue. When it is empty they enter state 17, walk to a resting place and rest in state 19. Every order type is a sub-controller of state 10.
- Orders, fights, buildings, spells and the computer players take people over by setting `state`, unless `flags2 & 0x100000` (locked) is set.
- A state change is always the same: `previous_state = state; state = new; init_person_state()`.
- `default_person_state` (0x402e30) is the state after any interruption: 10, wild 8, Angel 28. In the final battle (`game_flags & 2`) the Shaman gets 39. After the last order the state is 17 (type table +5), or 41 after a victory.

### Order of work in `step_person`

1. `prepare_person_turn`: counts down a Firewarrior's reload, drops the route if the person was pushed, applies "reset to default" (`flags2 & 0x10`), ends one-shot idle animations, replans a route (`flags2` bit 31).
2. Hit reaction, airborne mark, `step_physics`. A person in a vehicle then loses the pushed and airborne flags.
3. The Shaman calls nearby resting people (0x4e0270). A Spy's disguise countdown runs.
4. The state controller. It is chosen after physics, once. Its return value is the next state, 0 means stay. The new state is entered at once but its controller first runs next turn.
5. `update_person_health`, unless the table forbids it for the state he is in now: drowning test, death test, healing, hit by lava (`flags2 & 8`, enters state 31). In the air only the drowning test is left, and it says no: nobody dies or heals before landing.
6. People with a tribe only: look for enemies, idle work (0x4d9bd0), Spy checks, tribe alarm, final battle border, burn trail, Hypnotise, invisibility, Shield and Bloodlust timers.
7. Clear `flags2` bits 0x4 (ground changed) and 0x2000 (pushed).

New objects are put at the front of the list, so a person created during a turn is first visited on the next turn. "Every n turns" below tests `counter`, which starts from a running number per class, so people are out of step with each other. Only healing uses the turn number. `recount_tribes` runs after all object visits and corrects every count.

## Types

Table 0x5a7060, 50 bytes per model. Values marked (constant) come from `levels/constant.dat`, so read them from there.

| Offset | Meaning | Wild 1 | Brave 2 | Warrior 3 | Preacher 4 | Spy 5 | Firewarrior 6 | Shaman 7 | Angel 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| +0x04 / +0x05 | default state / state after orders | 8 / 8 | 10 / 17 | 10 / 17 | 10 / 17 | 10 / 17 | 10 / 17 | 10 / 17 | 28 / 28 |
| +0x06 | physics row (0x5a7b90) | 0 | 2 | 14 | 15 | 16 | 17 | 18 | 19 |
| +0x10 | life (constant) | 32 | 1000 | 1800 | 1100 | 600 | 700 | 2000 | 10000 |
| +0x1a | healing per 8 turns | 0 | 4 | 6 | 4 | 4 | 6 | 32 | 0 |
| +0x1f | weight in the housing limit (constant) | 0 | 1 | 1 | 1 | 1 | 1 | 0 | 0 |
| +0x2f | enemy scan when `counter & mask` is 0 | 3 | 3 | 3 | 1 | 3 | 3 | 3 | 3 |
| +0x30 | flags, 16 bits | 0x0001 | 0x08af | 0x0aaf | 0x4a8f | 0x08af | 0x386f | 0x1d1f | 0x1110 |

Also +0x07 and +0x08: wild people's tree and water delay (64, 58). +0x09: their search radius (12 cells). +0x0a and +0x0c: sinking speed (-16) and death depth (-256).

Type flags: 0x2 takes orders. 0x8 heals and gets a random maximum life. 0x20 can be converted by a sermon. 0x40 uses byte +0xb2 as a reload timer. 0x100 immune to fire panic and Swarm. 0x400 rests where she stands instead of in a circle. 0x800 does not break off orders that carry order flag 0x40 to fight. 0x2000 Firewarrior and 0x4000 Preacher tests.

Walking speed is `base + random % (base / 4)`, drawn again at most state changes and starts. Physics row +4 is the walk base, +6 the run base used toward an enemy. Bloodlust doubles walking, not running.

## States

The state table is at 0x5a6f78, 5 bytes per state: +0 is the HUD category (1 selected, 2 idle, 3 housed, 4 busy), then 16 bits of flags.

| State | Meaning | Flags | Duration and exit |
| ---: | --- | ---: | --- |
| 1 | Short wait | 0x100a | 50 to 99 turns |
| 2 | In deep water | 0x2065 | sinks 16 a turn, dead at height -256, saved if carried onto land |
| 3 | Dying | 0x2465 | body and kill credit on the next visit |
| 5, 6 | Wild: walk to a tree, to the shore | 0x0040 | 128 turns at most, then 15, 16 |
| 8 | Wild: wander | 0 | see below |
| 10 | Follow orders | 0x1b04 | queue empty |
| 14 | Selected by a computer task | 0x1070 | until the task orders or releases |
| 15, 16 | Wild: chop, stand at the water | 0x0040 | 50 to 99 turns |
| 17 | Walk to a resting place | 0x180a | same cell as the goal: 19 |
| 19 | Rest | 0x180a | |
| 21 | Inside a building | 0x1008 | |
| 22 | Cast | 0x0241 | 10 turns |
| 23 | Listen to a sermon | 0x2164 | see below |
| 24 | In a Tornado | 0x2465 | 11 to 18 turns, then thrown |
| 25, 29 | Fight | 0x2174, 0x2064 | combat code |
| 26 | Panic from fire or impact | 0x2464 | 65 turns, then a new anchor here |
| 27 | Killed by a Swamp | 0x2445 | state 3 on the next visit |
| 28 | Angel | 0x2061 | |
| 30 | Passenger | 0x1008 | until out of the vehicle |
| 31 | On fire | 0x2460 | 71 turns, but only Bloodlust survives them, see below |
| 33 | Route blocked | 0x1080 | retries, then slowly dies, see [orders](orders.md) |
| 34 | Wild: meet someone | 0 | 100 to 199 turns |
| 35 | Look at the camera, after a building plan was placed or removed nearby | 0x1000 | 24 turns |
| 36 | Firewarrior shot | 0x1140 | animation length |
| 38 | Walk to a point and cast | 0x0040 | orders code |
| 39 | Final battle | 0x2460 | |
| 40 | Seized by an Angel | 0x2661 | until released |
| 41 | Celebrate | 0x0460 | |
| 42 | Shaman in the Prison (building 19) | 0x2461 | never ends. She cannot be selected (`flags4` 0x80) and ignores orders |
| 43 | Scatter (D key) | 0x1904 | 12 turns or an obstacle |
| 44 | Struck by Lightning | 0x0465 | 18 turns, then 3 |

States 4, 7, 9, 11, 12, 13, 18, 20, 32 and 37 have code or data but nothing in the program enters them.

State flags: 0x1 no health visit. 0x2 idle, may pick up work. 0x4 gives up the resting place. 0x8 free for computer tasks. 0x10 keeps the fight and work target. 0x20 cannot be converted. 0x40 does not start fights. 0x100 looks for enemies at once after leaving. 0x200 draws no new speed on entry. 0x400 cannot be targeted. 0x800 a Firewarrior may return fire. 0x1000 can be called to help by a tower that holds a Warrior. 0x2000 left alone when a whole tribe is ordered to attack (last stand).

## Fields that are easy to misread

| Offset | Meaning |
| --- | --- |
| +0x2d | substate. `flags2` bit 0x40000000 is set together with it and means "first visit of this step" |
| +0x70 | timer of the state. Exits test `< 1`, `== 0` or `< 0`, and this differs per state |
| +0x72, +0x89 | target and work target, object ids. +0x89 is the Preacher in state 23 and the Tornado in state 24 |
| +0x76 | assignment bits: 1 owns a resting slot, 2 slot has moved, 4 being trained in a school, 0x10 entry flag for the inner phase +0xa8, 0x20 in a marching group, 0x40 Preacher has listeners, 0x80 one-shot animation, 0x200 keep the pose in a vehicle |
| +0x7b, +0x7c | wild: turns/4 until the next tree and water visit. Angel: +0x7c is her variant |
| +0x7e | turns left of a one-shot idle animation. Turning is spread over them, and state 17 does not count as arrived before they end |
| +0x80, +0x82 | resting cell and slot: low 4 bits slot, high 4 bits circle size |
| +0x87 | turns spent idle |
| +0xa3, +0xa5, +0xb1 | turns/8 left of Invisibility, Shield, Bloodlust |
| +0xac, +0xad | turns/8 left of Hypnotise, and the real tribe |
| +0xaf | not 0: reserved by a computer task. Read through 0x4f2480 |
| +0xb0 | last attacking tribe, -1 again once life is full |
| +0xb2 | Spy: disguise. Firewarrior: reload. Preacher: 1 gesture playing, 2 fewer than five listeners. Angel: people killed |

Flags used by the rules: `flags2` 0x80 turn to the angle at +0x57, 0x4000 no physics, 0x8000 walks backwards, 0x80000 in the air, 0x100000 locked, 0x200000 turns at once, 0x800000 inside a building. `flags3` 0x800 scan for enemies now, 0x1000 life at a quarter or less, 0x8000 Shield, 0x80000 Bloodlust, 0x1000000 was converted by a Preacher. `flags4` 0x80 cannot be selected, 0x400 thrown, 0x800 ghost, 0x1000 invisible, 0x4000 hypnotised, 0x40000 walks home after conversion.

## Life, healing, death

- People except wild ones and Angels get `3/4 life + random % (1/4 life)` as life and maximum. In Mission 12 it is one less, for all of them. Wild people and Angels start with the full type life and a maximum of 0.
- Healing runs when `turn & 7` is 0, for everybody on the same turn, also inside buildings. It is added when life is below the maximum and is **not** capped, so life can end up to 31 above the maximum.
- Damage (`damage_person` 0x4da080): Shield blocks it unless the caller passes 1 as last argument. Bloodlust shifts it right by 3. `level_flags_2` bit 0x4000000 (0x895da4) turns all damage off. State 31 and the Angel subtract life themselves and ignore Shield.
- State 31 costs `type life / 32` every turn (rounded down) and lasts 71 turns at speed 110. He still heals. An unhurt person dies after 25 to 35 turns. With Bloodlust the cost is also shifted by 3, so he survives and gets a new anchor there. Checked in the emulator.
- State 33 takes 56 life every 8 turns, less the healing, once its patience is over ([orders](orders.md)). It ends when a route opens. In the final battle people with a blocked route die at once.
- Life below 1 leads to state 3. That visit sets life 0 and plays the sound. The next visit makes the body, credits the kill and removes the person. For one turn the dead person still counts in the population.
- Ghosts leave no body, no kill and no respawn. A sound and a puff only. `recount_tribes` does not count them.
- A hypnotised person who dies is given back to the real tribe first. When Hypnotise ends, a new person is created for the real tribe with the old life, maximum and cargo. If the real tribe is beaten by then, he stays with the new one for good.

## Bodies, the Shaman's return and new wild people

Every body is object class 10, model 12, stepped by 0x5029d0. +0x74 is the person's model, +0x75 the model to create later (7 for a Shaman, 1 for anyone else), +0x77 the wood he carried.

| Step | Turns | What happens |
| ---: | ---: | --- |
| 0 | 4 | falls |
| 1 | 128 | lies, kept on the ground |
| 2 | 3 | ends, splash if the ground is water |
| 3 | 32 | spirit rises 40 a turn, wood drops at 512 above ground |
| 4 | 300 | hidden. With 5 left a Shaman body starts the reincarnation wave (effect 8) if the tribe has people and no Shaman |
| 5 | | creates the person, with a spark burst (effect 9) on every try |

- Wild and drowned people start at step 3.
- The Shaman returns 468 turns (39 s) after the turn she entered state 3, at the tribe's start point (measured in the emulator). The body counts its creation as the first turn of step 0. She does not return if her tribe is beaten: `defeat_tribe` deletes her body. A tribe is beaten when it has no people, tested every 16 turns. If creating her fails, step 5 tries again each turn. It also waits there as long as the tribe has another Shaman, and brings the next one back at once when that one dies.
- The wave clears her place. It levels the ground as at a level start ([state](state.md)), but it does not touch wild people. Everybody of another tribe in it, allies too, panics (state 26) and loses half of his type life. Shamans and Angels are spared, and so are people who already panic, so each is hit once.
- Her death costs the tribe a quarter of its mana (`SHAMEN_DEAD_MANA_%_LOST`, 64 of 256). For a human player the mana already in charging spells counts too. The killer's tribe gets the same amount over time (`_GAIN`).
- **The world keeps its population.** Any other body becomes a new wild person on a random walkable cell anywhere on the map, as long as wild people plus all tribes are fewer than at the start (wild people at the start plus 6 for each active tribe, 0x4da9e0). So wild people also appear in missions that start with none.
- **Each birth kills a wild person:** the first in the wild list, which is the oldest, goes to state 3. Only he is tested: if a level script protected him (+0x7f bit 2) or he is locked, nobody dies.

## Births

`step_hut_birth` (0x404c80), for huts (building models 1 to 3).

- Every 4 turns the progress (building +0xa4) grows by `2 * (people inside + 1)`. An empty hut also breeds.
- The goal is `birth time * band / 256`: 4000, 3000 or 2000 for hut size 1, 2, 3 (`HUTn_SPROG_TIME`). The band is entry `(people + 1) / 10` of the table at 0x5aa47c, from 76 to 512.
- No birth when people + 1 reach the smaller of 200 and `6 + 3 * small + 5 * medium + 7 * large finished huts`. Progress is then 0. The Shaman does not count. A tribe that a script made attack with everybody (tribe `flags2 & 0x40`) has no births either.
- The new Brave appears inside and gets a resting point one cell beside the door ([buildings](buildings.md)).

## Rest

- State 17 searches outward from the anchor, up to 32 cells, for a cell where a person can stand. The Shaman stops where she is when she is within 567 units of it. A Preacher gives himself order 17 (preach here) instead. In a vehicle the person goes to state 30, in a building to 21.
- State 19 takes a slot in a cell: 6 people at most, on a circle of radius 80, 100, 120, 130 or 140 for 2 to 6 people. One person stands in the middle. Slots count from 1, 0 means none. Points are at 0x895efd, all sizes one after the other, and each size starts with its center, so size n has n + 1 points.
- A newcomer first gets size 1 if he is alone, else size 0, which reads the points of size 6. `rebuild_resting_slots` sets the real size when he has settled.
- **Original bug:** when somebody leaves, `rebuild_resting_slots` (0x4d56f0) renumbers with bytes that can pass zero, so a lone person can hold slot 4 of circle 1. The position is then read from the next circle's points. This really happens.
- Substates: 1, 2 walk to the slot, 3, 4 settle for 10 turns and drop wood, 5 stand, 6, 7 look away and back, 8 Shaman, 9 look at the Shaman, 10 long gesture. Every 32 turns substate 5 draws two random numbers: 13 of 32 look away, 3 of 64 make a gesture (animations 161 to 163). Only Braves do it in a circle. Warriors and Firewarriors do it when they stand alone, the others never.
- The Shaman, every 8 turns, turns one own resting person in the 9 cells around her to substate 9. He faces her until she is more than 2359 units away, tested every 32 turns.
- `idle turns` count only while nobody reserved the person. Above 255 he looks for work. If there is none the counter drops to 128. The Shaman and people in vehicles do not look. People with `flags4 & 0x40000` walk home if they are 16 cells or more away (nearest tower, else the start point). Braves join a building site of their tribe within 16 cells (computer: 48). People of a computer tribe also enter the first hut with room within 16 cells. A human player's Spies never do any of this.

## Wild people

- They wander: 33 to 64 turns walking in a random direction, 65 to 128 turns standing, turning every 32 turns.
- The two delays start at half the type value plus a random part and drop by 1 every 4 turns. At 0, checked every 16 turns, they look for a tree or a shore cell within 12 cells.
- Chopping takes real wood from the tree: 1 unit when state 15 starts (a log is 100).
- Every 4 turns they check one random cell of the 9 around them and may stop to greet a person (24 in 128), a scenery object of model 9 or a vehicle of model 3 there (state 34). Two wild people stop together.
- Substate 3 is set by Convert Wild for people standing at water: walk ashore first.
- Converting deletes the wild person and creates a Brave with new life on the same spot.

## Preachers and conversion

Orders 17, 31 (in a tower) and 32 (preach on the spot, taken by himself, see [combat](combat.md)) share `step_sermon_order` (0x43a4d0). A Preacher is preaching when one of them is his current order, his substate is above 1 and he stands still.

| Substate | What he does | Animation |
| ---: | --- | ---: |
| 0 | first visit: goes to 1, with order 32 to 5 | |
| 1 | walks to the point | |
| 2 | opens the sermon, 8 turns | 95 |
| 3 | preaches, timer +0x70 counts up to 840 | 97 |
| 4 | one turn: stops if a later order waits, else back to 2 | 17 (stands) |
| 5 | order 32: preaches here if a person can stand here, else 1 | |

So one round takes 849 turns (measured in the emulator). "Later" means a slot after the order cursor. An order that was interrupted by order 32 sits in the cursor slot and does not count.

**Place.** He tests his goal every 4 turns once he is within 1336 units, and again on arrival (11 units). A person must be able to stand there, a tower is allowed, and no other Preacher may stand in that cell with the same goal cell. One who is still walking there does not count. If the test fails he takes the first good cell around the ordered point, up to 16 cells out.

**Listeners.**
- In substates 2, 3 and 5, every 2 turns, he takes everyone in 3 x 3 cells, or 5 x 5 from a tower. A person joins if he is no ally, not Preacher, Shaman, wild or Angel, and not in a vehicle, locked, under Bloodlust, disguised as the Preacher's tribe or in a state with flag 0x20. The first listener ends the Preacher's own Invisibility.
- A ghost Preacher preaches, but takes nobody.
- A listener walks to the nearest free seat of 48 (circles of 8, 16, 24 at 256, 512, 768 units, table 0x972ae8). If the seat is taken when he arrives he looks for another. If none is free he stays where he is. He sits down with chance 1 in 2 every 16 turns, and then drops his wood.
- He leaves on his own next visit when the Preacher moves, is pushed, changes his order or dies, or when he himself is pushed. In that same visit he already looks for enemies, so he often attacks the Preacher.

**Conversion.**
- **First try after 100 turns, give or take 6. Each try succeeds 1 in 3 times. After a failure the wait is 200 turns, give or take 12.** The first wait is halved, later ones are not. The clock starts when he is taken, not when he sits.
- Success creates a new person of the **same class** with new life for the Preacher's tribe, who walks to a random point 1280 units from the Preacher. If the Preacher's tribe already has 200 people, the listener stays and tries again next turn. A ghost is just removed. People of a tribe with `flags2 & 0x40` (see Births) are converted at once, without either limit.

**End.**
- The timer stands still while he moves or is pushed or the ground under him changes.
- Order 32 also ends when its timer is above 32 and nobody listens, tested every 2 turns.
- **Original bug:** at the end `release_sermon_listeners` (0x43aec0) means to free every enemy listener in range, but its loop never moves on. It only frees those in the corner cell with the lowest x and y, one cell away on each axis (two from a tower), also listeners of another Preacher. The rest leave by their own test.

**Gestures and turning**, only while the timer runs:
- Every 16 turns he may make a gesture: 1 in 4 animation 98, 1 in 4 animation 99, with sound 0x33 (local player) or 0xbd if he has listeners. This draw uses `cosmetic_random`.
- With 1 to 4 listeners he looks at the first one. With none he keeps his direction. With 5 or more, or as a ghost, he turns by himself. Every 16 turns he draws a **simulation** random number: 1 in 4 a slow turn (24 every 8 turns, for 40 turns), 1 in 4 a random angle from a second draw on the next turn.

## Spies

- Byte +0xb2: top 2 bits are the shown tribe, low 6 bits the countdown. Order 16 sets it to 63 (`SPY_DISGUISE_DELAY`). It drops by 1 each turn. The disguise works for rules only at 0. While it counts, the sprite switches between real and shown colour every 2 turns.
- It ends (real tribe shown at once) when he starts a fight, hits a building, is caught by a Swarm or becomes the target of attack order 28. It also ends when a Spy of any other tribe stands in the same cell (every 4 turns), when the human player he copies right-clicks him or lets the pointer rest on him until his name appears (tribe command 0x4e, only once the disguise is complete), when he stands in the range of a tower that holds a **Spy** of the tribe he copies (every 16 turns, not while invisible), and when a computer tribe's defense finds him by chance.
- Sabotage (order 15, 0x439d30): walk to the point, wait 10 turns, plant, step back 8 turns, ignite, wait 24 turns. During the wait and the planting an outdoor person of the copied tribe within 3 x 3 cells reveals him. After ignition a human player's Spy is revealed with the chance set by the target tribe's computer attribute (+0xc369a in the game state). A computer's Spy is never tested, and nobody is in a network game.

## Celebration and scatter

- State 41 (0x4e0af0): substate 1 dances in three ways (jump, slow walk, face the Shaman), 2 Firewarrior shots into the sky (at a point 1280 ahead and 3072 above him, no damage), 3 and 4 a circle in one cell, 5 and 6 a leader with a chain behind him, started when a circle has 6 people, 7 passengers, 8 Shaman. It uses the simulation random numbers, so it changes everything after it.
- Scatter (state 43): random direction and new speed. It works in every state except fights, buildings and vehicles, and the order queue is kept. Without orders the new place becomes the anchor.
- People who march in groups: see [orders](orders.md). A group walks at the walk base plus 1/16, and each new group draws one simulation random number.

## Animations

`set_person_animation_row` (0x4d3ff0) picks an animation by row and person model from `person_animation_rows` (0x5a6d50, 9 columns, -1 is none). The table holds animation numbers. Such a number is an entry of 0x5a6858: first sprite and draw type. Each animation has 8 sprites, one per direction. Rules read `frame` and `frame_time`, so the right animation matters without drawing too.

The columns below give the **first sprite**, not the animation number. The five classes from Brave to Firewarrior share the sprites and differ in the draw type, normally 14 to 18. Wild people have 13.

| Row | Used for | Brave to Firewarrior | Shaman | Wild |
| ---: | --- | ---: | ---: | ---: |
| 0 / 1 | stand / walk | 48 / 40 | 424 / 616 | 8 / 0 |
| 2 / 12 | in the air / thrown through the air | 296 / 152 | 584 / 488 | 248 |
| 3 | pray, look at the Shaman | 64 | 744 | |
| 4 / 5 | stand / walk with wood | 80 / 72 | 424 / 616 | |
| 6 | work | 88 | 424 | |
| 7 | blocked route | 96 | 424 | |
| 10, 8, 16 | fight substates 2, 3, 4 | 120, 104, 200 | 456, 456, 552 | |
| 9 / 11 | hit in a fight / thrown out of it | 112 / 128 | 424 | |
| 13 | sit: listener, person in a building | 144 | 424 | |
| 14 | sabotage | 136 (Brave, Spy) | | |
| 15 | shoot | 56 (Firewarrior) | | |
| 18, 19, 20 | body: lies, falls, ends and rises | 312, 304, 320 | 352, 680, 360 | 8, 8, 248 |
| 21, 22, 23 | idle gesture, one of three at random | 384, 392, 400 | 424 | 8 |
| 24 | in a vehicle | 408 | 424 | 8 |
| 25, 26 | panic, on fire, scatter; states 2 and 27 | 416 | 616 | 0 |
| 27 | struck by Lightning | 776 | 616 | 8 (Angel 784) |

- In the air (`flags2 & 0x80000`) every wanted row becomes 12 if he was thrown, else 2.
- In a vehicle every animation becomes row 24, frozen while the vehicle stands. Not in states 11, 14 and 41, and not with assignment bit 0x200.
- In state 33 on the ground, people of a human player's tribe stand frozen on frame 1 of row 7.
- A change of animation does not restart it. `set_person_animation` keeps `frame` unless the new animation is shorter. `set_object_model` keeps `frame_time` unless it is too large for the new draw type or that type restarts.
- Set directly by animation number: 93 Shaman makes her site, 95 and 97 to 99 sermon, 101 sabotage, 109 cast on foot, 161 to 163 resting gestures.

## Angel of Death

- The rules object is an invisible person, the visible model is a separate object (class 6, model 8, id at +0x89).
- She lives 2500 turns (`AOD_DURATION`, counter at orders[6]) or until 40 kills (`AOD_KILL_COUNT`), then shrinks for 16 turns. Life below 3 makes her explode instead.
- In a single-player game a new Angel first flies in front of the player's camera, for up to 120 turns and until the camera moves. So the camera changes the simulation here.
- Targets: the nearest enemy Angel, else the nearest enemy that is not listening to a sermon, invisible or disguised as her tribe.
- The strike starts within 504 units. The victim goes to state 40. She strikes 20 turns later and takes all life. Shield does not help, Bloodlust leaves 7/8. Then he goes to state 31.
- When the dive starts, everybody of another tribe in the 9 cells around the target panics (state 26), also wild people and allies, but no Shaman or Angel. Not when the target is an Angel or sits in a vehicle.
- With +0x7c not 0 (end of the game) she never dies and splits into more Angels.

## Two special cases

- **The camera is an input.** States 2, 14 and 27 turn people toward the camera of their own tribe, state 35 and a new Angel use the local player's camera. The heading is part of the saved state.
- **Tutorial** (0x89c665 & 0x4000000, level 79): Blue Braves have double life, conversion always succeeds at the first try after the full 200 turns, blocked routes do not hurt, nobody returns as a wild person, converted people do not walk home.

## Not used by the finished game

Class 3 "creatures" (0x445940 to 0x448d10): no code creates one and none of the 25 missions contains one. What they do: [unused](unused.md#animals). One function between them is needed: effects also use `put_object_on_ground` (0x445c20).
