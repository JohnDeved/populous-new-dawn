# Tactics: tricks that win missions

What a good player does with the rules. Found with scripts that play the converted rules, and written down so that the next script, or a person, need not find it again. How each mission is won stands in [missions](missions.md).

**How sure:** [O] a recorded game with it played the same in the original program. [R] seen in our copy of the rules only. [M] seen in one mission only, so numbers can differ elsewhere.

## Recorded wins

Run `node judge/wins.ts --show` to play and save all the routes, or give it a mission number. `node judge/replay.ts --wins` checks the saved games against the page clock and every checksum. Both need the built rules and the mission packs.

Count 83 ms per turn up to the first win flag. The recordings keep going for the cheering. These runs start each mission on its own in the converted rules. Campaign unlocks are untested. [R]

| Mission | Watch | Starting seed | Win turn | Game seconds | Wins on two sets of six starts |
| ---: | --- | ---: | ---: | ---: | ---: |
| 1 | `?watch=speedrun-1` | 1585815265 | 432 | 35.856 | 5 and 4 |
| 2 | `?watch=speedrun-2` | 2630500336 | 1696 | 140.768 | 6 and 6 |
| 3 | `?watch=speedrun-3` | 2702325425 | 480 | 39.840 | 4 and 5 |
| 4 | `?watch=speedrun-4` | 3284084999 | 944 | 78.352 | 6 and 4 |
| 5 | `?watch=speedrun-5` | 3255116671 | 1435 | 119.105 | 6 and 2 |
| 6 | `?watch=speedrun-6` | 2489962030 | 2768 | 229.744 | 0 and 0 |
| 7 | `?watch=speedrun-7` | 101393254 | 1600 | 132.800 | 6 and 6 |
| 8 | `?watch=speedrun-8` | 660087295 | 1968 | 163.344 | 6 and 6 |
| 9 | `?watch=speedrun-9` | 3116829810 | 2304 | 191.232 | 4 and 6 |
| 10 | `?watch=speedrun-10` | 1533632940 | 1776 | 147.408 | 2 and 4 |
| 11 | `?watch=speedrun-11` | 1054728914 | 3600 | 298.800 | Pending |
| 13 | `?watch=speedrun-13` | 1996194725 | 3312 | 274.896 | Pending |

`node judge/wins.ts --starts` tries the first six positive multiples of `0x1234567`, then of `0x13579b`. It replays every win and leaves the saved files alone. Retry particular starts with `node judge/wins.ts 10 --seed 17,7605666 --show`. This prints the orders and the mana left over without replacing the Watch recording. A miss means the script stopped without a win. A missed crossing, a failed prayer or a long chase can end an attempt.

The recordings from Mission 8 onwards keep the page's terrain effects. A splash can take an object number that a later click needs. Run `node --test --test-concurrency=1 judge/replay.test.ts` with the packs and built rules to check the timing, panel, keys and clicks. These three routes have been tried in Watch and the converted rules only. [R]

### 8. Continental Divide

- **Cut wood while the Shaman recruits.** Aim Convert at (95.5,93.5). Place a Temple near (104.5,94.5). Shift-click the Brave portrait as the recruits arrive. Ctrl-click the tree at (104.5,97.5), then click the plan by turn 49. Pause Blast. Aim Convert near (122,80) on the way across the inlet and (120,102) on the way back. Six Braves become sixteen by the time the Temple opens on 553. [R, M]
- **Let the Dakini train the Warriors.** Queue the Temple and then (120,11) across the map edge. Send the first Preacher ahead on 733. When the third emerges on 1045, send all the Braves and Preachers to the pass. Two Warriors near (108,4) change sides on 1224 and 1225. Shift-click the Warrior portrait again when the third joins on 1348. In an earlier rush eleven Braves reached the village by 540 and all died by 676. [R, M]
- **Leave room for the fourth Blast.** Pause it on 750 while Swarm charges. Resume on 1124. Swarm the hut by (118.5,17.5) on 1286 and Blast the builders as they bunch up on 1355. The next shot charges one turn later. Resuming four turns earlier filled Blast for three turns and that run took 2160 turns. Cross the map edge again for the hut at (1.5,18.5). One Preacher took such a long detour that he was still near (64,38) at the win. [R, M]

