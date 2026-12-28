# Tactics: tricks that win missions

What a good player does with the rules. Found with scripts that play the converted rules, and written down so that the next script, or a person, need not find it again. How each mission is won stands in [missions](missions.md).

**How sure:** [O] a recorded game with it played the same in the original program. [R] seen in our copy of the rules only. [M] seen in one mission only, so numbers can differ elsewhere.

## Keep the whole tribe working

- **Check every follower.** After a fight, a conversion or a finished building, look for people with no next order. Give them useful work while the Shaman moves. At each payout ten idle Braves earn 40 base mana. Ten busy Braves earn 150. A Warrior, Preacher, Spy or Firewarrior earns 5 when busy and 4 when idle. The Shaman always earns 30. Leaving her idle costs time to move and cast.
- **Measure idle time.** Run `node judge/replay.ts --wins --activity judge/recordings/speedrun-17.gz`. It counts each follower once per mana payout and shows the highest idle count in 500-turn blocks. A Preacher with no listeners can count as idle. The shortfall is base mana before distribution. Some of it is unavoidable. The report separates locks, messages and Armageddon, and stops at victory.
- **Select only the idle group.** Clear the selection and press Page Up to open Followers. Shift-click the Braves in the idle row. In a Mission 18 trial this selected six free Braves, leaving six at home and one already working. Ctrl-click for up to five. [R, M]
- **Grow early.** Convert groups of wild people and build homes before the tribe fills them. Split the new Braves into pairs. Put several hut plans near wood and give each pair a different plan. With six available builders, start three homes at once.
- **Send exactly two Braves per home.** Select one and Ctrl-click the second. With the pair selected, Ctrl-click a nearby tree, then click their hut plan. They gather wood on the way. Repeat with the next pair and another tree. Check for extra builders joining on their own. Avoid selecting everyone again while they carry logs.
- **Attack while the huts go up.** Use groups and queued orders to send the first fighters ahead before the enemy can train defenders. Give the next recruits a rally point on that route. Keep the Shaman in range for the next target.
- **Plan the next spell.** Check its cost and travel time, start charging early and switch away from full stocks. Keep enough for the planned cast. Compare the first win turn after changing the timing.

