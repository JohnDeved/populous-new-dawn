# Tactics: tricks that win missions

What a good player does with the rules. Found with scripts that play the converted engine, and written down so that the next script, or a person, need not find it again. How each mission is won stands in [missions](missions.md).

**How sure:** [O] a recorded game with it played the same in the original program. [R] seen in our copy of the rules only. [M] seen in one mission only, so numbers can differ elsewhere.

**In a match** means: against another tribe on the network maps 80, 84, 94, 131 and 133. Bots with the eyes and the hands of a person tried these tricks (`tests/war`). "Won 13, lost 27" counts the matches of a bot who does what stands before it, against the same bot without that one thing. Matches without a winner are left out. "Perhaps luck" means: two equal bots would also give such numbers in more than 1 of 20 cases.

## Keep the whole tribe working

- **Check every follower.** After a fight, a conversion or a finished building, look for people with no next order. Give them useful work while the Shaman moves. At each payout ten idle Braves earn 40 base mana. Ten busy Braves earn 150. A Warrior, Preacher, Spy or Firewarrior earns 5 when busy and 4 when idle. The Shaman always earns 30. Leaving her idle costs time to move and cast.
- **Measure idle time.** Run `node tests/original/replay.ts --wins --activity tests/player/recordings/speedrun-17.gz`. It counts each follower once per mana payout and shows the highest idle count in 500-turn blocks. For the longest run of idle Brave payouts, it gives the first cell and the turns to check in Watch. A Preacher with no listeners can count as idle. The shortfall is base mana before distribution. Some of it is unavoidable. The report separates locks, messages and Armageddon, and stops at victory.
- **Select only the idle group.** Clear the selection and press Page Up to open Followers. Shift-click the Braves in the idle row. In a Mission 18 trial this selected six free Braves, leaving six at home and one already working. Ctrl-click for up to five. [R, M]
- **Grow early.** Convert groups of wild people and build homes before the tribe fills them. Split the new Braves into pairs. Put several hut plans near wood and give each pair a different plan. With six available builders, start three homes at once.
- **Send exactly two Braves per home.** Select one and Ctrl-click the second. With the pair selected, Ctrl-click a nearby tree, then click their hut plan. They gather wood on the way. Repeat with the next pair and another tree. Check for extra builders joining on their own. Avoid selecting everyone again while they carry logs. In a match the tree first does not pay: the two clicks for each pair gave 4.8 huts after four minutes in place of 5.5. [R]
- **Attack while the huts go up.** Use groups and queued orders to send the first fighters ahead before the enemy can train defenders. Give the next recruits a rally point on that route. Keep the Shaman in range for the next target.
- **Plan the next spell.** Check its cost and travel time, start charging early and switch away from full stocks. Keep enough for the planned cast. Compare the first win turn after changing the timing.

