# Spells, effects and worship rewards

How the original (`d3dpoptb.exe`) does it. "Measured" means seen in the emulated program; the rest is read from its code. Addresses are functions unless noted. 12 turns = 1 second. 512 position units = 1 cell. Heights run from 0 (sea) to 1024. Angles run from 0 to 2047. Numbers in the tables are the values after `levels/constant.dat` is loaded ([state](state.md)).

## How a cast works

1. The player's click sends command `0x51` (`process_tribe_cmd`, 0043e8e0). Argument 1: low 16 bits = Shaman or camera cell, bits 16-26 = id of the clicked object, bits 27-31 = spell. Argument 2 = x, y. The clicked object is the person under the pointer, else any other thing there except a guard post. Then x, y is its position, not the ground point under the pointer. The command does nothing while the tribe's cast cooldown (tribe +0xc5e) is not 0, or when a human tribe has no stock. **It checks neither range nor target.** Only the interface (`spell_target_in_range`, 004fefe0) and the computer players do that before they cast.
2. The game creates a **spell object** (class 11, model = spell). `init_spell` (004c14c0) charges the mana cost passed in `creation_args_top`. It is 0 for command 0x51 and the table price for 0x50. It also sets the human cooldown to 12 turns, adds to `spells_cast` and warns the player about some enemy spells. Then the stock falls by one. The stock is lost even if creating the object fails.
3. `face_person_casting` (004c1b80) turns the Shaman and puts her in state 0x16. The spell object waits 6 visits (substate 3), then creates a **shot** (class 8) at the Shaman's height + 96 (+ her `support_height`). She rises 48 units, unless she is in a vehicle or building.
4. `step_spell_windup` (004c1d10) waits in substate 2 until the shot object is gone. Then it creates up to 5 **effects** (class 7) at the target and removes itself. Effects get a second point in +0x57 (`turn_to_x`). Two effects are special: Tornado gets the shot's *start* there, and Land Bridge is created at the start with the target there.
5. Timing seen in the emulator: spell object on turn T, shot on T+5, then flight time, then the effect. New objects go to the front of the object list. An effect created during the object pass therefore gets its first visit on the *next* turn.

- **If the Shaman dies before the shot lands, the spell is lost.** The spell object deletes itself as soon as `tribe.shaman` is null, which is 2 turns after her life reaches 0. A shot in flight still lands, but nothing happens. Tribe flag 0x80000 lifts this: such a tribe casts without a Shaman, with unlimited range, from a point 2688 high in the sky.
- Computer tribes use `cast_computer_spell` (004f4de0). They pay stock if they have it, otherwise mana. Their wait is `spell_delay` (+0x5bd) from the script attributes, not the 12-turn cooldown.
- Cooldowns count down in `process_tribes` (00461510), not in the object pass.

### Shots (class 8)

| Model | Used for | Motion |
| --- | --- | --- |
| 1, 2 | all spells except Blast | 1400 units per turn in 20 steps of 70, trail effect 4. Lands when x, y and height are each closer than 108. `step_spell_shot` (004baf00) is this shot; the level start only reuses it. Each of the 20 steps draws 2 simulation random numbers. |
| 4 | Blast, Firestorm fireball | speed 1000 (250 for Firestorm). `step_fireball_shot` (004bb440) |
| 3 | none of the spells | sprite with a tail, speed 1000 |
| 5 | none of the spells | jagged lightning made of effect 42 segments, 3 turns |
| 6 | Firewarrior | visited from the separate list `late_step_objects`, not the object list |
| 7, 8 | volcano rocks | ballistic, gravity 32 per turn |