Check both parts of the mana cost. [Idle followers](state.md#mana) earn less before the tribe collects anything. The unused mana in `node judge/replay.ts --wins` measures what is left over **after** collection, including rounding. A low number there can hide a whole group standing still.

## Recorded wins

Run `node judge/wins.ts --show` to play and save all the routes, or give it a mission number. `node judge/replay.ts --wins` checks the saved games against the page clock and every checksum. Both need the built rules and the mission packs.

Count 83 ms per turn up to the first win flag. The recordings keep going for the cheering. These runs start each mission on its own in the converted rules. Missions 1–7 omit the effects of drawing the land. The later missions record them as Watch does. Campaign unlocks are untested. [R]

| Mission | Watch | Starting seed | Win turn | Game seconds | Wins on two sets of six starts |
| ---: | --- | ---: | ---: | ---: | ---: |
| 1 | `?watch=speedrun-1` | 1585815265 | 432 | 35.856 | 5 and 4 |
| 2 | `?watch=speedrun-2` | 2630500336 | 1696 | 140.768 | 6 and 6 |
| 3 | `?watch=speedrun-3` | 2702325425 | 480 | 39.840 | 4 and 5 |
| 4 | `?watch=speedrun-4` | 3284084999 | 944 | 78.352 | 6 and 4 |
| 5 | `?watch=speedrun-5` | 3255116671 | 1435 | 119.105 | 6 and 2 |
| 6 | `?watch=speedrun-6` | 2489962030 | 2736 | 227.088 | 0 and 0 |
| 7 | `?watch=speedrun-7` | 101393254 | 1600 | 132.800 | 6 and 6 |
| 14 | `?watch=speedrun-14` | 742174988 | 9264 | 768.912 | — |
| 15 | `?watch=speedrun-15` | 1888156079 | 2896 | 240.368 | — |
| 16 | `?watch=speedrun-16` | 956869899 | 16016 | 1329.328 | — |
| 17 | `?watch=speedrun-17` | 56157643 | 6208 | 515.264 | — |
| 18 | `?watch=speedrun-18` | 2368830124 | 14144 | 1173.952 | — |

`node judge/wins.ts --starts` tries the first six positive multiples of `0x1234567`, then of `0x13579b`. It replays every win and leaves the saved files alone. A miss means the script stopped without a win. A missed crossing, a failed prayer or a long chase can end an attempt.

For 16–18 we also tried the first seed of each set. Neither start won Mission 17. Both starts lost in Mission 16. In Mission 18 the Temple plan failed on turns 2015 and 2016.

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

- **Split up the worshippers as they come home.** In a Mission 16 trial two pairs started homes by the Warrior Hut. The six returning from the Bloodlust head split into three more pairs. Each pair went to a different tree first. Five homes stood on turn 2286, down from 3092. The Matak were still fighting on 4800, so the recorded run keeps the earlier attack. [R, M]
- **Queue a patrol after training.** In Mission 18 Ctrl-click the school. Hold Ctrl and Alt down before clicking each of two patrol points. On turn 5389 all five recruits had orders to train and then patrol both points. On 9450 press Page Up and Ctrl-click idle Braves to train four more. Check again on 9980 for one more and take five from the huts on 10200. Firewarriors missed 172 of 33946 payouts during player control, down from 48959 of 52698. Idle Braves missed 3442, up from 2240. [R, M]
- **Send new recruits for the second tree.** In Mission 14 Ctrl-click the tree at (44.5,10.5) before the Warrior Hut near (47,18). Cast Convert at (48.5,17.5) and (46.5,31.5). Box the new Braves by the second site and queue the tree at (44.5,28.5) before the same plan. Calling everyone back for that tree interrupted the first wood run. With four Converts there were eighteen Braves and the training orders were in by turn 582. [R, M]
- **Take wood on the way.** In Mission 2 select all Braves, Ctrl-click the tree near (89,48), then click the plan at (87,51). When the last logs are on the way, send two empty-handed builders to the Tornado head. The camp finished on turn 592. Drag a box round the remaining builders, Ctrl-click the camp and click the inlet. Five Braves got both orders without interrupting the prayer. [R, M]
- **Send the Warriors straight from training.** In Mission 6 queue the tree at (35.5,22.5) before the Warrior Hut plan. While the Shaman prays for Convert, select all ten builders again as soon as the hut opens. Ctrl-click the hut, (30,48), (38,70) and (60,85), then click (69,107). The first two Warriors were out on turns 645 and 809. Sending the ten untrained Braves ahead cost all ten by turn 1400. [R, M]
- **Count what a camp can send in time.** In Mission 3 even with all twelve Braves on the plan the first Warrior came on turn 929. The same twelve could reach the pass and stop Convert. With three on the Shaman and nine on the builders, all thirteen Blue people survived. [R, M]
- **Huts before soldiers.** Everybody counts for the housing limit, also Warriors. In Mission 2 a tribe that first built four huts had 29 people after eight minutes. One that trained from the first camp on had 19. [R, M]
- **Who sits in a hut can work and fight too.** Most Braves are in their huts and look as if there were none left. [O]
- **Building goes on without orders.** Idle Braves near a plan start by themselves. [O] To finish several homes together, assign a separate pair to each.
- **Do not wait for a larger army when the enemy is full.** The Matak of Mission 2 reach 27 people after 80 seconds and stay there. Eight Warriors who left after 3.6 minutes won at 6.2, fourteen who left after 8.2 won at 10.2. [R, M]

## Praying

- **Send invisible Preachers in two waves.** In Mission 18 invisible Braves still stopped to listen to a sermon. One wave of Preachers managed 10964 of the 12600 prayer needed. Gather them at (8,114) and hide nine with two casts by turn 6603. Shift-click the head at (32,91). Hide five more by 7612 and box just those at home so the first group keeps praying. The head gave Armageddon on 8766. [R, M]
- **Protect the prayer with Swarm.** In Mission 17 give seven different pairs a tree and a hut each. All seven homes finished by turn 1917, down from 2691. Charge Swarm before Lightning. March on 2450 with two Swarms ready. Check the hill every 36 turns and cast within nine cells of the head. Pull the Shaman back to (1,71) on turn 4806 and bring Firewarriors through (3,69) and (7,68) to (5,67). Armageddon was ready on 5903. Waiting 27 turns before casting at (4,65) won on 7072. Casting there immediately or waiting 18 turns lost. Move the arena to (0,71) and wait 18 turns. Eighteen Blue people survived and the win came on 6992. [R, M]
- **Check the cost of a patrol.** In a Mission 17 trial, select idle followers on the Followers panel and patrol (112,85) and (118,81) from turn 1000. Through turn 3199 the tribe missed 19275 base mana instead of 49164. Only six houses finished by 2265. After a march on 2370, seven Blue people remained on 3600. Sending the first eight to pray instead drew the other armies away from home. [R, M]
- **Draw the other armies to the head.** In Mission 17 send the first eight Braves to pray on 25. Convert at (113.5,92.5) and (110,71) and give two pairs a tree and a home each. The huts finished on 895 and 1613. Invisibility on 839 did not hold the hill. Prayer fell from 3490 on 900 to 80 on 2400, but the Dakini were down to five people. [R, M]
- **Cover the second prayer.** Bring Preachers and send the Braves back on 2460. Cast Swarm on the approaches. Charge Shield from 2960 and move the Shaman to (5,71) on 3960. Shield landed on 4099 and 5174. Armageddon arrived on 5575. Casting at (4,65) on 5590 won on 6784. Casting immediately at the head itself on (5,65) won on 6576 with sixteen Blue left. Idle Brave payouts fell from 5058 of 33527 to 2490 of 25054 under player control. [R, M]
- **Stagger the return.** In Mission 17 send the Braves ahead on 2135, then rally them with the Warriors on 2460. Charge Lightning alongside Swarm from 2510. Swarm on 4163 followed by Lightning on 4188 helped hold the hill. Armageddon arrived 468 turns earlier on 5107. Waiting 12 turns and aiming at (0,71) won on 6272. Waiting six and aiming at (6,69) won on 6240 with six survivors. Waiting 24 turns and aiming at (1,71) won on 6208 with 24 survivors. [R, M]
- **Send only as many as the head wants.** The panel of the head shows the number. In Mission 1 it is one: six more who pray gain nothing. One Brave prays, all others walk to where they are needed next. [O]
- **Leave him there if the head can be used again.** The next Land Bridge is ready while the first one is crossed. [O]
- **Order a crossing before there is a bridge.** In Mission 6 pick the front Brave at (61.5,66.34). Ctrl-click (61,84) and (85,92), then click the Firestorm head at (112.5,74.5). The other Brave will pray for the bridge while the first walks. Keep the runner out of group orders until the gift arrives. Firestorm was ready on turn 2127. Sending him after the bridge was up delayed it to 2843. [R, M]

## Land Bridge

- **Cast back across a ridge.** In Mission 16 pan past the crest to (33,125). Aim Land Bridge back at (29.5,126.5). A click from the near side missed the far slope and sent the Warriors the long way through the Chumara. Five reached the Matak by turn 2100 with the crossing. [R, M]
- **Split the return trip.** In Mission 16 send the Shaman west from home on turn 14100 while the Warriors attack the southern towers. Shift-click the Temple to keep them on the building. This route won on 19312, down from 22032. [R, M]
- **Give the Firewarriors their own attack queue.** In Mission 16 look at (100,107) before aiming Earthquake at (91,97). Send five Firewarriors down the southern ridge from (85,112) on turn 16650 and Warriors north to (104,90) on 16980. Cast Firestorm near the builders at (79,84). Firewarriors earned the busy rate on 4504 of 8933 payouts, up from 894 of 2999. The win came 560 turns sooner. [R, M]
- **Resume Firestorm early.** In Mission 16 switch back to Firestorm as soon as there is one Lightning ready for the worshippers. Charging from turn 14850 brought the cast forward from 18211 to 16645. This finished the battle 608 turns earlier. [R, M]
- **Bring the rear guard back together.** In Mission 16 send the Firewarriors through (78,105) to (86,86) after the last hut orders on 17650. Lightning struck on 17899. By 18000 all five were together near (85,85). They survived the finish on 18064, 64 turns earlier than the approach through (86,103). [R, M]
- **Work back from the eastern huts.** In Mission 16 the Warriors are already near (102,81) on 16400. Queue that hut, then (104,77), (100,77), (93,78) and (75,78). Send the Braves to the last hut from the west. Intercept the last charge on 17650. Lightning struck the Chumara Shaman and four Braves together on 17754. All enemies fell 272 turns earlier. [R, M]
- **Attack while the Shaman returns.** In Mission 16 the Shaman fell before her second Earthquake. On 13050 Blast the invaders by (19,126). Head west to strike the worshippers at (46,33). Send the Warriors to the southern huts on 13350 and the Firewarriors to (73,100) on 13500. The saved Earthquake landed on 15061. Catch the Firewarrior and two Braves together at (77,78) with Lightning. This saved 1392 turns over the attack that waited for Firestorm. [R, M]
- **Catch builders before the huts fall.** In Mission 16 turn the Warriors east on 15220. Queue the hut at (99,89) and the tower at (104,90). Send Firewarriors to (85,102) on 15630 and the Warriors back to (100,77) on 15750. Four builders were fighting by 15870. The other three ran into the Firewarriors. Three huts still stood on 16000, but the tribe fell on 16096. This saved 160 turns and the last Lightning. Move the Firewarriors to (87,104) instead on 15630. Five Chumara remained on 15900 instead of seven. That won on 16016. [R, M]
- **Approach the Angel head from above.** In Mission 14 the cliff blocks a direct order. Cast Land Bridge from (51,12) towards (60.5,12.5). Queue (61,13) and (71,7) for the Warriors. Cast again from the high ground near (67,6) to (78.5,126.5), across the map edge. Send them to the head at (76.5,0.5). Nine reached it and the Angel was ready on turn 7080. [R, M]
- **Walk before it is finished.** It grows for 63 turns, and people cross after about 47. An order given too early is dropped, so give it again until they walk. [O]
- **Cast on the way.** The Shaman stops for the cast by herself as soon as she is in range, about 8 cells at sea level. She need not reach the shore first. [O]
- **Rally on the march.** An active Brave earns 15 base mana per payout, an idle one 4 (`person_mana`, 0041af80). In Mission 7 pause Blast at the start. With two shots of Convert ready, switch charging to Land Bridge on turn 172. Cast Convert at (79.5,80.5) and (63.5,79.5) to bring the six starting Braves up to twenty. Shift-click their row, Ctrl-click (74,94) and click (41.5,66.5). Land Bridge was ready on turn 1096. Turning back at (64,84) left the rear group closer but delayed the spell to 1268. [R, M]

## Boat

- **Bring the pilot back to shore.** In Mission 15 queue the tree at (110,11) before the Boat Hut. Ctrl-click the Brave button twice, once for each school. Rally the graduates at (105.5,14.5). The first Boat stops too far out. Send it back to (107,14). Shift-click the Warriors, click the Boat, then do the same for the Preachers. Two of each boarded by turn 500. One order to (66,10) landed both Preachers within earshot of the guards. [R, M]
- **Call up the converts as they join.** In Mission 15 start the attack on turn 1560 while the sermons are still going. Shift-click the Warriors before each attack. Five reached the tower at (61,4), nine the one at (61,14). Go straight to the Prison. Taking the west tower first freed the Shaman on turn 2360. Attacking it while she prayed at the Obelisk brought the rescue forward to 2220. Ignoring it altogether left a Firewarrior free to kill her. [R, M]
- **Order Volcano from the Obelisk.** The Shaman walks into range of (37,9). In Mission 15 she cast Volcano on 2640, which also triggered the Erode Totem. Use Lightning on the repair crews near (53,9) and (60,14). The shots left on 2693 and 2721. Aiming Volcano at (37,8) instead delayed the win from 2896 to 3184. [R, M]
- **Send the Boat for the Shaman.** In Mission 5 the Tower puts the wild people near (107.8,27.7) in Convert range. Shift-click the Braves row as soon as the first one joins and send him to the Boat head. When the Boat appears, select all three Braves, Ctrl-click the Boat, then click (109,15). Wait until it has almost crossed before sending the Shaman aboard. Sending her too early left her trying to walk to the far bank. [R, M]
- **Give the Boat a waypoint.** Ctrl-click the Boat and the water at (99,30), then click the statue at (83,65). A direct order took the long way around the world and landed on the wrong side of the island. Cast Swarm at the beach patrol on the approach. If a guard is still beside the Boat, give Swarm five more pulses, 40 turns. On seed 17 one extra pulse left her in the water. Five won on 1669. [R, M]
- **Insist on the landing.** When Swarm follows a patrol and the beach is clear, select the Shaman and Shift-click the statue as soon as the Boat stops. [Shift tells her to keep the order](orders.md). Enemies can still attack her. She stepped out on turn 785. The game ended on 1435. Waiting a turn and clicking normally won on 1438. [R, M]
- **Cover the climb.** The first Swarm went off on turn 761 from the Boat. Cast again at (83.5,72.05) on 832 and (83.3,66.3) on 912. Repeat the statue order. The first Angel appeared on 998. One caught the Dakini Shaman on 1397 and struck on 1417. She died on 1435 and Blue won with 29 Dakini left. Saving all three Swarms for dry land took 1556 turns. [R, M]

Both versions won on turn 1435. The first difference in the original was on turn 1062, as the Dakini [gave the order to chase the Shaman again](computer.md#by-land). In `order_attack_object` (0043b670) only the first half of the target is filled in. `fill_order` copies both halves. The second was 137 in the original and zero here. `step_attack_order` compares both when counting [marching groups](combat.md). The original counted three groups and our copy two.

## Charging

- **Turn the raiders against the next group.** In Mission 18 bring the Firewarriors to the pass on 12520. Swamp (19,104) and (21,106). Click moving Dakini with Hypnotise on 13003, 13043 and 13091. Armageddon rebuilds each army from its current ranks. Cast on 13225, within the 440 turns of Hypnotise. The Shaman and fifteen Firewarriors survived. Compared with waiting to fight at home, this saved 2768 turns. Unused mana fell from 23446 to 17117. [R, M]
- **Leave mana for training.** In Mission 18 pause Swamp on 8690 with two shots ready. When Hypnotise fills on 10368, the school can spend the spare mana. This produced 39 Firewarriors by 12500 instead of 31. Swamp (19,104), use three shots of Hypnotise on the moving patrol, then Swamp (21,102). Armageddon on 12847 saved 368 turns. Unused mana rose from 17117 to 73295 when the school could not spend all the surplus. [R, M]
- **Count the army after the spell.** In Mission 18 the game scales every army down when the largest tribe exceeds 120 people. In a trial with two extra western huts, Blue grew to 51 by 10000. Even with 39 Firewarriors in the arena on 12502, Blue lost on 13728. In the winning route, the Dakini fell from 146 at the pass to 116 by turn 12790. Blue entered the arena with 32 Firewarriors against 118 Dakini. [R, M]
- **Check the arena before casting.** In Mission 18 aim at the Shaman’s position plus (1,3) on 12840. This saved 48 turns over aiming at the previous offset of (0,2). Casting earlier on 12780 also won on 14176 with fourteen survivors. The later shot kept twenty-three alive. Aim two cells along the positive x axis from the Shaman on 12790 instead. This won on 14144 with twenty-five alive. [R, M]
- **Check where the mana went.** `node judge/replay.ts --wins` reports both the turns with Blast full and the mana left over when the game divides it among training and spells. This includes rounding. During the first 100 turns of Mission 5, Blast stayed full. With Lightning and Swarm charging, 26 mana went unused. Pausing both at the first opportunity raised that to 1,145. [R, M]
- **Keep the next shot ready.** In Mission 3 right-click Swarm to pause it on turn 19 and resume on 382. Blast the tower on 424, two builders up the hill on 438 and 451, then the ground just south of the last one on 465. The same march won on 624 without spells, 512 with three shots at the tower, 496 by following the builders and 480 with the fourth shot. [R, M]
- **Watch the cap.** `--wins` counts turns with Blast full. Training and other spells can still take mana. In Mission 2 Blast was full for 414 turns. Spending a shot on a Brave on turn 741 cut that to 302 turns. It also delayed the second Warrior from 833 to 905 and the first Tornado from 966 to 1028. That run took 2256 turns. Waiting until the second Warrior was ready cut the time to 1712. Changing the approach to the pass saved another 16 turns. [R, M]
- **Share mana on the march.** In Mission 4 pause Swarm on turn 59. Resume on 467 and pause again on 574. The fourth Blast finishes charging one turn after the first shot. Keeping Swarm paused filled Blast for 51 turns. Sharing mana cut that to zero without delaying any shot. [R, M]
- **Count the mana that goes unused.** In Mission 5 the Shaman starts with four Blasts and three Swarms. Pause Lightning on turn 34. Blast stays full until the win, but Swarm keeps charging. Of 56,557 mana only 8 went unused. Firing the third Swarm on turn 911, 912, 913 or 914 gave wins on 1450, 1435, 1449 and 1446. [R, M]
- **Leave a turn for training.** When no spell can charge, `distribute_mana` offers the training buildings a second share. In Mission 6 pause Convert after the second Blast at the island, then resume Lightning. Training took 218 of the 266 available on turn 1072. The remaining 48 went unused. Reversing those two clicks left both enemies alive on 3600. After the Lightning on 1833 do the opposite. Resume Blast before pausing Lightning. This cut the win from 2976 to 2784. [R, M]
- **Save a Convert for the far bank.** In Mission 7 switch charging from Land Bridge to Blast. Cast the bridge to (40.5,58.5) on turn 1103 and resume Convert. Aim at (46.5,49.5) on 1323 to recruit three more Braves, then pause Convert. Before splitting the pursuit, charging Blast alone left it full for 130 turns and won on 1696. Charging Convert and keeping the shots took 1808 turns. Using one on the far bank won on 1632 with no full Blast turns and all 24 Blue people alive. [R, M]

## Blast

- **Click the stationary Brave himself.** In Mission 6 Blast the guard off the island with shots at (58.10,59.65) and (58.10,59.44). Send the runner for Firestorm. When the remaining Brave settles at (61.5,66.5), click Blast on him. A direct hit makes `calc_angle(0,0)` return 0. `step_blast_wave` adds half a rotation, so `ground_velocity` pushes him towards lower y regardless of where the Shaman stands. The shot on turn 1210 sent him five cells to (61.5,61.5). He took the order to pray on 1249. His last steps still matter. Even a resting Brave keeps the sideways speed of his last step. On another approach he started at the same spot but landed in the channel near (63.04,62.78). [R, M]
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

- **Attack both villages at once.** In Mission 6 send the Warriors across the bridge via (85,92) and (95,83). Aim Firestorm at the standing hut near (79.5,99.5). Send the Braves south while the Shaman walks into range. She cast it on 2187. Aiming at the unfinished Warrior Hut left seven Chumara alive in an earlier run. [R, M]
- **Turn the Warriors back west.** In Mission 6 look east after the Blasts on 2414 and 2587. Order the Warriors to attack near (104,72) on 2626. Waiting until 2674 cost 16 turns. Leaving them to finish on their own won on 2768. On 2638 pan west and Shift-click the Warriors again. Panning to (95,71) and clicking the nearest Brave won on 2752. Stopping at (97,71) picked a different Brave four ticks sooner. The last Matak died on 2728 and the last Chumara on 2732. Blue won on 2736 with all nine Warriors alive. [R, M]
- **Follow the builders to the Temple.** In Mission 14 use the point near (36,118) to reach (42.5,109.5) with a single Land Bridge. Order the Warriors to the Chumara builders by (31,78), then the Boat Hut. Going straight to the village centre left 28 Chumara on turn 3100. Attacking the builders first cleared them before 2900. March west through (13,25) and across the map edge to (114,44) to catch the Dakini Shaman. [R, M]
- **Keep moving while the Angel fights.** In Mission 14 cast the Angel on 7094 and pan towards the Matak village. Move the Warriors from (68,20) to (73,32) on 7630. Waiting there lost ten Warriors. Lightning struck one on 7946 and a Swamp caught nine on 7964. Attack the east side of the village to stay clear of a Preacher in the west. [R, M]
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
