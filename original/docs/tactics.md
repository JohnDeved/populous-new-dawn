# Tactics: tricks that win missions

What a good player does with the rules. Found with scripts that play the converted rules, and written down so that the next script, or a person, need not find it again. How each mission is won stands in [missions](missions.md).

**How sure:** [O] a recorded game with it played the same in the original program. [R] seen in our copy of the rules only. [M] seen in one mission only, so numbers can differ elsewhere.

## Recorded wins

Run `node judge/wins.ts --show` to play and save all three, or give it a mission number. `node judge/replay.ts --wins` checks the saved games against the page clock and every checksum. Both need the built rules and the mission packs.

Count 83 ms per turn up to the first win flag. The recordings keep going for the cheering. These runs start each mission on its own in the converted rules. Campaign unlocks are untested. [R]

| Mission | Watch | Starting seed | Win turn | Game seconds | Wins on six other starts |
| ---: | --- | ---: | ---: | ---: | ---: |
| 1 | `?watch=speedrun-1` | 1585815265 | 448 | 37.184 | 4 |
| 2 | `?watch=speedrun-2` | 2630500336 | 1840 | 152.720 | 4 |
| 3 | `?watch=speedrun-3` | 2702325425 | 512 | 42.496 | 6 |

`node judge/wins.ts --starts` uses the first six positive multiples of `0x1234567` as seeds. It replays every win and leaves the files alone. A miss means the script stopped without a win. In Mission 2 it stops after about 5,000 turns.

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

- **Take wood on the way.** In Mission 2 select all Braves, Ctrl-click the tree near (89,48), then click the plan at (87,51). The camp finished on turn 577. In a trial that sent two builders to pray early, it finished on 641. [R, M]
- **Count what a camp can send in time.** In Mission 3 even with all twelve Braves on the plan the first Warrior came on turn 929. The same twelve could reach the pass and stop Convert. With three on the Shaman and nine on the builders, all thirteen Blue people survived. [R, M]
- **Huts before soldiers.** Everybody counts for the housing limit, also Warriors. In Mission 2 a tribe that first built four huts had 29 people after eight minutes. One that trained from the first camp on had 19. [R, M]
- **Who sits in a hut can work and fight too.** Most Braves are in their huts and look as if there were none left. [O]
- **Building goes on without orders.** Idle Braves near a plan start by themselves. One plan at a time is finished sooner than two. [O, the last sentence only R]
- **Do not wait for a larger army when the enemy is full.** The Matak of Mission 2 reach 27 people after 80 seconds and stay there. Eight Warriors who left after 3.6 minutes won at 6.2, fourteen who left after 8.2 won at 10.2. [R, M]

## Praying

- **Send only as many as the head wants.** The panel of the head shows the number. In Mission 1 it is one: six more who pray gain nothing. One Brave prays, all others walk to where they are needed next. [O]
- **Leave him there if the head can be used again.** The next Land Bridge is ready while the first one is crossed. [O]

## Land Bridge

- **Walk before it is finished.** It grows for 63 turns, and people cross after about 47. An order given too early is dropped, so give it again until they walk. [O]
- **Cast on the way.** The Shaman stops for the cast by herself as soon as she is in range, about 8 cells at sea level. She need not reach the shore first. [O]

## Charging

- **Keep the next shot ready.** Right-click a spell to pause it or let it charge again. In Mission 3 pause Swarm on turn 42 and resume on 352. The Shaman can then Blast the tower on 424, 439 and 454. The same march won on 640 without spells, 544 with both spells charging, 512 with the three Blasts and 528 with a fourth. [R, M]
- **Watch the cap.** `--wins` counts turns with a full stock of Blast through victory. Training and other spells can still take mana then. In Mission 1 the early Blast cut the time at the cap from 79 turns to zero. In Mission 2 the attack cut it from 2,592 turns to 401. Save four shots for turns 852 to 946. An extra Blast on turn 514 left seven Matak alive on 1850. [R, M]

## Blast

- **Throw a Brave across a channel.** Blast [pushes friends on its last wave](combat.md#blast-wave) without hurting them. Water can still kill them. In Mission 1 leave the others back and send one Brave to (4.5,115.5). Aim at the ground just behind his heels, near (4.5,115.35). He lands four cells ahead, clear of the Vault guard. In one run he began praying for Lightning on turn 200, seven turns before the first Land Bridge was ready. [R, M]
- **Aim where they will be.** At the second bridge in Mission 1, Blast between the runner and the patrol. This pushes the Warrior sideways and the runner towards the hut. Blast at the door on turn 404 as the defenders come out, then use Lightning on the Shaman on 417. Aiming at the Warrior instead cost 16 turns. Try nearby aims with `node judge/speedrun.ts --try 10`. [R, M]
- **It is a weapon of the shore.** A Blast takes only 100 to 200 life, but it throws people about two cells, and deep water kills anybody. Stand so that the victim is between the Shaman and the sea, or throw him along the shore. One Blast drowned a Warrior with 1,438 life. [O]
- **Do not hit somebody again who already swims.** The second Blast can throw him back onto land. This cost three Blasts in one run. [R]
- **Wake the hut.** People inside a hut are safe from Blasts, and three Blasts on it did not bring it down. A Blast on *their Shaman*, who stands outside, calls all of them out. About 10 to 40 turns later they run out in one clump. The next Blast hits all of them together, and by the sea it drowns them. In Mission 1 two or three Blasts did away with three Braves, a Warrior and the Shaman that way. [O, M]
- **Do not waste one on a single Brave** while a group is still inside.

## Lightning

- **It empties a hut as well.** On a hut with three Braves and a Warrior in it, it drove them out. They then stood together for a Blast. [R, M]

## War

- **Meet them at the edge of their village.** The defenders do not come together, they come out one after the other. Eight to fourteen Warriors in one group beat 27 Matak that way, six of them Warriors. Ten fell before the army stood in the village. [R, M]
- **Send all Warriors at the same goal,** the nearest enemy outside, then the nearest building. [O]
- **The Shaman is not needed for the win, but she saves time.** Without her the last enemies sit in their huts, and Warriors need minutes to pull those down. [R, M]
- **Look where your own people stand before a Blast.** It throws up to five of them too. [O]
- **A suspicion: near a village her Blasts cost Warriors.** With four random starts the same army lost 11, 0, 20 and 7 Warriors with her, and 0, 0, 3 and 4 without her. A Blast probably wakes the huts, see above, and then the defenders do come together. So wake them only when the next Blast is ready and the army stands back. [R, M]

## Tornado

- **Move on after the second hit.** In Mission 2 the first two Warriors set out on turn 806. Let them finish the village and send the Shaman west as the second Tornado lands. She cast the third Tornado at the far tower on turn 1769. With the inlet attack the first Matak fell on 437 and their tribe peaked at 21. Waiting for eight Warriors let it grow to 27. [R, M]
- **For a full hut.** It breaks the building stage by stage, and whoever it lifts loses 700 life in the fall. [O]

## The enemy

- **An enemy Shaman who only stands there is no danger yet.** In Mission 1 the Dakini Shaman never came by herself, not even to a Land Bridge near her village. [O, M]
- **Huts fill up with time.** At the start there are five Dakini, after seven minutes thirteen. A fast attack without any building is easier than a late one with an army. [R, M]