### 9. Fire in the Mist

- **Keep the recruits moving.** Pause Blast and march the six Braves to (63,18). Convert at (84.8,49.5), (76.4,22.5) and (49.5,112.5) brings the party to fourteen. Recruits left alone can turn for home. Pick four near the first Stone Head, adding each after the first with Ctrl-click. Press Shift+1 and worship at (62.5,15.5). Leave them there for both Tornadoes. Meanwhile send four more as group 2 to (52.5,115.5) for Earthquake. Press 1 to recall the first group. The second Tornado arrives on 919 and Earthquake on 1263. [R, M]
- **Let the Chumara open the crossing.** Gather at (55,85) and watch their worshipper at (60.5,68.5). Cross at once. Post group 2 near (56.5,80.5) while the others go west to (33,46). Without that guard a builder slipped past to (55,92) and put a tower on the crossing. [R, M]
- **Scout with ground orders.** Click the slope to march into the mist. Wait for a person to appear before aiming at them. From the ridge, cast Earthquake at (36,36) on 1993 and Tornado at (37,36) and (34,42) on 2093 and 2145. Send the Braves in from the trees. Pause Blast with three shots saved and resume after the first goes off. Save Lightning for the Shaman or defenders away from your party. Lightning on 2252 and Blasts on 2265 and 2283 finished the fight. [R, M]

### 10. From the Depths

- **Split the Preachers on the way to the boat.** Send all four to the waiting boat. With the Braves selected, Ctrl-click the tree near (15.5,6.5), then click the Boat House. Send the Shaman aboard. Pick the two leading Preachers, save them with Shift+2 and turn them back to join the Warriors at (21,0). Use the Shaman's portrait to select the first crew and click the Totem at (18.5,29.5). This leaves the boat inspection panel closed. Opening it can change a flag when the page checks whether the boat can unload. [R, M]
- **Bring the driver back.** The new boat comes with a Brave. Let it glide out, steer back to (21,124.5) and board group 2 before the Warriors. All five seats fill by 410. Use group 2 to steer past (14,14) and then (4,8). One order straight to the shore can send them the long way around the world. Order the Warriors inland to (1,114) on 540, then the driver and the Preachers on 572 and 584. [R, M]
- **Let the converts pray.** Four Warriors alone died on this landing. The two Preachers can turn the Firewarriors. The second Totem at (1.5,113.5) starts rising on 742. It needs two worshippers. Watch the follower row for new Firewarriors and Shift-click the Totem with them while the Preachers finish their sermons. If the second Totem never rises, check the first. On seed 7605666 the Shaman was still aboard. Selecting her portrait and clicking the first Totem again got her ashore. [R, M]
- **Check the shelf.** Pause Convert early. With three Blasts saved, start charging Invisibility and pause Blast. Sail the Shaman back before the village sinks. The second Totem fires on 1554. Send a converted Firewarrior up to (1,108) and click the runner on the pass. This run needed no cast. A slower trial left a Brave on the eastern shelf. A Blast just east of him at (10,99.5) dislodged him. [R, M]

### 11. Treacherous Souls

- **Build both at once.** Convert near (11,30). Select all Braves as the first two converts join, then queue the tree at (15.5,30.5) and the Temple plan. Box the next five converts and send them to cut wood for the Boat House. Queue the Temple builders for training and then a walk to (11,38.5). [R,M]
- **Ferry two pairs.** The Shaman takes two Preachers to the Chumara. Bring the next boat back toward (5,40). Save the next pair in group 2 so the first pair stays at sea. After boarding, click the Shaman portrait and clear the selection. Leaving the pointer on the moving boat opens a panel which can change its landing flag in Watch. [R,M]
- **Avoid the shallows.** Send group 2 via (19,101), (33,107) and (61,105). Order them to (62,103) to disembark. Add converts to the attack one at a time to keep the Preachers with their listeners. Go back for the Chumara Shaman on turn 3300, then return to the Matak on 3440. Shift-click the last listener with group 2, then with the Braves. That finishes the fight before the Matak Shaman returns. [R,M]

