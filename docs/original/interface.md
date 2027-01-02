# Interface: menus, star map, HUD, input, messages, help, results, text, sound and music

How the original (`d3dpoptb.exe`) shows itself to the player and reads his input. Addresses are functions unless noted. A **frame** is one drawn picture, a **turn** is one simulation turn (12 per second). Positions are for 640 x 480 unless noted. "Text n" is entry n of the language file. Scripts, campaign rules and demo recordings are in the [missions](missions.md) document.

## How it works as a whole

1. `main_3` 004a4450 is an endless loop: count the frame, call the current screen, show the picture, wait for the frame deadline.
2. The current screen is `interface_state`: 2 game, 7 menus, 10 star map, 11 key editor (it writes `key_def.dat`; nothing in the shipped game opens it), 12 credits. Each has a phase (`interface_state_3`): 1 set up, 3 running, 5 asked to leave, 4 leaving. `set_interface_state_2_3` 00442a60 asks for another screen; the switch happens one or two frames later.
3. In the game screen, `draw_main` 004a4960 does **everything once per frame, in this order**: control panel width, message tabs, flyby, message box animation, **input** (004aa4e0), camera commands, tribe commands, then all simulation turns that are due, then the camera steps, info panels, sound, the picture and sprite animation.
4. Input becomes one of about 200 interface actions (`process_cmd` 004aab80), which mostly write one **tribe command** (`set_tribe_command`, carried out by a turn) or one **camera command** (`merge_camera_input` 00479dd0). Each has a single slot: normally the first tribe command of a turn wins and later ones are lost (see [orders](orders.md)). The few actions that change objects at once are listed below.
5. All sounds, messages, sparkles and menu effects use `cosmetic_random`, never the simulation's random number. Drawing takes some too: in each picture a spell button that charges takes one or two for its glitter (`draw_spell_button`), before the flights to the panel take theirs.

### Where the interface does touch the simulation

The simulation cannot simply be cut loose from the interface. The [state](state.md) document lists the traces that drawing and input leave in the state. These cases do more than that:

- **Rewards:** when the picture of a spell or mana reward reaches the control panel, it sets the reward's countdown to 1. So the turn of the award depends on the frame rate. The numbers are in the [spells](spells.md) document.
- **Pointing at an enemy person can change him**, see "Tooltips and info panels".
- An open info panel is a **secondary object** (class 10, model 3) in the object pool. Opening one can fail when that pool is full.
- A click on the ground creates a **marker** at once, outside a turn: secondary object class 7, model 0x3d (order, drag start, spell, inspected place).
- Guard posts are deleted at once with `delete_object`, not by a command: Shift+right click on one, or a click with the Guard Post tool on a cell that has some.
- Win and loss text, `Space` on the result and the Tutorial read interface state (world view open, tab chosen, hut panel opened, encyclopaedia closed).

## Time

| What | Rate |
| --- | --- |
| Turns | `turns_per_second` 0089d161, 12; 14 during a demo. With a computer tribe on the map a frame runs **at most one turn**; turns missed by a slow frame are lost. Without one, all missed turns run in one frame (both emulated). Game speed 00895dac (0 to 4) runs that many **extra** simulation steps per order turn |
| Frames | cap in byte 0089ce62, default **40**, registry value `DrawFrameRateLimit`, 12 to 60 |
| Frames under a limiter | 24 for bit 1 (script flyby), 20 for bit 4 (a reward is flying), 14 for bit 2 (demo); a later one in this list wins (0049cfe0) |
| `frames_last_second` 005ca850 | frames counted in the last full second. Many interface times are derived from it |
| `frame_counter` 00897981 | +1 per frame, also while paused. All HUD blinking uses its bits |

When another window is in front, a single-player game stands still: no input, turns, frames or sound (004a45ee). A box drag ends and a building in hand is dropped (00418810). Back in front it goes on by itself. This does not touch the pause: a paused game stays paused. Network games keep running.

Per **frame**, so faster at a higher frame rate: falling message tabs, info panel life, group numbers, pointer brackets (5 frames), camera easing, reward flights, wind and animal sounds. Per **turn**: the life of messages. Drag and turn speeds are per mouse pixel.

## Input

Hardware events are read once per frame through DirectInput. Keys arrive as press and release only; there is no key repeat. Mouse buttons are keys 0xf0 left, 0xf1 right, 0xf2 middle and fourth. The wheel is ignored.