- A shot can carry a payload: class +0x7c, model +0x7d. `deliver_shot_payload` (004bb290) creates it on landing **and visits it at once**. Spell shots carry none. Firestorm fireballs carry effect 28.
- **Following.** If the table flag 0x40 is set and an object was clicked, spell and shot copy its position every turn. If it disappears, the last position stays the target. These spells follow: Burn, Blast, Lightning, Tornado, Swarm, Invisibility, Hypnotise, Ghost Army, Convert, Shield, Bloodlust. All others go to the clicked place.
- **Lightning follows only for the eye.** The strike hits the place where the object was when the shot *started*, so somebody who walks on can escape.
- **Shield reflects.** For Blast, Lightning, Tornado and Swarm the game looks in the target cell for a person with a Shield whose tribe is not the caster's. If there is one, a new shot starts there, belongs to *that* person's tribe and flies 4096 units in a random direction. It is checked again where it lands. The effects created in the end still belong to the first caster.

## The spell table: 005a80d0, 62 bytes per entry

| Offset | Type | Meaning |
| --- | --- | --- |
| 0x00 | i16 | kind: 0 unavailable, 1 normal, 2 special (stock from rewards only, never charges unless game flag 0x100) |
| 0x02 | i16 | not 0: network only. `set_network_spells` (004c3200) then sets kind to 0 or 1. Only Ghost Army. |
| 0x04 | i32 | mana cost |
| 0x0e | u16 | sprite of the floating reward |
| 0x10, 0x12, 0x14 | u16 | HFX icons: normal, inactive, pressed |
| 0x16, 0x38 | u16 | text ids: tooltip, encyclopedia |
| 0x1a | u8 | bit 0: can be selected |
| 0x1b | u8 | 0x40 follow the clicked object, 0x80 draw no range ring |
| 0x1e, 0x22 | i32 | range in normal play, range in the land-shaping mode |
| 0x26, 0x27 | u8 | shot model: from the sky, from the Shaman |
| 0x28 | u8[5] | effects created on landing |
| 0x2d, 0x2e | u8 | stock limit: normal, land-shaping mode |
| 0x2f | u8 | Shield reflects it |
| 0x35, 0x36 | u8, u16 | tell the player when an enemy casts it, and for how long |
| 0x3a | u16 | seconds to charge at the "ideal" mana rate (only for the charge-rate bar) |

| No. | Spell | Cost | Range | Max | Effects | No. | Spell | Cost | Range | Max | Effects |
| --- | --- | ---: | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | --- |
| 1 | Burn (unused, kind 0) | 12000 | 2048 | 4 | 5, 3, 39 | 12 | Land Bridge | 70000 | 5120 | 4 | 24 |
| 2 | Blast | 10000 | 3072 | 4 | 5, 3, 78, 38 | 13 | Angel of Death | 510000 | 3072 | 1 | 19 |
| 3 | Lightning | 80000 | 6144 | 4 | 17 | 14 | Earthquake | 175000 | 4096 | 2 | 26 |
| 4 | Tornado | 90000 | 4096 | 3 | 20 | 15 | Flatten | 125000 | 4096 | 3 | 31 |
| 5 | Swarm | 40000 | 6144 | 4 | 21 | 16 | Volcano | 800000 | 3072 | 1 | 15 |
| 6 | Invisibility | 50000 | 4096 | 4 | 13 | 17 | Convert | 10000 | 8192 | 4 | 73 |
| 7 | Hypnotise | 85000 | 4096 | 3 | 16 | 18 | Armageddon (kind 2) | 999999 | 8192 | 1 | 86 |
| 8 | Firestorm | 400000 | 4096 | 2 | 22 | 19 | Shield | 60000 | 4096 | 4 | 82 |
| 9 | Ghost Army (network) | 18000 | 4096 | 4 | 12 | 20 | Bloodlust (kind 2) | 999999 | 4096 | 4 | 87 |
| 10 | Erode | 210000 | 4096 | 2 | 23 | 21 | Teleport (kind 2) | 999999 | 65536 | 4 | 88 |
| 11 | Swamp | 100000 | 4096 | 3 | 18 | 23-30 | land-shaping mode only | 0 | 7168 | - | 46, 49, 47, 50, 48, 52, 53, 54 |

