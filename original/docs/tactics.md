# Tactics: tricks that win missions

What a good player does with the rules. Found with scripts that play the converted rules, and written down so that the next script, or a person, need not find it again. How each mission is won stands in [missions](missions.md).

**How sure:** [O] a recorded game with it played the same in the original program. [R] seen in our copy of the rules only. [M] seen in one mission only, so numbers can differ elsewhere.

**Whole games:** `node judge/wins.ts --show` wins missions, `?watch=win-2` in the address of the page shows one. `judge/speedrun.ts` is for Mission 1 in a hurry: the recording `?watch=speedrun-1` wins in turn 545, 45 seconds. The plan is good, but the exact time is luck: with six other random starts the same script won twice.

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

## Blast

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

- **For a full hut.** It breaks the building stage by stage, and whoever it lifts loses 700 life in the fall. [O]

## The enemy

- **An enemy Shaman who only stands there is no danger yet.** In Mission 1 the Dakini Shaman never came by herself, not even to a Land Bridge near her village. [O, M]
- **Huts fill up with time.** At the start there are five Dakini, after seven minutes thirteen. A fast attack without any building is easier than a late one with an army. [R, M]