A binding is 12 bytes, table 005d5de8, 188 rows, end = key 0.

| Offset | Meaning |
| --- | --- |
| 0 | key |
| 1 | u32 action |
| 5 | 1 press, 4 release, 2 while held; 8 = key is a scan code, 0x10 = a character of the keyboard layout |
| 6 | bits 0-2 needed Shift, Ctrl, Alt; bits 3-5 the same keys ignored; 0x40 any |
| 7 | 1 also valid while this network player is locked out; 2 needs cheat mode (`session_flags` bit 0x8000) |
| 8 | condition function, or the function to call for held keys |

For press and release the **first** row that fits wins, so table order is priority. For held keys every row that fits runs, and byte 6 must equal the pressed keys exactly or be 0x40. Six rows can never fire: the second Ctrl+F6, the second Ctrl+F7, the main Enter for "yes" (keypad Enter and Y work), the second Home row (same action as the first), and Esc for putting away a spell or a building.

A `character` row goes by the keyboard: 22 layouts at 005a1a80, chosen from the language of Windows (`key_layout` 0089bc6e).

**Own keys:** `key_def.dat` in the `SAVE` folder changes single actions (00488fb0), but not in cheat mode. It holds a u32 count and records of 15 bytes: u32 action, key, modifiers, 9 unused. All keys of the listed actions are removed first, then the new ones go to the **end** of the table, so an older row of the same key wins. Only actions with a text in 005d66c8 (not 0x4c) can be changed: most letter keys, groups, camera places, view and Space, but not arrows, mouse or Esc. The shipped `data/key_def.dat` has another layout and is never read.

Order in which a key is offered (004a9d90): message box (only Enter, keypad included, with any modifier) - demo (any key ends it) - locked input (Esc opens the menu, Shift+Esc breaks the lock, Space skips a flyby or leaves the result) - statistics panel (any key closes it; after a result only Space) - text entry - binding table. A mouse button (004aa1c0) is offered to: message box - demo - control panel - message tabs - network icons - binding table.

Input is locked by owner bits in 0089c6b1 (`lock_input` 004af0a0): 4 result camera, 0x10 message box, 0x20 demo, others scripts and flybys. `unlock_input(x)` frees the bits; bit 0 frees **all** owners. Locking and unlocking drop queued events and cancel the pointer tool. A request made inside an input callback is done after the whole batch of events.

### Default keys

| Key | Does |
| --- | --- |
| Up, Down, keypad 8 2 | move forward, back |
| Left, Right, keypad 7 9 | **turn** |
| Delete, Page Down, keypad 4 6 | move sideways. Ctrl or the Rotation option swaps Left/Right with Delete/Page Down (both together cancel out), not the keypad. Flip Rotation reverses turning. Shift makes moving fast. In the world view Left and Right move sideways |
| Middle mouse drag | upper 13/16 of the screen: pan 12 units per pixel; below: turn. Speed after release from option 00895dad (default 4) |
| Screen edge | outermost pixel, moves; also over the control panel |
| Z X C V, with Shift | go to, store camera place 1 to 4. Going there uses the cell centre |
| `.` / H / Backslash / Shift+Backslash / keypad 0 | go to Shaman's cell / own start cell / follow the last inspected person / follow nearest Angel / face north |
| Enter, Shift or Ctrl+Enter | world view with animation, at once |
| - and + | view: near 3, normal 0, high 2, then world view |
| Insert, Home, Page Up | tab Buildings, Spells, Followers |
| 1-6; Shift; Alt; Ctrl | pick group; store selection; also jump there; add |
| Shift+Backspace / Backspace | pick the people selected at the last order / show the last message again |
| G, D, N, B | guard Shaman, scatter, next order (end patrol), Call To Arms |
| L, Shift+L | nearby count on or off; "Stay Selected" |
| S | statistics, from turn 11 |
| Space | with a building in hand: turn it. Reward flying: skip. Result: leave. Else: go to the place where a tower last saw an enemy (kept for 96 turns) |
| P, F1 | pause, encyclopaedia |
| Esc | "no" to an open question; leaves the "ask for help" pointer; else the menu. The menu ends a drag and drops a building in hand, but keeps a chosen spell and the selection. In text entry it cancels |
| Shift+Esc or Alt+Esc | deselect all |
| F8, F9 | load, save quick game in slot 9 (after a yes/no) |
| M; Shift+- and Shift++ | chat line, network games only; game speed |
| Cheats: Tab+F11, then type `swirl` | F10 hide the control panel, comma show all group numbers, F2 to F5, F6, F7, F12, 0, 7, A, O, T, `[`, `]`, apostrophe, Print Screen, Alt+V: view, light and test tools, some without effect |