- **Range** (`spell_range`, 004c2e30) is the table range × a height factor: 204, 230, 256, 281, 307, 332, 358, 384 (of 256) for heights 0, 128, ... 896, blended in between. At sea level it is only 80 %. A finished tower under the Shaman adds one third. The test uses the Shaman's own height.
- Target check (`spell_target_allowed`, 004c24f0): 1 allowed, -1 cannot cast, -2 too far, -3 bad place. Only Land Bridge has a ground rule: the target must be dry and the Shaman not in any vehicle. All other spells may be aimed at water.
- For Invisibility, Hypnotise, Shield, Bloodlust and Land Bridge the *interface* (00499ac0) warns or refuses when the target would achieve nothing.

## Stock and charging

- One 56-byte record per tribe at 0096070a: +0 allowed spells (bit = spell), +4 allowed buildings, +0x10 paused spells (**bit = spell - 1**), +0x14 one byte per spell. Low 4 bits = shots now, high 4 bits = shots that came as gifts (only shown in the panel). The level header holds the same record.
- The HUD order (`spell_order`, 004c2fe0): slot 0 is the level's special spell, then all others by rising cost.
- Human tribes: `distribute_mana` (0041a590) runs once per turn after the object pass. Buildings in training first get up to half of the turn's mana. The rest is divided **equally** between all allowed spells that are not paused and not full. It is not spent on one spell after the other. A spell gains a shot when its progress reaches the cost, and the rest carries over. The share is an integer and the rest of the division is lost. If the mana is not more than the number of these spells, all of it is lost. If a spell becomes full its remaining progress goes back and is shared again. With nothing to charge, the mana goes to training buildings and then is lost. Negative mana takes progress away from all spells equally.
- `count_charging_spells` (0041ad70) finds the *most expensive* charging spell, for the charge-rate bar.
- Computer tribes have one pool, `mana`, limited to 1,000,000, and pay each cast from it.
- Panel right click: 0x56 pauses or resumes one spell. With Shift (0x74) all. With Ctrl (0x75) only this one; the same again restores the earlier state from tribe +0x9e9.
- Tribe flag 8 gives free casting.

## Effects (class 7)

`init_effect` (00509c10) switches on the model and sets a *state*. `step_effect` (0050a750) switches on that state: `case n` of the decompiled C is state n + 1. Model and state numbers differ. `init_effect_base` (0050bcd0) prepares every effect: +0x6c = -1, which means "never expires". Most small effects count +0x6c down and disappear at 0.