### 13. Aerial Bombardment

- **Split the woodcutters.** Queue the tree at (118.5,30.5) and the Temple for all the Braves. Ctrl-click their portrait to send five to the tree at (118.5,26.5) and back to the same plan. Send the Shaman ahead to Convert. Queue the pass at (126.5,81) before the village to avoid the cliff. [R,M]
- **Use the shoal.** Start charging Land Bridge with one Convert in reserve. Leave Blast paused until both crossings. Take the two Matak huts and walk the Shaman to (87.5,93.5). Cast Land Bridge to (80.5,96.5). After the Matak fall, pause the newly unlocked Earthquake so the second bridge charges sooner. Rally the converts on the shoal before they walk home. Bridge to (73.5,92.5) and send the Preachers first. [R,M]
- **Leave the listeners alone.** Blast the Shaman and the Firewarriors threatening the Preachers. Use Swarm on huts to bring the last defenders outside. [R,M]

## Time

- **The opening can be broken off.** Shift+Esc takes the input back from the script. In Mission 1 people can be selected from turn 19 in place of turn 76, the Shaman from turn 52. After the first message box the script starts a tour: the same keys end that too. [O]
- **One order per turn.** Selecting, sending and deselecting are orders too. Deselect in the same turn and the order before it is lost. Wait for the next turn. [O]
- **Do not skip the flight of a reward with Space.** Left alone, a spell reached the panel 18 turns after it began to fly. With Space it came after the full 82 turns. [R, M]
- **Look at the reward when the head fires.** Only a flight ends the wait of 82 turns early. [O]

## Hands

- **The row of people on the control panel is the fastest way to select.** Shift and a click on the picture of a kind selects all of them, wherever they are, Ctrl selects five, a plain click one. It also takes those who sit in huts. The portrait of the Shaman selects her. [O]
- **Groups.** Shift with 1 to 6 keeps those who are selected as a group, the number alone calls them back. Give the numbers while nothing else happens. [O]
- **Chains of orders.** Hold Ctrl for every order but the last. "Kill the guard, then go north" needs nobody to watch. With Ctrl on the last one instead, the first order is forgotten. [O]
- **Let the pointer rest on the goal before the click.** The game decides in one picture what a click in the next one means. Who jumps and clicks at once does nothing. [R]

## Growing

- **Take wood on the way.** In Mission 2 select all Braves, Ctrl-click the tree near (89,48), then click the plan at (87,51). When the last logs are on the way, send two empty-handed builders to the Tornado head. The camp finished on turn 592. Drag a box round the remaining builders, Ctrl-click the camp and click the inlet. Five Braves got both orders without interrupting the prayer. [R, M]
- **Send the Warriors straight from training.** In Mission 6 queue the tree at (35.5,22.5) before the Warrior Hut plan. While the Shaman prays for Convert, select all ten builders again as soon as the hut opens. Ctrl-click the hut, (30,48), (38,70) and (60,85), then click (69,107). The first two Warriors were out on turns 645 and 809. Sending the ten untrained Braves ahead cost all ten by turn 1400. [R, M]
- **Count what a camp can send in time.** In Mission 3 even with all twelve Braves on the plan the first Warrior came on turn 929. The same twelve could reach the pass and stop Convert. With three on the Shaman and nine on the builders, all thirteen Blue people survived. [R, M]
- **Huts before soldiers.** Everybody counts for the housing limit, also Warriors. In Mission 2 a tribe that first built four huts had 29 people after eight minutes. One that trained from the first camp on had 19. [R, M]
- **Who sits in a hut can work and fight too.** Most Braves are in their huts and look as if there were none left. [O]
- **Building goes on without orders.** Idle Braves near a plan start by themselves. One plan at a time is finished sooner than two. [O, the last sentence only R]
- **Do not wait for a larger army when the enemy is full.** The Matak of Mission 2 reach 27 people after 80 seconds and stay there. Eight Warriors who left after 3.6 minutes won at 6.2, fourteen who left after 8.2 won at 10.2. [R, M]

## Praying