Mouse:

- Left press on an own person, then release: selects **only** him. With Ctrl he is added, or removed if he was selected. This also holds while others are selected, unless Shift or Ctrl+Alt is held.
- Left press on the ground with nobody selected can become a drag; with Ctrl the drag adds. Right press inspects.
- People selected: left release orders, Ctrl plans a further order, Alt flips "Stay Selected" for one click. Right release deselects.
- Spell in hand: left release casts if the target is allowed and she can reach it; Ctrl keeps the spell in hand. Whatever is under the pointer becomes the target, also a building, tree or vehicle, but not a guard post. If she is too far, she walks there (Alt flips "Autocast Spell"). Right release puts the spell away.
- Building in hand: left release places it; Ctrl or Alt keeps the tool. Where the preview is red because of an own plan, the click removes that plan. Right release puts the tool away.
- Shift+right release removes a building plan, guard post or swamp. Shift+left press on an own hut puts out its first resident, Shift+left release on a vehicle its first passenger.

Following a person looks at him from the front: the camera heading is his heading + or - 768 (135 degrees), whichever is nearer to the present one. If ground hides him, the present heading is tried, then headings around it in steps of 93 to both sides; the least hidden one wins (`find_follow_angle` 0041a0a0, tested again every 4 frames).

### Numbered groups

There is no group table. Each person has a byte at +0x7a: bit 7 selected, bits 1 to 6 member of group 1 to 6, bit 0 was selected at the last order. Commands 0x46 (store) and 0x47 (pick) in 0043e8e0:

- Store: selected people get the group's bit and bit 0, all others of the tribe lose the group's bit.
- Pick: members who may be selected are selected, together with all passengers of their vehicle. Without Ctrl the old selection is cleared, but only when the first such member is found. An empty group changes nothing. `Shift+Backspace` is a pick by bit 0 that adds.
- With Alt the camera goes at once to the first member in the list (not the middle of the group), even if he cannot be selected.

### Pointer tool, byte 0089c6e7 (0047a550)

0 none, 4 text entry, 7 building or guard post, 9 dragging a box, 0xc people selected, 0xd spell, 0xe raise land (editor), 0xf and 0x10 press on a person or on ground that is not yet a drag, 0x11 ask for help. Setting 0 while people are selected gives 0xc. A drag starts when the pointer leaves the person or moves more than 256 units.

Cursor picture from `point0-0.dat`: 14 arrow, 14 + number of planned orders when an order is possible, 30-33 spell (animated by frame), 13 help, 1 middle drag (28 or 29 is drawn instead, and goes with the pointer: 004adbb0 writes its place `middle_drag_x` in each frame while the button is down), 27 while Alt is held in the building phase that opens some network games. Hot spot is always the top left corner.

## Control panel

Panels and buttons are data. A panel is 62 bytes (table 005cd080, first real one at index 1), a button 66 bytes. At most 10 panels and 256 buttons are alive. Drawing goes from last created to first, so the first row of a list is **on top** and the last is the background.

| Panel | Buttons at | Area |
| --- | --- | --- |
| 1 fixed part | 005caea0 | 0,0 100 x 480 |
| 2 spells | 005cb830, network 005cbcd8 | 0,204 100 x 277 |
| 3 buildings | 005cc458 | same |
| 4 followers | 005cc6f0 | same |
| 6 network bar | 005cb558 | 99,444 106 x 32 |
| 7 editor spells | 005cc1c0 | as 2 |

| Button offset | Meaning |
| --- | --- |
| 0x00 | id; 38, 39, 40 are the tabs, 41 the portrait. Scripts highlight by this id |
| 0x04 | kind: 1 click, 2 repeats while held (from the frame after the 6th; with improved gameplay from the 6th, or a click that ends between them does nothing), 3 toggle, 5 tab, 9 end of list |
| 0x0c | start state (tab open) |
| 0x0d, 0x11, 0x15 | left click, right click, pointer over |
| 0x19, 0x1d, 0x21 | i16 pairs: drawing place, click place, size, relative to the panel |
| 0x25, 0x29 | base picture, drawing function |
| 0x2d, 0x33 | tooltip text now, and the value its refresh function restores |
| 0x2f | panel to open |
| 0x37, 0x3b | key (model, slot number), refresh function, called every frame |
| 0x3f | encyclopaedia topic |
| 0x41 | 1 only single player, 2 only network, 4 no click sound |