| Model | Effect | Life and notes |
| ---: | --- | --- |
| 1, 56, 78 | blast wave; one-cell variant; Blast's own wave (also sets people in the centre cell on fire) | 3 passes |
| 3, 4, 10, 55, 66, 68, 85 | trails | mostly 4 turns, then a second phase of 4 (model 3) |
| 5 | burn scenery in the cell | 1 |
| 6 | sink one cell to sea level | 1 |
| 7 | place a reincarnation stone; an old one in that place goes first, with its own burst | 1 |
| 9 | burst of sparks (model 3). Default: 32 sparks, 90 above the place, speed 60, life 1 or 2. Each spark draws three simulation random numbers: life, vertical angle, direction | 1 |
| 8 | reincarnation site wave ([people](people.md), [state](state.md)). A second one of the same tribe removes itself | 21, longer while trees still stand on the site |
| 12, 13, 16, 73, 82, 87, 88 | Ghost Army, Invisibility, Hypnotise, Convert, Shield, Bloodlust, Teleport | see below |
| 14 | knock one stage off a building | 1 |
| 15, 20, 21, 22, 23, 24, 26, 31 | Volcano, Tornado, Swarm, Firestorm, Erode, Land Bridge, Earthquake, Flatten | see below |
| 17, 30, 32, 42 | Lightning strike, bolt, flash, bolt segment | 1, 3, 8, 1 |
| 18 | Swamp | 32000 |
| 19, 69, 70, 72 | Angel: controller, hole in the ground, orbiting lights, falling beam | beam at most 10 turns |
| 27, 41, 43, 57 | insect; tornado part; dust or splash; leaves carried by a tornado | |
| 28 | Firestorm impact | 1 visit, on landing |
| 34, 35, 36, 40 | lava spread; removed at once; raise or lower one cell; hot ground that cools and burns | |
| 38, 39, 62, 63 | explosion sprites with light | 9, 12, 14, 16 |
| 44, 45, 46-50 | land-shaping tools: raise, lower, hill, valley, trees, rise, dip | |
| 52 | land-shaping tool (`clear_effect_cell`, 00514110): removes everything in the cell except effects, shots and spells. If a Shaman is removed, the Shamans of all later tribes move down one tribe and the tribe count of the level header falls by 1 | 1 |
| 53, 54 | place a Shaman; place 5 wild people | 1 |
| 58, 59, 60, 61, 64, 65 | conversion flash, moves with the new Brave (the reincarnation wave adds a second one that stays); Hypnotise-style flash; orbit spark; sparkle; lava smoke; water splash | 8, 16, 16, 6, 8, 16 |
| 74, 75, 76 | hut smoke, its puff, building smoke | 76: 96 + random 0-63 |
| 2, 11, 29, 67, 71, 79, 84 | small pictures: blast, sphere of sparks, glow, light, light, halo of a Firestorm fireball, random sprite | 11: 32, 29: 64, 67: 14, 71: 4 |
| 51 | dust of a sinking reincarnation stone | |
| 25, 33, 37, 80 | nothing (80 removes itself) | |
| 77 | sink a tribe's reincarnation stones, one every 8 turns | |
| 81, 83 | reveal the area; cut a channel from a boat house to the sea | |
| 86 | Armageddon | |
| 89, 90 | store an island and flatten it to sea (Mission 10 does this while loading); make it rise | 90: about 280 turns |
| 91 | Angel statue that comes to life (Mission 5) | |
| 92 | fill all spells of the tribe (computer: mana to the maximum) | 1 |
| 93 | nothing | |

### Damage effects

- **Blast wave** (`step_blast_wave`, 0050b740). Damage, push and the original's bugs are in the [combat](combat.md) document. A bare wave (effect 1) in the middle of a building does 160 to a Tower and 520 to a 3 × 3 building. The Blast spell does only 80 and 440 (measured): it makes its own sparks in the same cell, they count as friends there and are looked at first, so the extra damage of the bug is missing.
- **Lightning** (effect 17). It kills **7** people in the target cell (measured). The constant `LIGHTNING_NUM_KILLS` is 6, but the loop tests `count <= 6`. It takes the newest arrivals first and **does not spare friends**, except the caster's own Shaman. Angels and Shields are safe. It then burns the building or trees (or the bare ground for 24 turns) and adds a blast wave that also sets fire. The shot aims 1024 above the target and 1536 toward the Shaman. The real target is kept in +0x57 (see Following).
- **Swarm** (effect 21, `step_swarm` 00510120). 200 turns, 60 insects. Every 8 turns everyone of another tribe (allies and wild people too) in its cell and 7 neighbours takes 100 damage, panics (state 0x1a) and leaves vehicles. Spies lose their disguise, ghosts die. Shaman, Angel, people inside buildings and people listening to a sermon are spared. Shield stops the damage, not the panic. Over 3072 units from its start it turns back. In the last 15 turns insects disappear by the low 4 bits of their id. Buildings: see below.
- **Firestorm** (effect 22). 220 turns, one fireball every 4 turns = 54, anywhere in a square of 3 cells to each side, from height 1200. Each hit makes a blast wave that causes panic, a fire for 22 turns and sets a building on fire.
- **Tornado** (effect 20). 200 turns, then 24 turns of fading, speed 120. For 100 turns it wanders around its landing place, then away from where the Shaman stood. It only touches the cell under the *lowest part of its column*. Everyone, also the caster's own people and Shaman (but not Angels or shielded people), is carried until step 19, starting at a random 0-7, then thrown (speed 192, up 230). It can catch the same person again. The fall costs 700 life, when landing on dry ground faster than -199. Each turn a building loses one stage with a chance of 1 in 4. It takes 100 wood from a tree with a chance of 1 in 2 and wrecks vehicles with a blast wave.
- **Swamp** (effect 18). Lies on 3 × 3 cells. Every 4 turns it drowns **anyone** on foot there, its own tribe included, Shields too. After 10 victims it disappears. It also disappears if more than half its cells are water or steep. A tribe has at most 30; a new one removes the oldest.
- **Volcano** (effect 15, 160 turns). Nothing for 80 turns. Then a cone grows over 60 turns within 2560 units: first a ring around a crater, from turn 110 also the middle, which ends 912 high (measured). At turn 110 all people in 6 × 6 cells (except the own Shaman) go into volcano panic, losing 1/32 of full life per turn, and all buildings collapse. Lava starts to spread at turn 110, rocks fly from turn 115 to 139. After 140 only sound and shaking are left. Own people burn too.
- **Earthquake** (effect 26, 120 turns). Direction is random, one of 4. Every 32 turns each building in 16 × 16 cells, own ones too, loses a stage with a chance of 20/128. Its people are put out first. On turn 60 one half of the area drops by up to 600 (sloping to 0 at 4096 units) and a crack with lava and hot ground opens.
- **Angel of Death**. After the beam (10 turns at sea level, fewer on high ground), person model 8 is created with 10000 life. Her life and fighting are in the [people](people.md) document. Firewarriors hurt her little (25/256), but 7 hits in a short time make her strike at once.

