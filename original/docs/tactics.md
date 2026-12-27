# Tactics: tricks that win missions

What a good player does with the rules. Found with scripts that play the converted rules, and written down so that the next script, or a person, need not find it again. How each mission is won stands in [missions](missions.md).

**How sure:** [O] a recorded game with it played the same in the original program. [R] seen in our copy of the rules only. [M] seen in one mission only, so numbers can differ elsewhere.

**The whole run:** `node judge/speedrun.ts --show` wins Mission 1 in turn 545, 45 seconds, and `?watch=speedrun-1` in the address of the page shows it. The plan is good, but the exact time is luck: with six other random starts the same script won twice.

## Time

- **The opening can be broken off.** Shift+Esc takes the input back from the script. In Mission 1 people can be selected from turn 19 in place of turn 76, the Shaman from turn 52. After the first message box the script starts a tour: the same keys end that too. [O]
- **One order per turn.** Selecting, sending and deselecting are orders too. Deselect in the same turn and the order before it is lost. Wait for the next turn. [O]
- **Do not skip the flight of a reward with Space.** Left alone, a spell reached the panel 18 turns after it began to fly. With Space it came after the full 82 turns. [R, M]
- **Look at the reward when the head fires.** Only a flight ends the wait of 82 turns early. [O]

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

## The enemy

- **An enemy Shaman who only stands there is no danger yet.** In Mission 1 the Dakini Shaman never came by herself, not even to a Land Bridge near her village. [O, M]
- **Huts fill up with time.** At the start there are five Dakini, after seven minutes thirteen. A fast attack without any building is easier than a late one with an army. [R, M]