Rules that are easy to miss:

- A click acts on the **press**. The release only ends the held picture. For kind 2 the function runs on every frame from the 6th on, or once at release if it was shorter.
- `close_open_tab` 0044b890 looks for the open tab in the second panel, where no tabs are. So it does nothing, and `press_button` closes the old tab.
- Drawing a tab enables it again (`draw_tab_button` 004a18c0), except in the tutorial. So only there does script command 1143 keep the other two tabs closed.
- Places are stored as 16.16 parts of 640 x 480 (`v * 65536 / 640`, cut off) and turned into pixels when used: width cut off (0044a1f0), height rounded (0044a210). At 640 x 480 this moves some buttons by one pixel. X and Y stretch separately; pictures scale by **width** only.
- A window is nine 4 x 4 pieces that repeat, never stretch (`draw_window_frame`). Piece order in a table: top left, top, top right, left, middle, right, bottom left, bottom, bottom right. Picture numbers from a base b: corners b to b+3, top b+4, bottom b+5, left b+6, right b+7, middle b+8. Meters have middle 0 = none.
- Frame choice (004a1dd0): button held, else pointer over, else normal. A tool in use does not change the frame. Disabled buttons are drawn, half transparent, and show no number.

**Spell buttons.** The key is a slot, not a model. `spell_order` 004c2fe0 sorts by cost: Blast, Convert, Swarm, Invisibility, Shield, Land Bridge, Lightning, Hypnotise, Tornado, Swamp, Flatten, Earthquake, Erode, Firestorm, Angel, Volcano, then Armageddon, Bloodlust, Teleport at 999999. These are the costs of `constant.dat`; the values built into the program give another order. Slot 0 is the **bottom left** button (2,432), kept for a level's special reward; slots then run left to right and upwards, 16 at (50,212). Ghost Army has a slot in network games only (its record's second word marks spells that switch with the game mode). The state from 004c3110: 3 at least one shot, 1 known without a shot, 0 neither; then 004c31e0 gives 4 for a reward of this level that is not found yet (question mark, picture 1056), else the frame stays empty. Frame 821, over 830, held 839; if it is only a gift 510, 519, 528. Icons ready, inactive, held are in the spell record at +0x10, 0x12, 0x14. Shots: gifts are drawn first as picture 65, others 54; free places 55, held 68 (in a gift frame 66, held 67). No spell can be taken while the Shaman sits in a prison or in the world view. Right click pauses charging; Ctrl+right charges only this spell and again to restore, Shift+right sets all spells like this one.

**Building buttons.** Order: Hut 1028, Tower 1029, Warrior 1030, Temple 1032, Spy 1033, Firewarrior 1031, Boat 1034, Balloon 1035, Guard Post 1036. +9 disabled, +18 held. State 4 = question mark 1055, state 3 = blinking arrow. Right click visits the next one: first the nearest, then list order, one memory per kind.

**Follower strip.** Total, Brave, Warrior, Firewarrior, Preacher, Spy at x 0, 16, 32, 48, 64, 80. A class without people shows only an empty, half transparent frame, without icon and number (004a0510); whether its hut is known does not matter. Left **adds** one person who is not selected yet, Ctrl five, Shift all. `next_follower` 00451720 first looks within 6144 units of the camera, by the job bits 12 to 14 of `person.assignment` in the order 0, 2, 4, 3, 1, 5, 6 and the nearest inside one job, then takes the nearest anywhere. The followers tab skips the job order. Housed people count.

**Followers tab.** Rows: selected, idle, housed, busy, in boats, in balloons. A selected person is counted twice, in his task and as selected. The total row leaves out the Shaman when counting and with Shift, but a normal click can still pick her. Task codes per state are in 005a6f78, per order in 005a7db8 (`classify_follower_task`). Boat rows count boats that carry that class, not people.