A Swarm and buildings:

- When 192, 128 and 64 of its turns are left, and only while it wanders, it looks for a building in 167 cells around its *starting* cell, nearest first, without that cell itself. The only test is "other tribe": allied, empty and unfinished ones count. It skips the last 10 it visited. When all 10 places are used, a random one is replaced.
- Steps (+0x8d): 1, 2 fly to the point outside the door, 3 stop and send the insects in, 4 wait for all of them, 5 throw everyone out, 6 wait 4 turns, 7, 8 insects come out, 9 go on. The 200 turns keep running. Measured on a hut: found on turn 8, at the door on 44, people out on 77, wandering again on 116. So the second building is usually not finished.
- Everybody thrown out panics and takes 100, here the Shaman too.
- **Quirk:** if the building disappears while the cloud stands still, the cloud never moves again.

### Effects on groups

`affect_nearest_targets` (00515e30) looks at 3 × 3 cells, applies a filter, picks the nearest N and calls an action. Of equal distances the one *seen last* wins, because candidates are put in front of a list. The action runs in that reversed order, not by distance.

| Spell | N | Who | Lasts | Mark, timer |
| --- | ---: | --- | --- | --- |
| Invisibility | 6 | own, not the Shaman | 180 × 8 turns = 2 min | flags4 0x1000, +0xa3 |
| Shield | 6 | own followers (models 2-6), no ghosts, not hypnotised | same | flags3 0x8000, +0xa5 |
| Bloodlust | 6 | as Shield | same | flags3 0x80000, +0xb1 |
| Hypnotise | 6 | enemies (models 2-6), not invisible; Shields do not help | 55 × 8 turns = 37 s | flags4 0x4000, +0xac, old tribe +0xad |