Check both parts of the mana cost. [Idle followers](state.md#mana) earn less before the tribe collects anything. The unused mana in `node tests/original/replay.ts --wins` measures what is left over **after** collection, including rounding. A low number there can hide a whole group standing still.

## Recorded wins

Run `node tests/player/wins.ts --show` to play and save all the routes, or give it a mission number. `node tests/original/replay.ts --wins` checks the saved games against the page clock and every checksum. Both need the built engine and the mission packs.

Count 83 ms per turn up to the first win flag. The recordings keep going for the cheering. These runs start each mission on its own in the converted engine. Missions 1–7 omit the effects of drawing the land. The later missions record them as Watch does. `node tests/player/playthrough.ts` plays all 25 as one campaign, where each win opens the next missions. [R]

| Mission | Watch | Starting seed | Win turn | Game seconds | Wins on two sets of six starts |
| ---: | --- | ---: | ---: | ---: | ---: |
| 1 | `?watch=speedrun-1` | 1585815265 | 432 | 35.856 | 5 and 4 |
| 2 | `?watch=speedrun-2` | 2630500336 | 1696 | 140.768 | 6 and 6 |
| 3 | `?watch=speedrun-3` | 2702325425 | 480 | 39.840 | 4 and 5 |
| 4 | `?watch=speedrun-4` | 3284084999 | 944 | 78.352 | 6 and 4 |
| 5 | `?watch=speedrun-5` | 3255116671 | 1435 | 119.105 | 6 and 2 |
| 6 | `?watch=speedrun-6` | 2489962030 | 2736 | 227.088 | 0 and 0 |
| 7 | `?watch=speedrun-7` | 101393254 | 1600 | 132.800 | 6 and 6 |
| 8 | `?watch=speedrun-8` | 660087295 | 1968 | 163.344 | — |
| 9 | `?watch=speedrun-9` | 3116829810 | 2304 | 191.232 | — |
| 10 | `?watch=speedrun-10` | 1533632940 | 1776 | 147.408 | — |
| 11 | `?watch=speedrun-11` | 1054728914 | 3600 | 298.800 | — |
| 12 | `?watch=speedrun-12` | 357570061 | 9648 | 800.784 | — |
| 13 | `?watch=speedrun-13` | 1996194725 | 3312 | 274.896 | — |
| 14 | `?watch=speedrun-14` | 742174988 | 9264 | 768.912 | — |
| 15 | `?watch=speedrun-15` | 1888156079 | 2896 | 240.368 | — |
| 16 | `?watch=speedrun-16` | 956869899 | 4480 | 371.840 | — |
| 17 | `?watch=speedrun-17` | 56157643 | 4480 | 371.840 | — |
| 18 | `?watch=speedrun-18` | 2368830124 | 9616 | 798.128 | — |
| 19 | `?watch=speedrun-19` | 2567765091 | 5184 | 430.272 | — |
| 20 | `?watch=speedrun-20` | 1577676920 | 24080 | 1998.640 | — |
| 21 | `?watch=speedrun-21` | 1295672535 | 6640 | 551.120 | — |
| 22 | `?watch=speedrun-22` | 247588907 | 1984 | 164.672 | — |
| 23 | `?watch=speedrun-23` | 3866740068 | 3360 | 278.880 | — |
| 24 | `?watch=speedrun-24` | 1671831391 | 39840 | 3306.720 | — |
| 25 | `?watch=speedrun-25` | 1261350971 | 6496 | 539.168 | — |

`node tests/player/wins.ts --starts` tries the first six positive multiples of `0x1234567`, then of `0x13579b`. It replays every win and leaves the saved files alone. A miss means the script stopped without a win. A missed crossing, a failed prayer or a long chase can end an attempt.

For 17 and 18 we also tried the first seed of each set. Neither start won.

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
- **Check that the builders entered the Temple.** In Mission 16 move the camera close to (3,122) before selecting the Braves. Click the Temple as soon as it opens. In a slower route than the recorded one this cut idle Brave payouts from 1517 to 11 over 500 turns. [R, M]
- **Queue a patrol after training.** In Mission 18 Ctrl-click the school. Hold Ctrl and Alt down before clicking each of two patrol points. On turn 5389 all five recruits had orders to train and then patrol both points. On 9450 press Page Up and Ctrl-click idle Braves to train four more. Check again on 9980 for one more and take five from the huts on 10200. Firewarriors missed 172 of 33946 payouts during player control, down from 48959 of 52698. Idle Braves missed 3442, up from 2240. [R, M]
- **Send new recruits for the second tree.** In Mission 14 Ctrl-click the tree at (44.5,10.5) before the Warrior Hut near (47,18). Cast Convert at (48.5,17.5) and (46.5,31.5). Box the new Braves by the second site and queue the tree at (44.5,28.5) before the same plan. Calling everyone back for that tree interrupted the first wood run. With four Converts there were eighteen Braves and the training orders were in by turn 582. [R, M]
- **Take wood on the way.** In Mission 2 select all Braves, Ctrl-click the tree near (89,48), then click the plan at (87,51). When the last logs are on the way, send two empty-handed builders to the Tornado head. The camp finished on turn 592. Drag a box round the remaining builders, Ctrl-click the camp and click the inlet. Five Braves got both orders without interrupting the prayer. [R, M]
- **Send the Warriors straight from training.** In Mission 6 queue the tree at (35.5,22.5) before the Warrior Hut plan. While the Shaman prays for Convert, select all ten builders again as soon as the hut opens. Ctrl-click the hut, (30,48), (38,70) and (60,85), then click (69,107). The first two Warriors were out on turns 645 and 809. Sending the ten untrained Braves ahead cost all ten by turn 1400. [R, M]
- **Count what a camp can send in time.** In Mission 3 even with all twelve Braves on the plan the first Warrior came on turn 929. The same twelve could reach the pass and stop Convert. With three on the Shaman and nine on the builders, all thirteen Blue people survived. [R, M]
- **Huts before soldiers.** Everybody counts for the housing limit, also Warriors. In Mission 2 a tribe that first built four huts had 29 people after eight minutes. One that trained from the first camp on had 19. [R, M]
- **In a match a Temple belongs to the first schools.** Build the Warrior Hut after the first hut and the Temple after the second. Three bots with a Temple after the first or second hut won 48 of 60 against the computer tribe, and three without one 32 of 60. A Warrior Hut before any hut won 10, lost 20, perhaps luck. Nobody has shown that more huts before the first school are better or worse. [R]
- **Keep 40 of 100 people as Braves in a match.** Soldiers take room in the houses too, and no child is born when the houses are full. Who trained nearly all Braves won 12, lost 27. [R]
- **Send five to each school every 45 seconds,** from the idle row, or else from the housed row. A school takes one at a time, and who waits before it does no work. In a match every 30 seconds was no better: won 34, lost 45, perhaps luck. Braves taken from their work, for schools and for plans, won 32, lost 47, perhaps luck. [R]
- **Cast all ready Converts one after the other.** One takes everybody in 5 x 5 cells, so click the middle of a group. Cast at the next group at once, and walk there while the next shot charges. In a match this gives 38 people after four minutes in place of 33. [R]
- **Convert only where they can walk home.** On map 133 everybody converted near (114,35) stands there stiff and dies within about a minute. [R, M]
- **Choose the two builders, then place the plan.** They go to it with the same click. Do it as soon as two have no work, and do not wait for the last hut. That is one hut more after four minutes. [R]
- **Take flat land with wood near it, but do not search for it.** Of 2,276 huts those on flat land took 66 seconds, those on steep land 86 to 91, and those with no wood within nine cells 99. Best is wood within four cells, but not right beside the hut. Two Braves need 82 seconds, four to six need 74. Bots who looked for flat land or for the most trees had no more huts after six or seven minutes. [R]
- **Who sits in a hut can work and fight too.** Most Braves are in their huts and look as if there were none left. [O]
- **Building goes on without orders.** Idle Braves near a plan start by themselves. [O] To finish several homes together, assign a separate pair to each.
- **Do not wait for a larger army when the enemy is full.** The Matak of Mission 2 reach 27 people after 80 seconds and stay there. Eight Warriors who left after 3.6 minutes won at 6.2, fourteen who left after 8.2 won at 10.2. [R, M]

## Fighting from a hill

- **Let the guards come up to you.** In Mission 19 build a Temple and a Firewarrior Hut on the home plateau. Bridge to the hill west of the Dakini on about turn 1630. Put the Preachers at the top of the ramp at (51,100) and the Firewarriors behind them. From turn 3000 the guards climb into the sermons a few at a time. [O, M]
- **Go down while their Shaman is poor.** In Mission 19 the Dakini pay for their attack on the Chumara around turn 3400. Their mana falls from about 475000 to 300000. Attacks a few hundred turns later lost. [R, M]
- **Let the last listeners go.** Nobody can shoot a listener. In Mission 19 move the Preachers away to (57,100) when only seven others are left. [O, M]
- **Leave the Volcano head alone.** In Mission 19 the gift also erupts at (50,96), on the hill where the army stands. [R, M]

## Three enemies at once

- **Attack while they only have Braves.** In Mission 23 every tribe starts with a Shaman, six Braves and no building. The enemies have 24 to 29 Braves by turn 2700 and train almost nobody before about 3300. Three to five Warriors clear such a village in 500 to 1000 turns. Send four by boat to each of the Chumara and the Matak by 1531, and six on foot to the Dakini. [O, M]
- **Pause every spell while a camp trains.** In Mission 23 it then sends out a Warrior every 100 turns instead of about 130. [R, M]
- **Bring a new boat to the shore.** In Mission 23 the boat house leaves it at about (36,47), where nobody can board. Order the driver to walk to (33,44). [O, M]
- **Give a crew a point at sea.** In Mission 23 a crew for the Dakini got off at home without the point (43,20). Click there first and Shift-click the landing. [R, M]

## Bloodlust

- **Fetch the gift before the first fight.** In Mission 16 the first six converts pray for it. Cast it on turn 1336 beside the Warrior Hut. The Dakini are out by 3100, the Chumara by 4100 and the Matak by 4480. No Land Bridge and no attack spell is needed: all mana goes to Convert, Warriors and up to four Firewarriors. [O, M]
- **Lead them one by one, Preachers first.** Nobody can convert a Warrior under Bloodlust. In Mission 16 five of them on number keys cut the Dakini from 44 people on turn 1600 to 10 on turn 2000. From 14 on, three go ahead to the Chumara. [O, M]
- **Finish a nearly beaten tribe at once.** Its empty huts go on breeding. In Mission 16 a tribe below 14 people becomes the first target, with up to three fighters for each enemy. [O, M]
- **Keep Firewarriors for balloons and late Preachers.** Nobody else reaches the crew of a balloon, and a sermon stops ordinary Warriors. [O, M]

## Islands

- **A decoy sends a raid home.** In Mission 20 a landed raid turns back as soon as any Blue person or building is in the land of the Dakini. Four Braves near (101.5,2.5) are enough. The main chain of raids in the script ends after four. [O, M]
- **Stay out of the circles that the script watches.** In Mission 20 more than six Blue people near (90,40), (20,108), (99,63) or (27,85) draw a raid. [R, M]
- **Bridge the whole way.** In Mission 20 Land Bridges at (9.5,127.5), (21.5,123.5), (25.5,105.5) and (41.5,90.5) let 46 soldiers walk to the western shore. No boat carries so many. [O, M]
- **Burn the huts first.** With no hut and fewer than eight people left, the script of the Dakini calls them out of their Towers and boats. Hunt them from a boat with Swarm and Lightning. [O for the route, R for the script, M]

## Against two full tribes

- **Renew the orders of who stands guard.** After 255 idle turns people walk back to the nearest tower of ours. In Mission 24 this broke up every siege line. Give a new order after 170. [R, M]
- **Grow before the last wars.** In Mission 24 the Dakini and the Chumara reach 130 to 150 people each. Take the Matak first, by turn 8567. A second village on their land, round (33,90), lifts Blue from 66 people to over 125. At the gate (22.6,40.6) most raids cost little. [R, M]
- **Call the Angel at home.** She finds the nearest enemy herself, so the Shaman can stay at the gate. [R, M]
- **Stand outside of the village.** In Mission 24 64 Firewarriors at (117,13) held for over 4000 turns without a loss. At (114.5,8) they got among the towers and 48 died. [R, M]

## Bait and siege

- **Strike their Shaman while the army is out.** In Mission 21 the Shaman walks to the village alone and Lightning kills theirs on turn 4356. The attack starts on 4497, without a siege at the gate. [O, M]
- **Warriors empty the towers.** Shots from a tower hardly hurt them. In Mission 21 keep them 4.5 cells away from any Preacher, or he converts them all. [O for the route, R, M]
- **Knock one stage off each hut.** That drives everybody out and stops the births. In Mission 21 the Dakini gained about 25 people in 1600 turns, most of them in their 12 huts. [O for the route, R, M]
- **Build on level ground.** In Mission 21 the school at (27,89) stands by turn 576. On the slope at (20,74) it took until about 800. [O for the route, R, M]
- **Draw them out onto a bridge.** In Mission 12 bridge the channel on turn 6208. Put one Preacher at (2,116) and the Firewarriors at (7.5,116). The Dakini fall from 52 to 33 people between turns 6500 and 7000, and Blue loses almost nobody. [O, M]
- **Wait where their Shaman comes back.** In Mission 12 post three or more Firewarriors at (113.7,107.3). She dies again soon after each return. [O, M]
- **Click on the man in a boat.** Firewarriors do not shoot at a boat by themselves. Stop when he is dead, or they climb into the empty boat. [O, M]
- **Mix in Preachers.** In Mission 21 an army of 37 Firewarriors alone lost, because the Preachers of the Dakini converted them. [R, M]

## Without a Shaman

- **Strike their Shamans before they move.** In Mission 25 all three stand still until about turn 58. Lightning on turns 17 to 51 kills them on their start cells. Later shots miss because they walk. [O for the route, R for later shots, M]
- **Wait for the crowd.** In Mission 25 the 55 to 63 Dakini gather at (122,20) to (124,22) on turns 860 to 1000. Two Firestorms hit them there around 930. Smaller shots before that scatter them. The Chumara gather at the pass (50,80) from about 1160. [O for the route, R, M]
- **One army against many, fives against few.** In Mission 25 it takes the Dakini by turn 3248, the Matak by 5168 and then the Chumara. [O, M]
- **Keep the Temple.** Without Preachers 443 enemies were left on turn 4800 of Mission 25 instead of 277. [R, M]

## Alone

- **Fill every spell first.** In Mission 22 the head at (124.5,15.5) gives a full stock of each spell on turn 157. The Shaman can walk away on turn 100. Leaving on 94 was too early. The 1,000,000 mana and the balloon are not needed. [O for the route, R for turn 94, M]
- **Leave a beaten village to an Angel.** In Mission 22 the Shaman leaves the Chumara on turn 1098. The Angel has found them all by about 1370. Move the camera after calling one, or she can hover in front of it for up to 120 turns. [O for the route, R for the camera, M]
- **Bridge over a steep beach.** In Mission 22 she hardly moves up the slope where she lands at the Matak. A Land Bridge from the beach to (8,58) brings her inland about 200 turns earlier. [O for the bridge, R for the turns, M]
- **Earthquake drowns people on low land.** Two near (89,48) cut the Chumara of Mission 22 from 22 to 14 people and from six huts to two. [R, M]

## Praying

- **Send invisible Preachers in two waves.** In Mission 18 invisible Braves still stopped to listen to a sermon. One wave of Preachers managed 10964 of the 12600 prayer needed. Gather them at (8,114) and hide nine with two casts by turn 6603. Shift-click the head at (32,91). Hide five more by 7612 and box just those at home so the first group keeps praying. The head gave Armageddon on 8766. [R, M]
- **Protect the prayer with Swarm.** In Mission 17 give seven different pairs a tree and a hut each. All seven homes finished by turn 1917, down from 2691. Charge Swarm before Lightning. March on 2450 with two Swarms ready. Check the hill every 36 turns and cast within nine cells of the head. Pull the Shaman back to (1,71) on turn 4806 and bring Firewarriors through (3,69) and (7,68) to (5,67). Armageddon was ready on 5903. Waiting 27 turns before casting at (4,65) won on 7072. Casting there immediately or waiting 18 turns lost. Move the arena to (0,71) and wait 18 turns. Eighteen Blue people survived and the win came on 6992. [R, M]
- **Check the cost of a patrol.** In a Mission 17 trial, select idle followers on the Followers panel and patrol (112,85) and (118,81) from turn 1000. Through turn 3199 the tribe missed 19275 base mana instead of 49164. Only six houses finished by 2265. After a march on 2370, seven Blue people remained on 3600. Sending the first eight to pray instead drew the other armies away from home. [R, M]
- **Draw the other armies to the head.** In Mission 17 send the first eight Braves to pray on 25. Convert at (113.5,92.5) and (110,71) and give two pairs a tree and a home each. The huts finished on 895 and 1613. Invisibility on 839 did not hold the hill. Prayer fell from 3490 on 900 to 80 on 2400, but the Dakini were down to five people. [R, M]
- **Cover the second prayer.** Bring Preachers and send the Braves back on 2460. Cast Swarm on the approaches. Charge Shield from 2960 and move the Shaman to (5,71) on 3960. Shield landed on 4099 and 5174. Armageddon arrived on 5575. Casting at (4,65) on 5590 won on 6784. Casting immediately at the head itself on (5,65) won on 6576 with sixteen Blue left. Idle Brave payouts fell from 5058 of 33527 to 2490 of 25054 under player control. [R, M]
- **Stagger the return.** In Mission 17 send the Braves ahead on 2135, then rally them with the Warriors on 2460. Charge Lightning alongside Swarm from 2510. Swarm on 4163 followed by Lightning on 4188 helped hold the hill. Armageddon arrived 468 turns earlier on 5107. Waiting 12 turns and aiming at (0,71) won on 6272. Waiting six and aiming at (6,69) won on 6240 with six survivors. Waiting 24 turns and aiming at (1,71) won on 6208 with 24 survivors. [R, M]
- **Take recruits into the arena.** In Mission 17 switch from Lightning and Swarm to Hypnotise on 4210. Save it for the group near (3,64) on 5060. Armageddon still arrived on 5107. Wait 12 turns and aim at (3,70). Blue entered the arena with 52 people against 55 and 45, up from 45 against 56 and 51 in the immediate cast trial. This won on 6192. [R, M]
- **Use the homes already standing.** In Mission 17 send idle converts to the Temple after the first Convert and to the hut at (97,104) after the second. Take two more idle Braves for the Temple on 1120. Queue a short patrol for the Preachers, then bring them to the head on 1690. This cut idle Brave payouts from 1940 to 946. [R, M]
- **Step up to protect the last prayer.** In Mission 17 move the Shaman to (5,69) on 4280. Save the opening Blast for the last attack. Armageddon arrived on 4539, down from 5107. Wait 24 turns and cast at (1,70). Six Blue survived to win on 5600. [R, M]
- **Take the next trainees from home.** In Mission 17 put two of the first converts on wood and the hut at (114,93). On 376 take the idle Braves to the Temple. Use the housed row to send five more to the Temple on 1815 and five to the Firewarrior Hut on 2015. The next two go to the head. This leaves the worshippers in place. Calling everyone back got Armageddon on 3667 but left one Firewarrior and one Preacher in the arena. All 105 finishes with that army lost. [R, M]
- **Convert on the return trip.** In Mission 17 choose the wild person with the largest group near (118,78). The shot on 2458 brought in six. Take five idle Braves to the Firewarrior Hut on 2542. Shield the worshippers. On 3042 send the idle Brave at (106,105) to the Temple. The longest wait fell from 219 payouts to 69. Cast Armageddon at (1,70) on 3680. Blue brought nine Firewarriors and seven Preachers into the battle. Nineteen survived to win on 4736. Waiting six more turns and aiming at (3,70) won on 4752 with fourteen left. [R, M]
- **Build with the first two converts from each bank.** In Mission 17 give each pair a tree before sending them to the plans at (114,93) and (114,97). The huts finished on 695 and 1329. Use the housed row to train five Preachers and five Firewarriors while the first eight keep praying. Call Armageddon at (1,70) on 3571. Blue won on 4608 with nine left. The longest Brave wait fell to 65 payouts, but the new converts near (110,69) waited together. Total idle Brave payouts rose from 722 to 874. [R, M]
- **Take all six in one drag.** In Mission 17 Convert on the return trip. On 3019 look at (111,70) and drag a box around the new Braves. Ctrl-click the Firewarrior Hut and send them to (5,66). The idle row takes only five at once. Move the Shaman to (2,69) on her return. Blue got Armageddon on 3571 again and won on 4560. Idle Brave payouts fell from 874 to 684, and the longest wait from 65 to 47. [R, M]
- **Draw the first Swarm away from the head.** In Mission 17 send a Preacher to (121,56) on 707. Bring the others to the head and use Blast on the Shamans as they come into view. Convert on the way back and box the seven new Braves at (119,74) for the Firewarrior Hut. The order to train took, but the next click on the crowded hill missed. Select the Firewarriors again to send them up. The gift came on 3419, 152 turns earlier. Cast at (5,73) immediately. Seven survived on 4528. Wait two turns and aim at (1,74) instead. Eleven survived on 4512. The longest Brave wait dropped to 44 payouts, but total idle Brave payouts rose to 806. [R, M]
- **Keep praying after a hit.** In Mission 17 Invisibility covered six Braves on turn 869. On 1120 five of them each lost 100 life. Their invisibility timers kept running and none entered a fight. The original game and the replay agreed on all six through the hit. Starting a fight ends the spell (see [combat](combat.md)). [O, M]
- **Rally the two schools on adjacent squares.** In Mission 17 send idle Braves back to the head in three groups. Bring the Preachers to (6,68) and the Firewarriors to (5,68). Pausing Swarm from 3082 to 3332 and aiming at (126,72) on 3420 won on 4480 with 15 survivors but left 20428 unused mana. Leave Swarm charging and aim at (5,73) on 3429. Eleven survived on the same turn with 6 unused mana and five fewer idle Brave payouts. [R, M]
- **Send only as many as the head wants.** The panel of the head shows the number. In Mission 1 it is one: six more who pray gain nothing. One Brave prays, all others walk to where they are needed next. [O]
- **Leave him there if the head can be used again.** The next Land Bridge is ready while the first one is crossed. [O]
- **Order a crossing before there is a bridge.** In Mission 6 pick the front Brave at (61.5,66.34). Ctrl-click (61,84) and (85,92), then click the Firestorm head at (112.5,74.5). The other Brave will pray for the bridge while the first walks. Keep the runner out of group orders until the gift arrives. Firestorm was ready on turn 2127. Sending him after the bridge was up delayed it to 2843. [R, M]

## Land Bridge

- **Cast back across a ridge.** In Mission 16 pan past the crest to (33,125). Aim Land Bridge back at (29.5,126.5). A click from the near side missed the far slope and sent the Warriors the long way through the Chumara. Five reached the Matak by turn 2100 with the crossing. [R, M]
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
- **Put the builders back to work.** In Mission 18 pause Swamp on 7750 after the second charge. Start the second Firewarrior School by the pass at (13,110) on 7970. Send two idle Braves for wood, then five from huts and one more idle Brave. Use the Followers panel to send idle Braves to the western School while the second goes up. Split the new trainees between both Schools. This cut idle Brave payouts from 5472 to 4370 and brought the march forward from 11360 to 10850. [R, M]
- **Give each western hut its own pair.** In Mission 18 aim Convert at (2,126) and (11,2). Start the western huts on 560. Select from opposite sides of the village to get four different builders. Send them to trees at (110,2) and (112,125) first. With one School the tribe had 38 Firewarriors by 10000. Idle Brave payouts fell from 4370 to 3548. With fewer training places, unused mana rose from 45157 to 119595. [R, M]
- **Block the pass before taking recruits.** In Mission 18 cast Swamp at (19,104) and (17,103). Use three shots of Hypnotise. Favour a group with more Firewarriors even if the Shaman has to move a little closer. Order Armageddon on 11475, two cells along each axis from the Shaman. Blue took 54 people into the arena against 117, 57 and 61. The Shaman and 23 Firewarriors survived to win on 12832. [R, M]
- **Leave the second approach open.** In Mission 18 patrol (13,106) from 10150. Send the Shaman to (16,104) on 10440. Swamp (19,104), then cast Hypnotise three times before closing (17,103). On 10740 aim two cells along each axis from the Shaman. The arena opened with 35 Blue Firewarriors. Twelve and the Shaman survived to win on 12208. Starting the patrol 150 turns later won on 12336. [R, M]
- **Train the worshippers for the battle.** In Mission 18 give the eastern Brave a tree, a tower and then a hut. Open a second Firewarrior School at (5,116). When the head gives Armageddon on 8043, send seven Preachers back to train there on 8300. Select five residents twice for the western School. March on 9950, Swamp (18,104) and take three groups with Hypnotise before closing (17,103). Cast Armageddon on 10541. Five Firewarriors and the Shaman won on 11968. The second School cut unused mana from 115512 to 54275. The longest Brave wait fell from 256 payouts to 167, but total idle Brave payouts rose from 3550 to 3839. [R, M]
- **Train during the march.** In Mission 18 look for idle Braves at the forward School on 7510 and 8120. When the head gives Armageddon on 8515, send the Preachers for retraining. Start the patrol to (14,106) on 9580. Put the last idle group into the western School on 9700. Take the Shaman to (15,105) and favour groups with Firewarriors when casting Hypnotise. Order Armageddon on 10162. Use the Shaman’s column and subtract four from her row. Twenty survived to win on 11520. Ordering it on 10144 and adding one to her row won on 11632 with seventeen left. One Brave at (111,124) waited from 5152 to 6588, costing 360 payouts. [R, M]
- **Take wood back to a finished hut.** In Mission 18 send two Braves to the tree by the western School, then to (0,1). Do the same at (18,15) on the east shore. Add two homes by the forest at (23,13) and (23,18). By 7460 there were 57 Blue and fourteen huts. This cut unused mana from 98639 to 20212. The longest Brave wait fell from 360 payouts to 229. Send the Firewarriors on 9580 and aim one column right and three rows down from the Shaman on 10144. This won on 11504. [R, M]
- **Leave the last trainees behind.** In Mission 18 start the Firewarriors on 9330. Send the last group of residents through the forward School on 9530 while the patrol forms up. At 9625 send the Shaman to (15,104). Swamp (18,104), use three casts of Hypnotise and close (17,103). On 9913 aim Armageddon one cell left and four up. Twenty-eight survived to win on 11216, down from 11296 with the cast ordered on 9892 one cell up and one left. [R, M]
- **Wait for the next resident to come out.** On Mission 18 select idle Braves for the western School on 5200. Selecting on 5100 left one at (111,124) for 229 payouts. With the later order the longest wait anywhere fell to 160. Start the march on 9230, call up the last group on 9365 and send the Shaman to (15,105). Aim Armageddon two cells east on 9796. Twenty-one survived on 11200. [R, M]
- **Move the patrol one row forward.** For Mission 18 take two new recruits from the west on 5170. Move the patrol to (14,105) on 9200. Send the Shaman to (15,104) and cast Swamp at (18,105). On 9773 cast Armageddon two cells left and two down. Blue won on 11056 with 32 left. This route had 180 more idle Brave payouts than the 11200 run. [R, M]
- **Keep the relief party separate.** In Mission 18 look for wild people near (7,115) on 1530 and 1800. Send idle Braves to the Temple on 3110. On 5600 save seven Preachers with Shift+1. Use 1 for the first prayer and box the second wave separately. Keep one Swamp and pause charging it on 5740. This brought the first patrol forward to 8192. Swamp (19,104), take the passing Firewarriors with Hypnotise and aim Armageddon two cells left and two down on 8746. Thirteen survived on 10096. [R, M]
- **Train the second wave while the first walks.** In Mission 18 select seven Preachers on 4670, send five residents to the Temple on 4800 and start the two prayers on 5000 and 6070. Give a pair the tree at (24,17) and the hut at (23,18). Patrol (15,106) and (14,105) on 8070. Swamp the pass once and take three groups with Hypnotise. The second Swamp was still charging. Aim Armageddon three cells left and two down on 8532. Twenty-four survived on 9856. Unused mana fell from 43216 to 24252. [R, M]
- **Pause Swamp as soon as the first charge finishes.** In Mission 18 pause it on 4760. Three Hypnotises were ready by 6944 instead of 7620. Start retraining the Preachers on 6800. Patrol first to (7,114) and (9,112) on 7640, then to (15,106) and (14,105) on 7870. Swamp (18,104) and take three groups on the way through. Order Armageddon four cells left on 8323. Thirteen survived on 9712. Aim three left and two down on 8321 instead. The last battle started one turn earlier and ended 80 turns sooner, with 25 survivors. [R, M]
- **Let the last recruits catch up.** In Mission 18 take idle Braves on 7450 and residents on 7520. Send the Firewarriors ahead on 7800, then send another five residents to school on 7860. Move the Shaman on 7890. Swamp (18,104) on 7988 and aim Armageddon three right and two down on 8198. Seven survived on 9616. This saved 16 turns over the previous run but cost 44 more idle Brave payouts. [R, M]
- **Check the arena before casting.** In Mission 18 aim at the Shaman’s position plus (1,3) on 12840. This saved 48 turns over aiming at the previous offset of (0,2). Casting earlier on 12780 also won on 14176 with fourteen survivors. The later shot kept twenty-three alive. Aim two cells along the positive x axis from the Shaman on 12790 instead. This won on 14144 with twenty-five alive. [R, M]
- **Pause Blast in the first second of a match.** Only Blast and Convert charge then, and they share the mana. With Blast paused there are 27 people after two minutes in place of 21. Let it charge again when the Wildmen are converted or an enemy comes. [R]
- **Leave Swarm and Lightning paused in a match.** They take mana from the schools and from Blast. Nine bots who charged one of them or both, from different minutes on, won no more matches. [R]
- **Check where the mana went.** `node tests/original/replay.ts --wins` reports both the turns with Blast full and the mana left over when the game divides it among training and spells. This includes rounding. During the first 100 turns of Mission 5, Blast stayed full. With Lightning and Swarm charging, 26 mana went unused. Pausing both at the first opportunity raised that to 1,145. [R, M]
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
- **The runner can come out through the side of a hut.** He can fight on its ground without taking a place inside. In the 448-turn run a resident met him on turn 404. The fight was pushing him towards the door when Blast lifted him on 416. He turned in the air, so the next push sent him left. He crossed the side on 424. The original program matched all 1,448 ticks of that recording and all 1,341 of the 432-turn run. Check the latter with `python tests/original/replay.py GAME_FOLDER tests/player/recordings/speedrun-1.gz --every 1`. [O, M]
- **Free the listeners.** A Blast at a Preacher ends his sermon. Those who sat before him stand up, and mostly attack him at once. So in a battle he and their Shaman are the first goals. [R]
- **Leave the runner a landing place.** Aiming at (2.16,11.86) by the door saved him. One pixel higher in this view, he went into the water. Both runs won on turn 432, but in the second he drowned while the others cheered. Compare the survivors with `node tests/player/speedrun.ts --try 10`. [R, M]
- **It is a weapon of the shore.** A Blast takes only 100 to 200 life, but it throws people about two cells, and deep water kills anybody. A Shaman who is hit herself flies much farther, see [Shaman against Shaman](#shaman-against-shaman). Stand so that the victim is between the Shaman and the sea, or throw him along the shore. One Blast drowned a Warrior with 1,438 life. [O] On map 94 two of them took 19 of 25 soldiers who walked along a narrow shore in one crowd. [R, M]
- **Do not hit somebody again who already swims.** The second Blast can throw him back onto land. This cost three Blasts in one run. [R]
- **Wake the hut.** People inside a hut are safe from Blasts, and three Blasts on it did not bring it down. A Blast on *their Shaman*, who stands outside, calls all of them out. About 10 to 40 turns later they run out in one clump. The next Blast hits all of them together, and by the sea it drowns them. In Mission 1 two or three Blasts did away with three Braves, a Warrior and the Shaman that way. [O, M]
- **Do not waste one on a single Brave** while a group is still inside.

## Lightning

- **Check Blast while waiting for the next Lightning.** If the first attack in Mission 1 leaves anyone on the shore, use the next charge on someone still in sight. On seed 17 a Blast on turn 468 kept the Shaman alive to fire Lightning on 509. This won nine of the twelve other starts, up from four. [R, M]
- **It empties a hut as well.** On a hut with three Braves and a Warrior in it, it drove them out. They then stood together for a Blast. [R, M]

## War

- **Attack a player with the first three soldiers,** about minute four, and send all others after them. He has to fight at home and does not grow. Who waited until 8:00 for twelve soldiers won 13, lost 27. Do not stop later to gather a larger group: who wanted four more soldiers with each minute, and called the rest home when half of them were dead, won 5, lost 22. [R]
- **Order the army every 20 seconds, before the work at home.** Without orders it stands where the last battle was. Orders every 9 seconds before all other work won 15, lost 23, perhaps luck. But then the hand has little time to build. [R]
- **Take the Shaman along behind the army.** In a match send her to the front when the Wildmen are converted, and again when she is nine cells behind. Her Blasts there won 14, lost 4. [R]
- **Take Preachers against Preachers.** They do not listen, and by themselves they go for an enemy Preacher near them. Without them 21 Warriors lost to 18 people, three of them Preachers, in one minute. Send them with a plain click: as guards (Ctrl and Alt) they start no sermon, and the army won 5, lost 23. [R]
- **Hunt the last ones in fives,** each five with a goal of its own. A house takes only a few attackers, and when its first stage is off go to the next one. In a match that saved one and a half of the last six minutes. Do it with ten soldiers or more, and only with more than four for each soldier of theirs whom you have seen in the last minute. Against the same enemy a bot with this rule won 34, lost 38, and one who always went in fives won 23, lost 50. [R]
- **These looked good in a match and won no more:** five Warriors for the enemy Shaman, an attack as soon as she is dead, Lightning for her return (it kills her, but the end comes no sooner), a wait on the way that the enemy takes, a way for the army that keeps away from the water. Firewarriors in place of Warriors were worse: won 5, lost 22. [R]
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

## Shaman against Shaman

For duels with another player. [O] here means: the same duel ran in the original program and in our copy, and both were the same after every turn. The ground was flat unless a hill is named, and the numbers count in both programs. She has about 1,900 life here. A cell is 512 units, and 12 turns are a second. Turns count from the one that carries out an order. In the original that is one turn after the click. "Lower y" is as under [Blast](#blast): the second number of a place gets smaller. The game does not draw the edges of cells.

### When you are hit

- **The fall is what kills.** A Blast itself takes 150 to 250 life. The hard landing after it takes 700 more. So one Blast costs about 900, and two cost nearly the whole life. Everything below is about that fall. [O]
- **Take the stance.** Cast Blast at anything, and one turn later click the ground at your own feet. Then stand still. The next Blast took about 200 life and no hard fall in 93 of 100 tries. Without the click at the feet she fell hard in 32 of 40. [O]
- **Renew the stance after two hits.** It held for the second Blast in 57 of 60 tries, but the third one ended in a hard fall in 39 of 60. With a new cast and a new click before each Blast that was 5 of 30. [O]
- **Know what breaks the stance.** Three turns between the cast and the click are often too many if she was walking, and five always are. A click a cell and a half away is too far. One step ends it: 8 of 10 fell hard after that. A click at the feet without a cast before it does nothing. [O]
- **Do not take it with water at lower y.** Who stands in the stance flies about 5.6 cells toward lower y, and up to 3 cells to a side, wherever the Blast comes from. [O]
- **Stand still before you cast, if you want the stance.** With the click at the feet 1 to 3 turns after the cast, who had stopped at least half a second before fell hard in 8 of 80 tries, and who cast while walking in 25 of 80. With the click after 4 turns it was 14 and 24 of 40. After 5 turns all fell hard. So stand, cast, and click at once. Without the click it does not help to have stopped: 35 of 40 fell hard. [O]
- **Answer while you walk.** This is what players call the Blast Trick. Click a cast of your own with the flash of her hit. The push comes one turn after the flash. A click from 80 ms before the flash to 85 ms after it works. An earlier one does not save her, and after the push it is refused. So who waits for the flash and then reacts is too late. It saved the hard fall in 78 of 86 tries. Where you aim makes no difference. It never helped straight toward higher y (0 of 14), and not when standing. [O] In our game the window is the same with improved gameplay and in a match, at every ping.
- **Then keep your hands off the ground for a second.** An order to walk undoes that cast. 0.8 seconds after the hit it still did so in 6 of 6 tries, and from 0.9 seconds on in none. Two Blasts of two Shamans that hit in the same turn cannot be answered. [R]
- **Wait for her Blast only with very quick hands.** Let her cast first, walk a long way, rest the pointer on her and answer. Bots with the hands of a very good player won 61 to 65 of 100 points with that against one who does not know it. With normal hands the bot that waited won only 30 of 100. With normal hands cast when you can, and answer only if you have a shot ready anyway. Do not cast 0.1 to 0.4 seconds before the flash: nearly all of those falls were hard. [R]
- **Know when it comes.** Her Blast hits 8 to 10 turns after her order, 0.7 to 0.8 seconds, from up to 4.7 cells away. The farther, the later. [O]
- **Step over the edge of a cell just before the hit.** In the turn before it she must come into another cell. Then it costs 150 life and no hard fall, 27 of 27 times. Walking toward higher y this fails in more than half of the tries. In the same cell 19 of 20 fell hard. By luck it happens to about one walker in five. [O]
- **You fly the way you walk.** A hard flight goes 6.5 to 7 cells along x or toward lower y, and 8.3 toward higher y. Between those ways it is mostly a clean diagonal, 6.3 cells in each of x and y. So on a narrow strip of land along x or y walk exactly along it. [O]
- **On a strip of land walk along it, or know the side of lower y.** Five cells of land between two waters, and the Blast clicked on her. Who walked exactly along the strip never drowned (0 of 30). Who walked slanted or across drowned every time (20 of 20). Who stood drowned with water at lower y (10 of 10) and stayed on land with land there (0 of 10). [O]
- **Push her into the water from beside her.** She stands on such a strip, and lower y is land. A Blast on her left her on land in 10 of 10. A Blast on the ground 150 to 350 units beside her drowned her in 30 of 30. That is a third to two thirds of a cell. Click on the side away from the nearer water. The pointer must be on the ground and not on her, or the Blast follows her. [O]
- **In the air no cast counts.** Clicks from the hit to the landing are refused. They cost nothing, and the spell stays in hand. After a low flight a cast counts again 10 to 11 turns after the hit, 0.9 seconds. After a high one it is 13 to 20 turns, 1.1 to 1.7 seconds. [O]

### Lightning

- **Leave the cell and live.** Lightning strikes the cell where she was 5 turns after the order, 0.4 seconds. It comes down 7 turns after the order from about 2 cells, 8 from 4, 9 from 7 and 10 from 9. Of 50 who walked or stood without a plan 29 died, and all of them were still in that cell. All 21 who had left it lived and lost 150 to 200. [O]
- **So do not stand still, and do not turn back.** Who stood was dead with full life. So was one who left the cell and came back into it. [O]
- **Throw it from near.** Within 3.5 cells it killed 9 of 13, from more than 7 cells 7 of 17. Those did not try to get away. [O]
- **Do not throw back while hers is on its way.** Who casts stands still, and her Lightning takes the cell where you are 5 turns after her order. Of 16 who only walked on 4 died. Who threw back 2 turns after her order: 5 of 16, 4 turns after it: 9, 6 turns after it: 13. So walk, and throw when hers has struck. [O] A quick person needs about 4 turns, a third of a second, to see her cast and answer.

### Two shots in a row

- **Do not hurry the second Blast.** Ordered 12 or 14 turns after the first it catches her in the air, and the two falls become one: about 1,100 life for both in 17 of 20 tries. Ordered 16 turns after the first, 5 of 10 lost 1,800. [O]
- **Then go after her.** From 18 turns on she had often flown out of range, and the Shaman had to walk first. [O]
- **Lightning after a Blast: wait until she is down.** Ordered 12 to 16 turns after the Blast it killed 2 of 48. Ordered 20 or 24 turns after it, 15 of 32. She walked on without a plan. [O]

### Range

- **Take the hill.** At height 128, low land, Blast reaches 5.4 cells and Lightning 10.8. At 440 it is 6.8 and 13.7, at 768 it is 8.4 and 16.8. Who stands higher casts first. [O]
- **At the edge of the range know what is measured.** With the pointer on her the game asks how far she is, and the Blast follows her. With the pointer beside her it asks how far the ground is, and the Blast goes to that place and does not follow her. So a click a little on your side of her wins nothing if the pointer is still on her. One step too far, and your Shaman walks before she casts. [O]
- **A click from too far away is for a place, not for her.** Your Shaman walks there and casts by herself (option Autocast Spell, on at the start), but at the place where she stood at the click. Somebody who stood was hit in 15 of 15. Who walked on was 1,100 to 3,100 units away when it came down, and nobody fell hard. So click on her again as soon as she is in range. [O]
- **Throw at the ground before her.** She comes at you and is still one or two cells too far. Click the ground in front of her, not her picture, and she walks into it. Do it with two shots or more, not with the last one. Against somebody who does not know it a bot won about 20 more of 100 points with it. Against one who waits for your Blast it helped little: 65 of 100 with it, 61 without, and that bot also used the Blast Trick. [R]

### Where she comes back

- **Count 39 seconds.** She is back 468 turns after her death on land. A light shows the place 5 turns before her, 0.4 seconds. She stands in the middle of its cell. [O]
- **Lightning with the light.** Stand 4 cells away and click the ground in the middle of that cell. Ordered in the turn of the light it struck 4 turns after she was there. She died although she walked at once. Ordered 2 turns later it struck 6 turns after, and she lived if she walked at once and died if she waited 3 turns. So count the seconds, and do not wait for the light. [O]
- **When you come back, walk at once.** She moved one turn after she had appeared. Go straight out of the cell, and do not turn around in it. [O]