- **Send only as many as the head wants.** The panel of the head shows the number. In Mission 1 it is one: six more who pray gain nothing. One Brave prays, all others walk to where they are needed next. [O]
- **Leave him there if the head can be used again.** The next Land Bridge is ready while the first one is crossed. [O]
- **Order a crossing before there is a bridge.** In Mission 6 pick the front Brave at (61.5,66.34). Ctrl-click (61,84) and (85,92), then click the Firestorm head at (112.5,74.5). The other Brave will pray for the bridge while the first walks. Keep the runner out of group orders until the gift arrives. Firestorm was ready on turn 2127. Sending him after the bridge was up delayed it to 2843. [R, M]

## Land Bridge

- **Walk before it is finished.** It grows for 63 turns, and people cross after about 47. An order given too early is dropped, so give it again until they walk. [O]
- **Cast on the way.** The Shaman stops for the cast by herself as soon as she is in range, about 8 cells at sea level. She need not reach the shore first. [O]
- **Rally on the march.** An active Brave earns 15 base mana per payout, an idle one 4 (`person_mana`, 0041af80). In Mission 7 pause Blast at the start. With two shots of Convert ready, switch charging to Land Bridge on turn 172. Cast Convert at (79.5,80.5) and (63.5,79.5) to bring the six starting Braves up to twenty. Shift-click their row, Ctrl-click (74,94) and click (41.5,66.5). Land Bridge was ready on turn 1096. Turning back at (64,84) left the rear group closer but delayed the spell to 1268. [R, M]

## Boat

- **Send the Boat for the Shaman.** In Mission 5 the Tower puts the wild people near (107.8,27.7) in Convert range. Shift-click the Braves row as soon as the first one joins and send him to the Boat head. When the Boat appears, select all three Braves, Ctrl-click the Boat, then click (109,15). Wait until it has almost crossed before sending the Shaman aboard. Sending her too early left her trying to walk to the far bank. [R, M]
- **Give the Boat a waypoint.** Ctrl-click the Boat and the water at (99,30), then click the statue at (83,65). A direct order took the long way around the world and landed on the wrong side of the island. Cast Swarm at the beach patrol on the approach. If a guard is still beside the Boat, give Swarm five more pulses, 40 turns. On seed 17 one extra pulse left her in the water. Five won on 1669. [R, M]
- **Insist on the landing.** When Swarm follows a patrol and the beach is clear, select the Shaman and Shift-click the statue as soon as the Boat stops. [Shift tells her to keep the order](orders.md). Enemies can still attack her. She stepped out on turn 785. The game ended on 1435. Waiting a turn and clicking normally won on 1438. [R, M]
- **Cover the climb.** The first Swarm went off on turn 761 from the Boat. Cast again at (83.5,72.05) on 832 and (83.3,66.3) on 912. Repeat the statue order. The first Angel appeared on 998. One caught the Dakini Shaman on 1397 and struck on 1417. She died on 1435 and Blue won with 29 Dakini left. Saving all three Swarms for dry land took 1556 turns. [R, M]