- Invisibility also ends when the person starts a fight, attacks a building, shoots as a Firewarrior, sabotages as a Spy, or as a Preacher gets a first listener (004da170, sound 0x35).
- People who already have the state are filtered out. Casting again never renews it.
- People in a tower can be reached, because they stay in the cell list. People inside huts are not in it.
- Bloodlust: melee damage × 3 (shots gain nothing), damage taken >> 3 (an eighth), double walking speed, Firewarrior reload >> 3. All three constants are 3, but only the first is a factor.
- Shield blocks spell and shot damage but not melee (`damage_person` with last argument 1).
- Hypnotise acts on its 5th turn. It **creates a new person** and deletes the old one, copying life and cargo. At the end it does this again. If the old tribe is defeated by then, the person stays. When a hypnotised person is hypnotised again, the *first* tribe stays the old tribe. So a tribe gets its own people back this way.
- Convert: every 8 turns it converts the nearest wild person in 5 × 5 cells (computer: 7 × 7). Each success restarts an 18-turn timer, so it goes on while there are wild people near. Stops at 200 people.
- Ghost Army: 6 Braves, 3 of a special class or 1 Shaman, chosen by the "best" own person within 3 × 3 cells; computer always Braves. 60 ghosts at most, the farthest are removed.
- Teleport moves the Shaman 8 to 12 turns after landing: the higher the ground, the sooner.

### Ground effects

| Spell | What it does |
| --- | --- |
| Land Bridge | 63 turns, the first only sets it up, with the ground heights of that turn. Each of the other 62 moves the corners by (goal - height) / (64 - turn), strip 4 corners wide from Shaman to target. Sloped between both end heights, never below 90. Goal is limited to ±256 from the present height each turn. |
| Flatten | 15 turns. Radius grows from 380 by 341 per turn, but only the 45 corners of a search with radius 3 cells are ever touched (measured). The search visits some corners twice (see the Blast wave in [combat](combat.md)); they move twice per turn. Each corner moves by (goal - height) / turns left, goal = height at the centre when cast. |
| Erode | 63 passes of `erode_terrain` (004983a0) on 8 × 8 cells, centre moved randomly by -2 to +1.5 cells each time. Water-flow model, uses many random numbers. |
| Lava spread | random growth from the cell colour `cliff` ≥ 0xc5 |

Every change calls `queue_terrain_update` and then `notify_terrain_objects`. Buildings, trees and people react there, not in the spell.

- Camera shake: Volcano, Earthquake, Armageddon and rising islands write the strongest wish to 0089ce82. The next picture uses and clears it. It adds to the camera in the tribe record, using a copy of the simulation's random number that is not stored back: x and y each by random % strength - strength / 2, the heading by random % (strength >> 4) - (strength >> 5). `remove_camera_shake` (0047f6d0) takes the same amounts back after drawing. The turns of that frame run in between, so rules that read the camera see the shaken one. **Original bug:** a wish of strength 0, as on the first turn of a rising island, adds nothing but still takes the last amounts back, so the camera jumps.

## Armageddon (effect 86)

- Starts only with 2 or more living tribes. Otherwise the stock is spent for nothing. The centre goes to a cell centre, game flag 2 is on during the battle, input and camera are locked.
- Vehicles, triggers, stone heads, effects, wild people and Angels are removed. Trees stay, and those in the arena are set on fire. People inside buildings come out, and each building then turns into extra people (number and class from the building table, +0x40 and +0x41). Each tribe is **rebuilt** from its counts per class. If the largest tribe has more than 120 people, all are scaled down to that (at least 1 per class).
- Phase 0 (128 turns): for the last 64 turns the ground moves to a fixed 24 × 24 height table (read backwards from 0059dea6), within 5632 units.
- Phase 1: Shamans appear at 3392 units from the centre. After 24 turns the others follow, one person of each tribe every 4th turn. Then 100 turns of waiting. Sides by tribe order: angles 0, 1024, 512, 1536. `arena_fighter_place` places numbered fighters: Warriors, Braves, Preachers, Spies, Firewarriors.
- Phase 2: after 38 turns all get an attack order. Every 32 to 63 turns a Shaman of another tribe casts at the Shaman of the *smallest* tribe: Blast while that Shaman still has 2 or more people, Lightning when she is alone. As long as a tribe has 2 or more people, its Shaman is invulnerable (flags3 0x28000). When that ends her life is set to 1.
- Anyone farther than 4608 units from the centre dies.
- Command 0x70 starts it as a cheat; its second argument first replaces all tribes by random armies.
- The usual victory check ends it. `end_armageddon` (00477780) restores the view.