**Only nearby** (L or its button, 004a1680): counts stop at 6144 units from the exact camera point, but picking measures from the middle of the camera's **cell** and always takes the Shaman (00451ac0). So a number can differ from what a click selects. The click plays cue 0x6e (on) or 0x6f (off) at once. The numbers then use the next font.

**Other parts.**

- Reward flight: opens the Spells or Buildings tab when it starts and when it arrives (mana only when it arrives). The target button pulses with HFX 1288 to 1293, one per frame. Cues: 0x70 when the reward appears over its site; spell and mana 0x71 at the start of the flight, mana arrival 0x72; building 0xcb and 0xcc at the start, 0xce while it breaks up, 0xcd for the flight. Meanwhile the game runs at 20 frames per second. The building breaks into its faces. While they leave, the drawing itself decides when each may go: at most four per frame, when the middle of the face has turned away (00473210).
- Map: left click goes to the point and repeats while held, right click opens the world view.
- Meter at the left: people against room (0041b380, 0041b330; at most 200), blinks when full: counter bits 8, 5 and 2 together. The tooltip shows both numbers minus one, for the Shaman.
- Portrait: background blinks (bit 2) while she fights (states 25 and 29), but only when her health is within 225 of the maximum. The test looks reversed; keep it in classic mode.
- Bar under the strip: mana income of the last period against the estimated need, not a stock. It is full at 1.78 times the need (need + need * 200 / 256).
- Tribe icon blinks for 40 turns after somebody of that tribe was killed by a known attacker; a new death restarts the 40. It also lights while the order under the pointer is "disguise as this tribe". During the 96 turns after a tribe's defeat its icon flickers on bit 1.

## Messages at the left edge

Tabs are 32 wide at x = 100, start at the top and fall on a pile at the bottom edge. 32 slots of 45 bytes at 00683b92, kinds at 0059caf8 (28 bytes: life, bounce, start speed, height, icon, tooltip, flags).

| Kind | Life in turns | Use |
| --- | --- | --- |
| 1, 2 | none | story, objective; one of each at a time |
| 3 | none, or set | information and hints |
| 5, 8, 9 | 500, 500, 250 | battle; at most 8 each |
| 4, 6 | 500 | spell cast on you, worship |
| 7 | 100 | jump back |

- **Life counts turns** and stops in pause. Loading a game loses all tabs (original bug, see the state document). The fall counts frames: speed grows by 0x555 (1/65536 of the height) per frame, starting between 1 and 1.5 times the kind's speed, chosen with `cosmetic_random`. A tab that lands fast bounces with bounce/256 of its speed and plays cue 0xe4; it passes the push on through tabs that touch. A new tab plays 0xe3.
- When no slot is free, the **oldest removable** one goes. When a kind is at its maximum, the oldest of that kind goes.
- A tab opens its box by itself only after it first touched the floor or another tab, one per frame, oldest first.
- Left click: read. Right click: go there; a second right click goes back. This lasts only while the camera stays there: once it is 64 units away the tab is deleted. Shift+right: delete a removable one.
- Flags: 1 removable, 8 delete now, 0x10 has text, 0x20 has a place, 0x40 right click jumps, 0x80 life may be set, 0x100 jump can be undone, 0x200 vanishes when read, 0x400 closing the box puts the camera back where it was when the message came, 0x800 a jump deletes it (with 0x100 only the way back does), 0x1000 right click also reads, 0x2000 left click also jumps, 0x4000 deleting it with Shift+right also shows its text, 0x20000 opens itself, 0x40000 and 0x80000 lying still, touching, 0x100000 box with Save and Menu.
- Fields: +0 age, +0x10 life left, +0x12 text, +0x14 and +0x16 target cell and angle, +0x18 and +0x1a camera cell and angle when it was made, +0x1c serial, +0x20 kind, +0x21 flags.
- Alerts (00431ea0) appear only for places at least 4096 units from the view (measured 2048 in front of the camera point), and not when a tab of the same sort is nearby, or when a tab of **any** alert sort was removed there in the last 200 turns (800 if the player deleted it). Tabs whose life ran out do not count.

The **message box** (0089bb81: 3 opening, 2 open, 4 closing) stops the simulation: turns pass without effect. It grows out of its tab over `frames_last_second / 5` frames, 4 to 16. Its buttons: mode 0 OK; mode 2 OK and Delete; mode 1 OK, Save, Menu. Clicking its own tab also closes it. Closing always ends the pause, even one the player set before.