Both versions won on turn 1435. The first difference in the original was on turn 1062, as the Dakini [gave the order to chase the Shaman again](computer.md#by-land). In `order_attack_object` (0043b670) only the first half of the target is filled in. `fill_order` copies both halves. The second was 137 in the original and zero here. `step_attack_order` compares both when counting [marching groups](combat.md). The original counted three groups and our copy two.

## Charging

- **Check where the mana went.** `node judge/replay.ts --wins` reports both the turns with Blast full and the mana left over when the game divides it among training and spells. This includes rounding. During the first 100 turns of Mission 5, Blast stayed full. With Lightning and Swarm charging, 26 mana went unused. Pausing both at the first opportunity raised that to 1,145. [R, M]
- **Keep the next shot ready.** In Mission 3 right-click Swarm to pause it on turn 19 and resume on 382. Blast the tower on 424, two builders up the hill on 438 and 451, then the ground just south of the last one on 465. The same march won on 624 without spells, 512 with three shots at the tower, 496 by following the builders and 480 with the fourth shot. [R, M]
- **Watch the cap.** `--wins` counts turns with Blast full. Training and other spells can still take mana. In Mission 2 Blast was full for 414 turns. Spending a shot on a Brave on turn 741 cut that to 302 turns. It also delayed the second Warrior from 833 to 905 and the first Tornado from 966 to 1028. That run took 2256 turns. Waiting until the second Warrior was ready cut the time to 1712. Changing the approach to the pass saved another 16 turns. [R, M]
- **Share mana on the march.** In Mission 4 pause Swarm on turn 59. Resume on 467 and pause again on 574. The fourth Blast finishes charging one turn after the first shot. Keeping Swarm paused filled Blast for 51 turns. Sharing mana cut that to zero without delaying any shot. [R, M]
- **Count the mana that goes unused.** In Mission 5 the Shaman starts with four Blasts and three Swarms. Pause Lightning on turn 34. Blast stays full until the win, but Swarm keeps charging. Of 56,557 mana only 8 went unused. Firing the third Swarm on turn 911, 912, 913 or 914 gave wins on 1450, 1435, 1449 and 1446. [R, M]
- **Leave a turn for training.** When no spell can charge, `distribute_mana` offers the training buildings a second share. In Mission 6 pause Convert after the second Blast at the island, then resume Lightning. Training took 218 of the 266 available on turn 1072. The remaining 48 went unused. Reversing those two clicks left both enemies alive on 3600. After the Lightning on 1833 do the opposite. Resume Blast before pausing Lightning. This cut the win from 2976 to 2784. [R, M]
- **Save a Convert for the far bank.** In Mission 7 switch charging from Land Bridge to Blast. Cast the bridge to (40.5,58.5) on turn 1103 and resume Convert. Aim at (46.5,49.5) on 1323 to recruit three more Braves, then pause Convert. Before splitting the pursuit, charging Blast alone left it full for 130 turns and won on 1696. Charging Convert and keeping the shots took 1808 turns. Using one on the far bank won on 1632 with no full Blast turns and all 24 Blue people alive. [R, M]

## Blast

- **Click the stationary Brave himself.** In Mission 6 Blast the guard off the island with shots at (58.10,59.65) and (58.10,59.44). Send the runner for Firestorm. When the remaining Brave settles at (61.5,66.5), click Blast on him. A direct hit makes `calc_angle(0,0)` return 0. `step_blast_wave` adds half a rotation, so `ground_velocity` pushes him towards lower y regardless of where the Shaman stands. The shot on turn 1210 sent him five cells to (61.5,61.5). He took the order to pray on 1249. Aiming at (61.58,66.84) left him in the water. [R, M]
- **Split the pursuit.** In Mission 7 Blast the builders by the pond on turns 1437 and 1473. Hit their Shaman near (57,39) on 1513 and move to (60,40) to intercept her. The fourth Blast went off on 1563. Send the Braves after the defender nearest (61,39) to keep them by the tower. The last enemy fell on 1598, in time to win on 1600. [O, M]
- **Catch a woodcutter on the way out.** In Mission 4 send the Braves south of the lake and the Shaman north. Blast the Matak crossing her path on turn 583. Then order a Blast at the tower on 612. She walks into range and fires on 638. Letting the woodcutter past cost 336 turns in a repeat of the same route. [R, M]
- **Throw a Brave across a channel.** Blast [pushes friends on its last wave](combat.md#blast-wave) without hurting them. Water can still kill them. In Mission 1 send one Brave alone to (4.5,115.5). Aim just behind his heels at (4.5,115.35). He lands four cells ahead, clear of the Vault guard. In the 448-turn run he began praying for Lightning on turn 200, seven turns before the first Land Bridge was ready. [R, M]
- **Give the first worshipper a push too.** Order one Brave to the Land Bridge head, then aim behind where he will be when Blast reaches him. The shot on turn 30 brought both bridge casts forward 13 turns, to 198 and 310. The other Brave now starts praying for Lightning on 226. [R, M]
- **Draw them out.** On the second bridge of Mission 1, Blast between the runner and the patrol. The same wave knocks the Warrior into the water and sends the runner to the hut. His attack draws out two Braves and a Warrior. Aim at the ground by the door as they come out. The Blast on turn 391 caught all three. Lightning on 404 took their Shaman. [R, M]
- **The runner can come out through the side of a hut.** He can fight on its ground without taking a place inside. In the 448-turn run a resident met him on turn 404. The fight was pushing him towards the door when Blast lifted him on 416. He turned in the air, so the next push sent him left. He crossed the side on 424. The original program matched all 1,448 ticks of that recording and all 1,341 of the 432-turn run. Check the latter with `python judge/replay.py GAME_FOLDER judge/recordings/speedrun-1.gz --every 1`. [O, M]
- **Leave the runner a landing place.** Aiming at (2.16,11.86) by the door saved him. One pixel higher in this view, he went into the water. Both runs won on turn 432, but in the second he drowned while the others cheered. Compare the survivors with `node judge/speedrun.ts --try 10`. [R, M]
- **It is a weapon of the shore.** A Blast takes only 100 to 200 life, but it throws people about two cells, and deep water kills anybody. Stand so that the victim is between the Shaman and the sea, or throw him along the shore. One Blast drowned a Warrior with 1,438 life. [O]
- **Do not hit somebody again who already swims.** The second Blast can throw him back onto land. This cost three Blasts in one run. [R]
- **Wake the hut.** People inside a hut are safe from Blasts, and three Blasts on it did not bring it down. A Blast on *their Shaman*, who stands outside, calls all of them out. About 10 to 40 turns later they run out in one clump. The next Blast hits all of them together, and by the sea it drowns them. In Mission 1 two or three Blasts did away with three Braves, a Warrior and the Shaman that way. [O, M]
- **Do not waste one on a single Brave** while a group is still inside.

## Lightning

- **Check Blast while waiting for the next Lightning.** If the first attack in Mission 1 leaves anyone on the shore, use the next charge on someone still in sight. On seed 17 a Blast on turn 468 kept the Shaman alive to fire Lightning on 509. This won nine of the twelve other starts, up from four. [R, M]
- **It empties a hut as well.** On a hut with three Braves and a Warrior in it, it drove them out. They then stood together for a Blast. [R, M]

## War

- **Attack both villages at once.** In Mission 6 send the Warriors across the bridge via (85,92) and (95,83). Aim Firestorm at the standing hut near (79.5,99.5). Send the Braves south while the Shaman walks into range. She cast it on 2187. Aiming at the unfinished Warrior Hut left seven Chumara alive in an earlier run. After the Blasts on 2414 and 2587 look east at once. The last order to the Warriors went out on 2626 and the last Matak died on 2761. Waiting until 2674 for that order cost 16 turns. [R, M]
- **Meet them at the edge of their village.** The defenders do not come together, they come out one after the other. Eight to fourteen Warriors in one group beat 27 Matak that way, six of them Warriors. Ten fell before the army stood in the village. [R, M]
- **Send all Warriors at the same goal,** the nearest enemy outside, then the nearest building. [O]
- **The Shaman is not needed for the win, but she saves time.** Without her the last enemies sit in their huts, and Warriors need minutes to pull those down. [R, M]
- **Look where your own people stand before a Blast.** It throws up to five of them too. [O]
- **A suspicion: near a village her Blasts cost Warriors.** With four random starts the same army lost 11, 0, 20 and 7 Warriors with her, and 0, 0, 3 and 4 without her. A Blast probably wakes the huts, see above, and then the defenders do come together. So wake them only when the next Blast is ready and the army stands back. [R, M]

## Tornado

- **Move on after the second hit.** In Mission 2 send the Shaman west as the second Tornado lands on turn 1424. Look back at the east tower near (64,66). One Warrior can stop the guard there. Box the three in the west and send them to (38,68) between the hut and the pass. Sending them to the hut took 16 turns longer. The Shaman cast the third Tornado at the far tower on turn 1634. All five Warriors survived. [R, M]
- **For a full hut.** It breaks the building stage by stage, and whoever it lifts loses 700 life in the fall. [O]

## The enemy

- **An enemy Shaman who only stands there is no danger yet.** In Mission 1 the Dakini Shaman never came by herself, not even to a Land Bridge near her village. [O, M]
- **Huts fill up with time.** At the start there are five Dakini, after seven minutes thirteen. A fast attack without any building is easier than a late one with an army. [R, M]