## Worship sites

A **trigger** (class 6 model 6, `step_trigger` 004fb270) stands in the cell of its stone head or Vault. Its kinds, the level file fields and the formula for the work are in the [missions](missions.md) document. What else counts:

- People count when their current order is praying (27) and they stand still. With "work" 0 everybody in the square counts, whatever he does. Wild people and ghosts never count.
- **The counted square lies on one side of the head, not around it.** It has 2r + 1 cells per side (r = radius, +0x69) and its centre is r cells from the head: toward -y for angle 0, -x for 512, +y for 1024, +x for 1536. With "work" 0 or without a head it is centred on the trigger.
- The tribe with most people leads, on a tie the one with the lower number. It gets the "automatic" rewards, and also the other linked objects if "give to worshippers" (+0x71) is set. Otherwise those keep the tribe of the level file.
- Firing copies the up to 10 linked objects (+0x72) in slot order and visits each at once. Any object can be linked: reward, effect, person, another trigger. An effect starts at the *linked object's* position with the second point of the level file. A bridge does not start at the head or at the Shaman.
- Uses (+0x6b) below 0: fires once and stays off without being deleted.
- `force_trigger` (004fbf40, used by the Vault and by scripts) sets flag 2. The trigger then fires without any worshippers.
- Only the Shaman can pray for lasting knowledge (trigger flag 0x10, set at level start when a linked reward has mode 1).

### Rewards

A **reward** (class 6 model 2) holds class (+0x7c: 2 building, 6 mana, 11 spell), model (+0x74), mode (+0x80) and "automatic" (+0x7d). `deliver_reward` (004facf0) hands it over.

- Mode 3 is one shot (stock up to the limit, gift count + 1). Other modes allow the spell for good and give one shot.
- A mana reward ends the 1000 turns of waiting for the tribe's slow store, but is still paid in parts: 1500 per turn, below 36,000 in 24 parts, above 360,000 in 240 parts.
- A Vault shows the picture of its reward all the time. A Stone Head shows nothing before it is used.
- Automatic rewards, all in the campaign, need nobody. When the trigger fires, picture and glow appear 800 above the site (in a Vault at its picture socket) with sound 0x70. After 6 turns the glow is removed and the picture hidden. The award comes **82 turns after the trigger fired**.
- A reward that is not automatic waits on the ground. Walking over it does nothing: every 4 turns it looks for somebody in its cell whose current order is 29. Any tribe can take it, but no wild people or ghosts. The picture goes on the next turn, the award comes after the same 82 turns.
- **Drawing shortens the wait.** In single player the picture of the local player's reward flies to the control panel, and that code sets the countdown (+0x7a) to 1. So the turn of the award depends on the frame rate. Without drawing it is always 82.

| Reward | Frames of flight until the award | Turn after firing, at the 20 frames per second of a flight |
| --- | --- | --- |
| Spell | 28 to 31, depends on the screen size | 23 to 25 |
| Mana | 55, or 52 from outside the view | about 39 |
| Building | never. **Original bug:** 004839f0 looks up the wrong reward | 82 |

- There is one flight per kind. A second spell reward during a flight replaces the first, which then waits its full time.
- The glow under a reward is a separate object (class 6 model 8, 80 units lower) and takes an object number.
- The question marks in the spell panel come from a list made once at level start (0042cbc0). They stay after the head is used up.

## Land-shaping mode (network option)

The mode itself is in the [state](state.md) document. The tools (spells 23 to 30) come with command 0x84 (004c2100): no spell object, no shot, no Shaman. The effects appear at the clicked place at once, one stock and the 12-turn cooldown are taken. No trigger works in this mode. `begin_land_shaping` (0041c140) starts it, `end_land_shaping` (0041c520) ends it.