Hints (00499d90) are one bit each at 0089b739 in the campaign save. There are two sorts (00499f40). Bits 0x8000 to 0x200000 and 0x8000000 are warnings about a click: a tooltip fixed to a place for 3 seconds (`show_fixed_tooltip`), shown **every time**. All others are a tab with 48 turns of life that opens by itself, **once per campaign**; only bits 0x800000 and 0x4000000 are cleared at level start. Demo, result, network and the single-level start (`game_flags` bit 1) forbid both.

## Tooltips and info panels

- One tooltip exists. Owners by priority: control panel, message tab, building tool or spell warning, status, person or thing, building, cell.
- The delay is `frames_last_second` frames, at least 12, **measured once at the first tooltip of the program run** and kept. So about one second, but it can be off for the whole session. Moving to another thing starts again; moving over empty sky keeps the old one.
- Text sits 8 right of and 20 below the pointer, centred, kept on screen. Width is chosen from 13 tries, 10 pixels apart: the one with the least unused width over all lines. Option "Scrolling": one line, waits 2 seconds, then moves 5 pixels per step.
- Showing a name for the first time also inspects the thing, like a right click (0047b1d0): it opens the **info panel** of an own thing.
- **Original bug:** for an enemy person whose byte +0xb2 is 0, this sends tribe command 0x4e, if the player is Blue. The command ends the disguise of a Spy, but is sent for every kind of person. In a Firewarrior the same byte is the reload time: it is set to 64 x tribe number. An enemy Firewarrior you point at cannot shoot for 64, 128 or 192 turns (emulated: 128 for tribe 2). For other player tribes only Spies in their colour are hit.
- A disguised enemy Spy is named with his real tribe and "Spy". Empty ground (004f1160), first match: fog 841; own plan: its name, foreign plan: nothing; reincarnation site 901 own, 918 other; burnt or wrecked ground 840. Plain ground has no name.
- Info panels: 32 records of 158 bytes at 00895fb9. Life in frames: open 3, stay 20 (16 for buildings, plans, effects), close 3. Holding the right button or pointing at it renews the stay. A new panel closes others of the same class, except working buildings and heads. Kinds: 1 plan, 2 person, 3 stone head, 4 wood, 5 training, 6 workshop, 7 other building, 8 under construction, 9 vehicle, 10 guard post, 11 enemy building in which one of your people is fighting (0040b9c0), 12 swamp, 13 vault, 14 prison.
- **Panels that open by themselves** (00509290): an own school while it trains, a stone head or Vault while own people pray there. They try again each time the object works, until a panel is free, then set `flags3` 0x800000 on the object. They stay as long as the work goes on.
- Panels act when the mouse button is **released**; the press is only swallowed (0047b460).
- People in panels are HFX 73 + person model, with colour 0x9a behind the one under the pointer and HFX 53 on top if he is selected. A free place is HFX 75, half transparent. A vehicle panel has a button to empty it (HFX 60, 61 under the pointer).

## Menus

Before a game drawn at 640 x 480 in 8-bit colour, in a game over the 3D picture. From `data\fenew`: background, palette, fade table, mixing table per set. Set 0 is the plain background of all menus, set 1 the startup page. Order: background, text shadows, title shadow, pointer glow, text, title. Shadows are masks: each mask value picks a row of the fade table for the pixel below. Shadows lean away from the pointer by 1/32 of its distance. The glow (8 pictures, 100 ms each) disappears on the first cursor key and returns when the mouse moves.

Menu records: 32 bytes at 005d9c98 (item list +8, "back" function +0xc); items are pairs (kind, descriptor), end 0x80000000. Kind 4 opens a menu (number at +0x28), kind 5 calls a function; 6 list, 9 text field, 10 choice, 11 on/off, 12 number, 13 slider. Item text at +0x24.

- Main menu (0): New Game, Tutorial, Load Game, Multiplayer, Options, Rolling Demo, Credits, Coming Soon, Quit; y 139 to 379 in steps of 30. New Game asks first (menu 2, text 519) until the tutorial was started once. Coming Soon plays `trailer.tgq`. Three minutes without mouse movement in menu 0 or 1 start the demo.
- In the game (16): Continue, Load, Save, Options, Restart Level, Quit Level, Quit Game. In the tutorial, in network games and outside campaign levels only Continue, Options, Quit Game. The game pauses, and an earlier pause survives. On the star map (21): Continue, Load, Save, Quit.
- Startup: `blogo.tgq` plays, then menu 20, the title picture (set 1), for 5 s or until a key, then the main menu. Menu 20 is first set up before the film, but set up again when the menu screen starts, so its 5 s begin after the film. Any key press or mouse button stops one film. New Game plays one intro film chosen by language, not all three.

