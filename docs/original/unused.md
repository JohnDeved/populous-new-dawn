# Unused: what the original contains but never shows

**None of this belongs in classic mode. Classic mode plays exactly like the finished original.** These are ideas for extras.

This page lists things that are in the program (`d3dpoptb.exe`) or its files, but that no player of the finished game ever meets. It does not say why they were left out, because the program does not tell. The numbers in brackets are addresses and record numbers for the programmer.

- **Complete**: the rules or pictures are all there. Only a way to reach them is missing. **Partial**: something important is missing. **Leftover**: only a name, a text, a picture or a sound.
- **Tested** means it was run in the original program inside an emulator. Only the rules ran there; the screen was not drawn. Where "tested" is missing, the finding was read from code and files.
- One turn is 1/12 second. A cell is one square of the ground.

**How we know something is unused.** Everything on the map is made by two functions (004ed8a0, 004edbd0), and every call of them was read. So were all objects in all 41 level files, all 58 script files of the computer tribes, all 22 menus, all 188 key bindings, all buttons and the six recorded demos. "Nothing makes it" below means: none of these do. One hidden tool, ["CHEAT THING"](#finished-but-nothing-opens-it), could make most of them, but nothing starts it either. The game also has a second program, `poptb.exe`, for computers without a 3D card. We did not read all of it, but its tables of animations, vehicles, buildings and spells are identical.

## The finds at a glance

| Find | State | What is missing |
| --- | --- | --- |
| [Eagle](#animals) | complete | a place in a level |
| [Bear, Buffalo, Wolf, Rabbit, Beaver](#animals) | rules complete | most pictures, a health rule |
| [New trees, landscapes, decoration](#new-looks-for-levels) | complete | one number in a level file |
| [Older Shaman, hooded medicine man](#two-other-shamans) | pictures complete | links from pictures to a person |
| [Bird airship, dragon, portals, islands, bridges](#the-old-3d-models) | models only | rules, new numbers |
| [Walls and gates](#walls-and-gates) | partial | building them, passing through, buttons |
| [Reconversion Centre](#reconversion-centre) | rules complete | model, button, texts |
| [Burn spell, Fire cloud, arrival from the sky](#spells-and-effects) | rules complete | icons, texts, something that starts them |
| [Raise and lower land by hand](#raise-and-lower-land-by-hand) | partial | the last step |
| [Second boat and second balloon](#second-boat-and-second-balloon) | complete | a button and a real difference |
| [Seven kinds of level goals](#level-goals) | rules complete | a text for the player |
| [Spies and ghosts of the computer player](#tricks-of-the-computer-player) | complete | script lines |
| [New tools for level makers](#tools-for-level-makers) | complete, one partial | use in a level |
| [Single Level menu, recorded games, warnings, Zoom to Fight](#menus-messages-and-buttons) | mixed | see there |

**Easiest to bring back:** the Eagle, the new trees and landscapes, and the free decoration. They only need an entry in a level file.

# Part 1. The big finds

## Animals

- **What it is:** Seven animals with their own rules: Bear, Buffalo, Wolf, Eagle, Rabbit, Beaver and Fish. They wander, look for water and food, graze, form herds, run away and hunt.

| | Animal | What it does | Look |
| --- | --- | --- | --- |
| ![Eagle](unused/eagle.gif) | **Eagle** | Glides and flaps over the land, rises over hills. Harms nobody | **finished 3D model with moving wings**, loaded in every mission |
| ![Bear](unused/bear.png) | **Bear** | Eats at the shore, then from trees, then **people**. Fears nothing | one front picture |
| ![Wolf](unused/wolf.png) | **Wolf** | Hunts Rabbits, Beavers and people. But it also fears people, so it runs from its prey | one front picture |
| ![Buffalo](unused/buffalo.png) | **Buffalo** | Grazes in herds of up to 51 followers | one front picture, and horns in 5 views: ![Horns of the Buffalo in five views](unused/buffalo-horns.png) |
| ![Rabbit](unused/rabbit.png) | **Rabbit** | Grazes. Runs from almost everything | one front picture |
| ![Beaver](unused/beaver.png) | **Beaver** | Eats at the shore. Does nothing with trees | one front picture |
|  | **Fish** | Only the name is a fish: it walks on land, eats from trees and drowns in water | none, a coloured square |

The wings of the Eagle move here at the speed of the original.

- **How complete:** The rules are complete. Tested: one of each lived through 3000 turns without trouble. Hungry Bears killed 9 people in 1200 turns in a forced test. Wolves killed nobody until their fear of people was set to 0; then they killed 3. Animals never die of hunger, have no young, and weapons do them no damage: Blast, Lightning, Firestorm and Volcano only throw them into the air. But they drown when they land in water or when an Earthquake sinks the ground. Without new pictures the five land animals would look like a walking wild man, because their picture numbers point to him.
- **How we know it is unused:** No level holds an animal and nothing makes one. It is no network feature either: network games skip animals while loading.
- **To bring it back:**
  1. **Eagle:** place it in a level. Nothing else is needed. Tested: a changed level file is enough even for the original.
  2. **Land animals:** draw the side and back views and the walking steps. Then decide if people may hunt them, how they die and if they have young.
  3. **Wolf:** choose between fearing people and hunting them. **Fish:** needs new rules for water.
  4. Give them sounds, names and help texts. There are none.

An animal that stands on a building plan already holds up the builders until it leaves. (Class 3, 00445940 to 00448d10, table 005a7848. Eagle: model 0, wing poses 1 to 4. Front pictures: `hspr0-0.dat` 5183, 5185, 5187, 5189, 5191; horns 4485 to 4501.)

## New looks for levels

Finished scenery that no level uses.

![Nine turning trees in three styles](unused/trees.gif)

**Three sets of trees:** flat bent trees, broad trees with thick roots, tall trees with round crowns. (Model sets 3, 4, 5.)

![Ten small views of an island in different colours](unused/landscapes.png)

**Fourteen landscapes:** ground colours, planet colours and sky. Among them pale sand, orange, yellow, turquoise and a blue-grey peak with a green shore. (Sets 0, 2, 3, 7, e, f, k, q, r, v to z. The last five are almost the same green. Set 0 has only an older sky picture, in a size the other sets do not use.) The picture shows ten of them.

![Three stone frames and three rock spires](unused/decoration.gif)

**Free decoration:** two scenery kinds that can show any 3D model, chosen by the level file. Three stone frames and three rock spires are ready and also unused. (Scenery 18 and 19; models 39 to 44.)

- **How complete:** Complete. The tree sets and the decoration were tested.
- **How we know it is unused:** The 41 level files use other tree and landscape numbers, and none has scenery 18 or 19.
- **To bring it back:** One number in the head of a level file for trees or landscape (bytes 0x61 and 0x60), or one object record for decoration. This is the cheapest item on the page.

## Two other Shamans

They move here at the speed of the original, 12 pictures per second. Only falling, striking and kicking pause at the end.

### The older Shaman

![The older Shaman walking, seen from eight sides](unused/shaman-walk.gif)

**An older Shaman** with a long braid, a headband and a staff. She stands, walks, casts in two ways, strikes with the staff, kicks, falls and flies through the air. 14 animations in 8 directions and four tribe colours, about 1437 pictures.

| Standing | Casting | Second way to cast |
| --- | --- | --- |
| ![The older Shaman: standing](unused/shaman-stand.gif) | ![The older Shaman: casting](unused/shaman-cast.gif) | ![The older Shaman: second way to cast](unused/shaman-second-cast.gif) |
| **Striking** | **Kicking** | **Gesture** |
| ![The older Shaman: striking](unused/shaman-staff.gif) | ![The older Shaman: kicking](unused/shaman-kick.gif) | ![The older Shaman: gesture](unused/shaman-gesture.gif) |
| **Falling** | **Thrown** | **Flying** |
| ![The older Shaman: falling](unused/shaman-fall.gif) | ![The older Shaman: thrown](unused/shaman-thrown.gif) | ![The older Shaman: flying](unused/shaman-fly.gif) |

### The hooded medicine man

![The hooded medicine man walking, seen from five sides](unused/medicine-man-walk.gif)

![The hooded medicine man casting, seen from five sides](unused/medicine-man-cast.gif)

**A hooded medicine man** with a brown cloak and a curved staff. When he casts, his eyes glow, lightning runs around him and he floats. He can walk, stand, crouch and cast. Pictures for fighting and falling are missing.

### The Shaman with the feather crown

![A Shaman with a feather crown walking, seen from five sides](unused/crown-walk.gif)

**A Shaman with a feather crown** and a red dress. Only 8 walking steps exist.

### All three

- **How complete:** The older Shaman is complete. The hooded man is partial. The code for resting poses and for footprints still asks for the older Shaman's picture numbers.
- **How we know it is unused:** No entry in the animation table leads to these pictures.
- **To bring it back:** Add table entries. The older Shaman could be a choice of look. The hooded man would fit a new enemy, a hero or a mission character. (`hspr0-0.dat`: older Shaman about 2411 to 4340, groups 208 to 368; hooded man 2131 to 2410; feather crown 4444 to 4483. Table 005a6858.)

## The old 3D models

One extra set of 3D models that no level loads (set 8, dated 11 August 1998; all others 7 October 1998). 123 of its 163 models are in no other set. What they show is our reading of drawn pictures; the files have no names. We drew them with the surfaces of the finished game, so the colours may differ from what was planned. The yellow numbers are the model numbers in set 8.

### Bird airship

![A big bird beats its wings and carries a boat](unused/bird-airship.gif)

A big bird carrying a boat as its basket, with flapping wings. (Models 64 to 68.) The program knows nothing about it. The game has two kinds of airship, but both look like the balloon. The movement is from the files, the speed is our choice.

### Golden dragon

![A flying dragon](unused/dragon.gif)

A dragon with a flight movement. (Models 151 to 157.) The program knows nothing about it. The movement is from the files, the speed is our choice. The surface of the dragon is lost: its number now leads to another picture with holes in it. We filled the holes.

### Portals

![Six turning portals](unused/portals.gif)

Gates of stone, rock and bone with a glowing middle. (Models 84, 100 to 129.) The program still has the scenery "Portal". It can block a cell or let people pass, but nothing opens it and there is no travel code.

### Islands and bridges

![Three islands and three bridges, turning](unused/islands-bridges.gif)

Six islands and eight long bridges. (Models 44 to 57.) The program still has the scenery "Island" and "Bridge", with their own way of drawing. Today they point to an empty model and a tree.

### Buildings

![Nine turning buildings](unused/buildings.gif)

A temple with four towers (137), a blue dome with stairs (20), a hut on stilts (133), a pyramid with a moving top (73), stacked houses (135, 158), a hut with a chimney (134) and two houses with round walls (139, 140). The program knows nothing about them.

### Other models

![Stone heads, a torch, a cloud, dead trees and a tree with fruit](unused/other-models.gif)

Stone heads (2, 3, 5, 21 to 24), a torch (138), a cloud (85), dead trees (159, 160, 163) and trees with red fruit (16 to 18). Trees 4 to 6 are named "Fruit Tree", but the ones in the game have no fruit and behave like other trees.

The walls are shown under [Walls and gates](#walls-and-gates), the boats and balloons under [Second boat and second balloon](#second-boat-and-second-balloon).

### All old models

- **How complete:** The models are complete, the rules are not. Buildings exist in blue only.
- **How we know it is unused:** The level file names its model set. The shipped ones ask for 0 (which loads 2), 2, 6 and 7. No level holds scenery 14, 15 or 16 and nothing makes one.
- **To bring it back:** Copy single models into the normal sets, which have 28 free places, and check their surfaces. As decoration this is easy. A working portal, a bridge people can cross or a flyable dragon need new rules. Set 8 cannot simply be switched on: its numbers do not match, so buildings would show wrong models.

## Walls and gates

![A wall, a round gate with a door, and two low rocks, turning](unused/walls-gate.gif)

*Wall (25), gate (27) and two low rocks with a gap (26) from the [old models](#the-old-3d-models). The scenery "Portal" asks for number 26, so in that set it would show the two rocks, not a glowing gate.*

- **What it is:** A wall built piece by piece, one cell each, and a gate for it.
- **How complete:** Partial.
  - **Wall:** costs 200 wood and takes eight times the damage of a normal building that costs the same wood. It may stand far from your village. After one piece is placed the next one is already on the pointer, so you can lay a row. It has its own drawing code. But its set-up is empty, and the function called when a wall changes is empty too. Tested: the plan is accepted, but no wall appeared in 1500 turns.
  - **Gate:** costs 500 wood and holds 4 people. The model number it asks for (6) is empty in every set, and no code opens it or lets friends through. The old set has a round gate under another number (27). Tested: building one stops the program.
- **How we know it is unused:** No button, level, gift, script or computer order asks for them. In missions 14 and 21 the player "knows" both, without effect.
- **To bring it back:** Write the set-up and the joining of pieces. Add a gate rule, models, buttons and texts. Path finding and the computer tribes must learn about walls. This is one of the bigger jobs. (Buildings 10 and 11, table 005a7228. Drawing 004741b0. Empty function 0042cfc0. Placing 004b9a20, 004aab80.)

## Reconversion Centre

- **What it is:** A school that turns trained followers back into Braves.
- **How complete:** The rules are complete. Tested: a Warrior and a Preacher went in and both came out as Braves. It costs 300 wood and no mana. Its model, ground plan, icon and texts are missing, and without a ground plan it cannot be placed.
- **How we know it is unused:** No button, level, gift, script or computer order asks for it. The player "knows" it in missions 20 and 25, without effect.
- **To bring it back:** Give it one of the old buildings above, a button and two or three texts. (Building 9.)

## Spells and effects

| What | What it does | State | To bring it back |
| --- | --- | --- | --- |
| **Burn** (spell 1) | Sets trees and scenery in one cell on fire. Does no harm to people. Costs 12000 mana, more than Blast | complete, tested. No texts, and it shows the scales of Armageddon as its icon | make it available (kind 0 to 1), add icon and texts, place gifts |
| **Arrival from the sky** (person state 37) | A person appears high in the air, falls and lands with a wave like the one of the Reincarnation Site. He has full life | complete, tested with a Brave and a Shaman. The code treats all kinds of people alike | use it for the start of a mission or for reinforcements (004df450) |
| **Fire cloud** (effect 11) | 16 sparks with smoke tails circle high above a point for 32 turns. No damage | complete, tested | start it from a spell or gift, add damage if wanted |
| **Ring shot** (shot 3) | A flying ring with a tail of turning stars | complete, tested | one number in the spell table |
| **Lightning shot** (shot 5) | A jagged bolt from the Shaman to the target | complete, tested | one number in the spell table |
| **Raise a cell** (effect 36, "Purify land") | Lifts the corners of a cell to the next step, so slopes become terraces | complete, tested. Lowering is there too, but nothing can ask for it | create it |
| **Sink a corner** (effect 6, "Flatten land") | Drops one ground corner to sea level | complete, tested | create it. Fits traps or floods |
| **Small blast** (effect 56) | A push in one cell only. Took 50 of a Warrior's 1768 life; the normal wave killed him | complete, tested | create it |
| **Fireball** (effect 68) | A tumbling fireball, 16 turns. The rocks of a Volcano use the same pictures | complete | create it |
| **Clear a cell, place a Shaman** (land tools 28, 29) | Two more tools for shaping the land before a network game | rules complete, tested. 0 uses, no icons, no texts | give them uses, icons and texts |
| **Wrath of God** | ![The words Wrath of God](unused/wrath-of-god.png) A picture of the words, and the name of effect 25 | leftover, no code at all | invent it |

- **How we know it is unused:** Burn is taken away from every tribe when a level starts (0042ca00), and no gift gives it. Nothing puts a person into state 37. The others are in no level, no spell uses them and nothing makes them. (Spell table 005a80d0.)

## Raise and lower land by hand

- **What it is:** The pointer pulls the ground up or down, for 1000 mana.
- **How complete:** Partial. The pointer tool, a test for the place, the price and an option for continuous pulling exist. The last step works out the new height and then throws it away. Tested: no ground moved.
- **How we know it is unused:** No key or button starts the tool, and the permission for it is never given.
- **To bring it back:** Bind it to the mouse, take the mana and move the ground. The code that moves the ground works in the network game, where players shape the land before the fight. (Actions 0x67 to 0x69, orders 0x63 to 0x65, test 0047bf00, price 005aa464. Working code: 00513d20.)

## Second boat and second balloon

![An open boat, a sail boat, a grey balloon and a striped balloon, turning](unused/boats-balloons.gif)

*The finished game shows both kinds alike. These older vehicles (40, 41, 37, 38) are in the [old models](#the-old-3d-models).*

- **What it is:** A second Boat House that makes "Boat 2", and a second Balloon Hut that makes "Airship 2".
- **How complete:** Complete. Tested: Braves built both houses, and both made their vehicle. But the new vehicles have the same look, life and seats as the known ones. Only the wood price differs: Boat House 1100 instead of 500, boat 600 instead of 400, Balloon Hut 800 instead of 1100, airship 1000 instead of 300.
- **How we know it is unused:** No button, level or script asks for them. The computer tribes always build the first kind.
- **To bring it back:** Give the second kind something of its own: more seats, more speed or armour. The old models hold a sail boat, a striped balloon and the bird airship. (Buildings 14 and 16, vehicles 2 and 4.)

## Level goals

- **What it is:** Extra goals inside a level. If you reach one, you get a spell or a building for the rest of that level. (A vehicle can be named as the reward too, and mission 13 does so, but nothing in the program reads it.) The finished game uses only one kind: "this tribe has no people left". Seven more exist:
  1. All enemy tribes are gone.
  2. Kill a number of enemies.
  3. Reach a number of people.
  4. Own a number of finished buildings of one kind.
  5. Build a Tower and other buildings near a given place.
  6. No enemies and no wild people are left.
  7. Defeat all enemies while none of your people ever guards, patrols or attacks. As it stands this is nearly impossible: it is already lost when your people defend themselves (tested).
- **How complete:** The rules are complete. Kinds 2 and 4 were tested: the original noticed that they were reached (kind 2 only with a goal of 0 kills), and kind 4 gave its building. The others were read. No screen tells the player about such a goal. An "Objective" message with its own icon exists, but no script sends it.
- **How we know it is unused:** All 30 level rows of `levels/levlspc2.dat` name only the first three goals of the list in `objectiv.dat`, which are of the used kind.
- **To bring it back:** Fill the three goal places of a level and send the Objective message (script command 1175). (004e5030, 004e4f40.)

## Tricks of the computer player

- **Spies on their own.** A computer tribe sends single Spies to blow up buildings, again and again. Complete, tested. No script that runs switches it on. *Needs:* script command 1041 on, attribute 23 at least 1, and Spies. (Task 13, 004c9340.) In the shipped missions Spies only do this as part of an attack group.
- **Ghost army.** A computer tribe gathers ghosts and marches them to your village. Complete, tested. No script asks for it. *Needs:* the Ghost Army spell in single player, then commands 1032 and 1075. (Task 4, 004ccb40.) Commands 1083 and 1084 can also use ghosts as guards (word 1088); not tested.
- **Defend a given cell.** Computer tribes defend themselves all the time, but only where they find an intruder. A second way in, "defend this cell", is complete, but nothing ever asks for it. (004c6680; it starts the normal defence, task 8.)
- **Defend around a marker.** The scripts of six tribes set a marker, but the program ignores it and guards the whole territory. Switching this on would change those missions. (Commands 1066 and 1067.)

## Tools for level makers

No level or script uses any of these. All are complete in the code except the sleeping head. Tested: timer, random delay, sleeping head, gift to fetch and command 1203.

| Tool | What it does | Where |
| --- | --- | --- |
| Timer | Fires every so many turns, without worship | trigger type 1 |
| Random delay | When the worship is done, a Stone Head throws a die with n sides every 4 turns and pays out when it hits. The reward is never lost while people keep praying, it only comes at a random later moment | trigger record +9 |
| Sleeping head | A Stone Head that starts switched off. **Partial:** nothing in the program can wake it, not even command 1151, which fires other heads | trigger record +35 |
| Gift to fetch | A gift floats until someone fetches it, so tribes can race for it. You send a follower with a click; walking over it is not enough | gift record +10 = 0 |
| Camera | Circle around the Shaman, turn on the spot, look at a place, open a message during a flight | commands 1133, 1134, 1152 to 1154, 1207, 1212, 1215 |
| Let the captive Shaman be reborn | Lifts the ban on her rebirth and sends her to her start place. Works only when the Prison is gone: while it stands, she stays a captive | command 1203 |
| Order a building | A computer tribe builds a given house at a given place | command 1107 |
| March | All of your people except the Shaman walk to a marker | command 1137 |

55 of the 168 script commands are in no script that runs. Most of the rest are questions about the game, settings for messages, or "off" twins of used commands.

## Menus, messages and buttons

- **Single Level menu.** A page that lists the 25 missions by name and starts one, outside the campaign. Complete, but no menu row and no code opens it. Its start function works (tested with the missions). The page itself was not seen on a screen. *Needs:* one row in the main menu, and a choice whether missions you have not reached are allowed. (Menu 15 at 005d9e78, start 004c46f0 and 00410d00.)
- **Record and play back a game.** The program can write every order and the camera to two files and play the same game again. Writing, reading and the closing message "End of game playback" exist. Only a network message can switch it on, and only a player who already has it on sends that message. *Needs:* the choices "Record" and "Playback" (both words are in the text file), and the level and the random start number in the file. (`SAVE\netpkt.rec`, `SAVE\netcam.rec`, bits 0x400000 and 0x800000 of 0089c669.)
- **56 mission messages** are ready but never sent. Examples: "The Enemy is launching an attack!", "Shaman, your population has reached its maximum.", "Your settlement is too small, Shaman. Try building some more Huts." Others are advice on boats, Guard Posts and mana, and other versions of mission stories. 22 are for the Tutorial. *Needs:* one script line each (command 1174, 1176 or 1177, table 005ae310).
- **About 15 hints** are never given, such as "You have cast this spell out of its range. Try walking closer to the target." The hint system works (00499d90). *Needs:* a check that notices each mistake.
- **Zoom to Fight** is a button that flashes during a battle and jumps from fight to fight. Leftover: only its tooltip and a full help page exist (texts 757 and 1048). *Needs:* button, picture and code.
- **Delete a saved game.** The button and its function are complete, but the row is in no menu (005d7dd0, 004c43a0). *Needs:* a place in the Load menu and an "are you sure".
- **20 tooltips for gifts of spells** say "Cannot be charged with Mana". The game shows the normal tooltip instead, which offers to charge them (texts 868 to 887, 0049e800). *Needs:* one more choice in the tooltip code.

# Part 2. Smaller leftovers

### Title picture "The Third Coming"

![Title picture: Populous, The Third Coming](unused/title.png)

Full screen picture with a hut, a fire bowl and a woman (`data/backpic.dat`, `backpal.dat`). The program never names the file. **Complete picture.**

### Older animals

![A sheep-like animal in five views](unused/sheep.png)

![The words Eat, Drink, Mate and Run](unused/sheep-words.png)

A sheep in 5 views and the words EAT, DRINK, MATE, RUN (`hfx0-0.dat` 4 to 8, 15 to 18). **Leftover.**

### Early people pictures

![Small early pictures of people, flags, sheep and a big tree](unused/early-pictures.png)

47 different small pictures: walkers, warriors with horned helmets, flags, a big tree (`hspr0-1.dat`, old format). **Leftover.**

### Rising grey figure

![A grey figure gets up from the ground, seen from five sides](unused/grey-figure.gif)

A body that gets up from the ground, 5 steps in 5 directions (`hspr0-0.dat` 1190 to 1214). **Partial.**

### Winged man

![A man with wings and a golden bar](unused/winged-man.png)

A man with wings and a golden bar (`hspr0-0.dat` 6877). The Angel of Death in the game is a 3D model. **One picture.**

### Animations nobody plays

![A Spy sits, gets up and stretches](unused/spy-rest.gif)

The Spy at rest (164; 004d73e0 picks a gesture for Brave, Warrior and Firewarrior only), a second sermon loop (96), a pointing Shaman (165). **Complete.**

### Words as pictures

![Sabotage, Disguise, Preach, Portal, In, Out](unused/pointer-words.png)

![Angel of Death, Earthquake, Flatten, Volcano, Wrath of God](unused/spell-names.png)

Moving pointers with SABOTAGE, DISGUISE, PREACH, PORTAL, IN and OUT, and names of spells. **Leftover.**

### Coloured posts

![Four posts in blue, red, yellow and green](unused/posts.png)

A post with a round top in the four tribe colours (`hfx0-0.dat` 294 to 297). **Leftover.**

### Without a picture

| What | What there is | State |
| --- | --- | --- |
| Moving lava | a half-transparent flowing layer. It is loaded and prepared, but the last drawing step is empty (`alavaa.dat`, 00472d80) | partial |
| Spinning conversion | a wild man turns on the spot, then becomes a Brave (person state 32) | complete, no start |
| Bigger huts, more mana | factors 100, 110, 120 % for the three hut sizes. Also factors for people in training, at home and at work, and amounts named `SOUL_GRAB` and `CONVERT_MANA`. Nothing reads them | numbers |
| Lines the program ignores | 12 lines of `constant.dat` have names it does not know. Two would change play: slower Firewarriors in Towers, and mana paid less often | numbers |
| Wrong number for the Balloon Hut | the 800 wood in `constant.dat` goes to the second hut (16). The normal one stays at 1100 | a slip in the original |
| Building "Ignore" | can be built, but does nothing we could find (building 12) | partial |
| Lamp | a light that can stand in the world (class 6, model 1) | complete |
| Falling spells | a spell that drops from the sky without a Shaman (004c23e0) | partial |
| Tearing down a useless Boat House | computer tribes can do this at a small pond (script attribute 44) | complete |
| Painted ground | one big picture as the ground, called "Island Level". The data file `topmap.wad` is missing | code only |
| Two spare computer scripts | `cpscr081.dat`, almost the Matak of mission 17, and `cpscr099.dat`, a simple general one. Both in older formats the game cannot read | complete scripts |
| Levels without a map | the three missions and the map of the demo: names for 28, 29, 30 ("The Journey Begins", "Eye of the Storm", "Under Fire") and 134 ("Multiple Choice"). Old `.inf` notes sort the levels into five islands with "portals" | names |
| Level editor | its button pictures, one with an animal (`edit0-0.dat`), and `editor.dat`. The editor itself is not here | leftover |
| Second opening camera | a scripted scene with two message boxes that now show wrong texts (0041bae0) | partial |
| CD music | plays tracks from a disc. The menu cannot choose it (only the [hidden list](#reachable-in-the-shipped-game) can, No. 4), and the files have no tracks | complete, no music |
| Tips window, language choice, key sets "Config 1" to "4" | texts only | leftover |

273 of the 1318 texts are used nowhere. Only eight of the 495 sounds are never played: `Snapshot`, `selectfe`, `Wdrop01` and `02` (by their names water drops), and `En_Sv_grunt01` to `04` (by their names grunts of an enemy Shaman). No code or name for rain or snow was found.

# Part 3. Hidden options and tools

## Reachable in the shipped game

Neither the manual nor the key card mentions any of this.

**Cheat mode.** In a level hold Tab and press F11. A text line opens. Type `swirl` and press Enter. Tab+F11 again switches it off.

- **Tab+F1** gives 10000 mana. **Tab+F2** makes spells free until the level ends. **Tab+F3** gives all normal spells, **Tab+F4** all buildings. **Tab+F5** charges all spells.
- **F10** hides the control panel. **F12** switches automatic quick saves. **T** plays one single step while paused.
- Hold **apostrophe** to see the life of your hurt people, **comma** for all group numbers, **O** and the arrow keys for the hidden list.

**The hidden list** has 76 options (005a8ab8). Up and Down choose, Left and Right change. The most interesting:

| No. | Option | Effect |
| ---: | --- | --- |
| **49** | **Auto Use Vehicles** | your people board free boats and balloons by themselves. Computer tribes always do |
| **48** | **Fog Of War** | fog in any level |
| **70** | Human Shaman Omnipresence | cast anywhere without a Shaman, as in mission 25 |
| 53 | Game turns per second | speed from 1 to 60, normal 12 |
| 39 | Blow Damage Off | people, buildings and vehicles take no damage |
| 38 | Auto Guarding Off | idle people do not attack by themselves |
| 29 | Computer Player Off | computer tribes stop thinking. The mission's own events (messages, timers, special wins) stop too |
| 26 | No Formations | groups walk without order |
| 14, 15 | Scroll Momentum | how softly the camera starts and stops |

23 of the 76 do nothing any more: 7, 9, 10, 19, 20, 25, 27, 28, 30, 32, 33, 40, 43, 50, 54, 55, 61 to 63, 65, 67 to 69. Among them are "Lens Flare", "Point Shadows" and "Maintain Minimum Population". Leave 44 ("Island Level") alone, its file is missing. 46 breaks the selection box.

**Without cheat mode**

- **Alt+C** saves a screenshot in the folder `SHOTS`. **Shift+Alt+C** saves one after the other until you press it again.
- **Start switches:** `-ALLRES` offers more screen sizes, `-NOCONFIG` ignores the saved settings, `-NOGAMMA` leaves the brightness alone, `-FRAMERATEMOUSE` draws the pointer with the picture.
- **Frame rate:** registry value `DrawFrameRateLimit`, 12 to 60, normal 40.

## Finished, but nothing opens it

| Tool | What it does | To bring it back |
| --- | --- | --- |
| **"CHEAT THING"** | creates any person, animal, building or thing at a point (order 0x86). Tested. Best tool for trying the finds above | a small list and a click |
| **Key editor** | a page to change 47 keys and save them (screen 11, 00488210) | a row in Options |
| **Test battle** | gives all tribes random armies and starts Armageddon (order 0x70). Tested | a menu row |
| **Pointer follows a person** | sticks to a walking person until you move the mouse quickly (action 0x18) | a key |
| **Take down a building with one key** | starts or stops it for the building under the pointer. Today you need the button in its info window. It does not ask who owns the building, so enemy buildings can be marked too (tested; action 0xb2) | a key, and a check that the building is yours |
| **Fourth camera view** | like the normal one, but the world is more curved (action 0x27) | a key |
| **Options rows** | game speed 5 to 20, simple or full sky, smooth edges. In the menu list, but on no page (004c4840) | show the rows |
| **Quiet mode** | no alerts and no hints as tabs (0x08 of `session_flags_2`) | a switch |
| **No scrolling at the screen edge** | (0x80000 of `session_flags`) | a switch |

# Part 4. Looks unused, but is not

| Thing | Where it is used |
| --- | --- |
| Ghost Army for players; land spells Hill, Valley, Rise, Dip, Trees, Wildmen; chat, alliances, `sync.log` | network games |
| Armageddon, Teleport, Bloodlust | gifts in missions 16 to 19, special spells in network games |
| Casting without a Shaman; Prison; fog of war | missions 25; 15; 9 and 18 |
| Swamp mist; rising island; statue that calls the Angel | missions 21; 10; 5 |
| Building 17, Guard Post | it is only a button; the post itself is another kind of object |
| The 15 maps from 80 to 133; model set 7; landscapes 8 and j | network games and the Tutorial |
| Texts "25 Levels", "22 awesome spells", "not available in the demo" | the demo version. This program never shows them |
| Option "Reduce Screen" | the other program, `poptb.exe`: the manual says "not in Direct3D version" |
| Three intro films, Japanese and Chinese pictures | versions for other languages |
| `trailer.tgq` | "Coming Soon" in the main menu; it advertises another game |

**Expansion disc.** "Undiscovered Worlds" has 12 missions and 12 maps for several players, see [missions](missions.md#undiscovered-worlds-and-the-demo). They use some of what is unused here:

- Model sets 3 and 5, so two of the three sets of trees. Not set 4.
- Landscapes 2, f, k and r.
- Scenery 18 and 19, the free decoration. 18 is also in level 134, the map of the demo.

It has no animals, and no scenery 14 to 16.

**Still open.** Interface pictures count as unused when no fixed number leads to them. A calculated number could have been missed.