Options (menu 13) are bits of `level_flags` 00895da8 and `level_flags_2` 00895da4, saved with defaults from table 005a9a60 in `config00.dat`:

| Option | Where | Default |
| --- | --- | --- |
| Tooltips scrolling / expanded | 0x40000 | expanded |
| Rotation with Ctrl; Flip Rotation | 0x200000; 0x80000 | off |
| Stay Selected | 0x100000, **set means off** | on |
| Autocast Spell: she walks into range **and** casts; off: she only walks | 0x20000 | on |
| Sound volume, Music volume | 00895db4, 00895db5, 0 to 127 | 127, 55 |
| Sky | 00895da4 0x8000 | on |
| Footsteps | 00895da4 0x10000, set means off | on |

Not in the table: sound quality, screen resolution, landscape detail, gamma, quick defaults, device, filtering. Five more exist in the data (turns per second, reduced screen, palette, sky detail, anti-aliasing) but are never shown. "Auto Use Vehicles" (text 46, `level_flags` 0x20) has no menu row either and is off, so the player's people never board a boat or balloon by themselves.

## Star map

- `plsdata.dat` is text, each byte coded: plain = NOT (byte XOR 1 << ((i - 3) & 7)), i = position (0049cf40). Lines: index, radius, parent, orbit radius, start angle, speed, level number. `#` starts a comment. 25 bodies: sun = level 25, planets 24, 23, 22, then five planets with moons: 21 (18, 19), 20 (16, 17), 15 (11 to 14), 10 (6 to 9), 5 (1 to 4). Body order is **not** level order.
- Bodies move by 10 x speed degrees per second, flat orbits, times are capped at 1 s per frame. Projection: x = 320 + 400 X/Z, y = 240 - 400 Y/Z. The camera stands on the line from the sun through the chosen body and slides there with growing speed. When the map opens with another body than last time it comes from high above the sun, else it is there at once. If the sun itself is chosen, the camera circles it at 5 degrees per second.
- The stone panel `plspanel.spr` is 638 x 61 at the bottom. Buttons per level: table 0059dff8, 28 bytes. A level shows only when finished or available. Left and right keys step through available levels, Enter starts, Esc opens menu 21.
- After Start the camera closes in for 30 **frames** (beginning after 200 ms, but only at the first start since the program runs), then the level loads.
- Level flags at 0089a365 + level * 0xa4: bit 0 finished, bit 2 available. Losing a campaign mission plays `pop3mask.tgq`, but leaving one by the menu does not; winning 24 plays `outro.tgq`; winning 25 goes to the credits.

## Result and credits

- Result: input is locked and the camera flies to the start cell of the decided tribe (0041b610). `Space` pauses the game and shows the statistics; Space again asks for the star map. "Press Space Bar" blinks on turn bit 2.
- Statistics: play time, texts 741 to 750 with one number each for the player, and icons of the level's rewards; those not found are question marks.
- Credits: `credits.txt`, one byte per character. A number is a heading (text 1071 + number), other lines are names. Empty lines vanish, lines with a space stay. It scrolls one pixel per 16 ms, 4 ms while Space was just pressed, repeats for ever; Esc or a mouse button ends it.

## Encyclopaedia

F1 opens it, the `?` button or its cursor asks for one thing. Topics are texts from 983 (0x3d7); 984 is home, 1057 "not discovered". Under the pointer (0045ed10): people and buildings by table (0059d7f4, 0059d814), boat 993, balloon 994, trees and logs 986, stone head 989, totem 991, obelisk 1070, water 987, reincarnation site 988, a button its own topic or 1046. Anything else keeps the last topic.

The window has three panes, inset by one frame piece: topic list top left, picture below it, text on the right at full height. The size is cut to whole pieces. Tags: `<t>` title, `<b>` bold, `<r>` new line, `<a n>` link to topic 983 + n, `<i n>` picture. One text (1029) ends with a wrong tag `<a/>`; it is ignored and the link stays open. Links test what the player knows; unknown ones open 1057, but asking about a thing on screen does not test. A new topic starts at the top. Handle height = pane x track / text height, at least both arrows. Scrolling is 7 pixels per frame while an arrow is held; the arrows sit on the moving handle, not at the ends. **Original bug:** the history holds 64 topics; pressing Back right after the 64th writes one entry past the end (00425180).

## Text and fonts

- `lang00.dat`: texts in UTF-16, one after the other, each ending in 0. The other languages in this edition are empty files. Mouse button pictures are characters: `{}` left, `|}` right.
- Font file `f00tN-0.dat` = sprite bank, picture = character - 32. Width is the picture width; line height is the height of `A`.
- Game font size depends on the screen **area**: below 640 x 480 smaller ones (0042bde0). `f00t8` is the group number font, `f00t9` the game menu font.
- Line breaking (0045ec10): break at a space, a trailing space is dropped, following spaces are eaten, a too long word is cut.
- The status line ("Paused", "Call To Arms", "Saved") is drawn by 00523200 and lives a given number of frames, usually 16. Pause has its own line behind it.

## Sound

Bank `.sdt`: count, then offsets, sample numbers start at **1**. Sample: 40-byte header (header size, data size, 16 name, u16 rate, u8 bits, u8 flags, 4, loop start, loop end). Flags: 1 stereo, 2 PCM, 4 or 0x20 MPEG layer II (the drones), 0x10 compressed (the "low" bank), 0x80 timed silence: the data size gives the length, but no data follows (0 = nothing at all). The loop end of the drones counts decoded bytes.

Cue table 005acf60, 229 rows of 12: first sample, first sample of the alternate bank, animation frame to wait for (-1 none), count, alternate count, priority, pitch change in +-%, playing now, volume, use the fight bank. A cue with sample 0 is silent; 0x62 (people selected) is one. Only the cues 0x0d, 0x0e, 0x27, 0x2b, 0x2d to 0x30 and 0x32 use the fight bank (`popfight.sf2`, else `popfightnew.sdt`).

- `play_sound(object, cue, flags)`: 1 not placed in the world, 2 loops, 4 ambience, 0x10 stop when the sprite changes, 0x800 also in pause.
- In pause nothing new starts, except with flag 0x800 or on the star map. While an object plays a cue from 0x74 up, a new one of 0x74 to 0x86 from it is ignored.
- 10 voices. The same cue does not start again within 250 ms. When full, a voice is replaced if the new one is at least as important; more copies and more distance lower importance.
- Listener: 4096 units behind the camera point. Loudness = volume x (0x9000000 - distance squared)/0x9000000, silent beyond 12288 units. The own Shaman's "yes" (0x19) is always heard, beyond the range at a quarter. Position is updated every frame. In the world view, object sounds are dropped and one wind layer plays.
- Ambience (00489770): the three strongest of five layers, weighted by the land triangles just drawn. Landscape 30 has its own four ground layers, 0xc7 to 0xca; landscape 16 only its own sea, 0xd5. Tree sounds are 0xc2 in landscape 22 and 0xc6 in 30. The layers play only with sound quality high. Single calls are drawn by lot every frame: gulls 0x50 1 in 256 over open sea (not in landscape 30), tree sounds 0x1c 1 in 128 near trees, 0x54 1 in 128 in the world view and star map.
- Battle noise, cue 0x6c (00489e50): added up once per turn from the 7th fight in the list on, each by its distance, at most 127. With up to 6 fights it is silent.
- Selecting people: one Spy cue, one Preacher cue, the Shaman, then one for the rest, each chosen by how many (1, 2, 3, more).

**Music.** At level start (0048b500): drone 2 to 5 and one of ten drum sets, by `cosmetic_random`. Drone 1 is the menu. A drum set has 3 or 4 parts: 1 when quiet (silence in all ten sets: only the drone plays), 2 with activity, 3 in battle, and every fourth time 4 if there is one. After a battle part 2 plays once, then part 1 once, before the state counts again. Music is stopped with a long fade in the world view. Mode 2 is music from the CD.
Files: `popdrones22.sdt` holds the 5 drones, 22 kHz stereo MPEG layer II (flags 0x25), up to 6 minutes each. Browsers do not play that format reliably, so convert them once to AAC or Opus. `popdrum022.sdt` to `popdrum922.sdt` are the ten drum sets, plain PCM. A part lasts 3.84 s, in set 2 7.68 s; the silence too.
