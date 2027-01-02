# Controls: camera, pointer, keys, orders, touch

What to build in TypeScript, what stays converted C, and the exact numbers. Addresses are functions or data of `d3dpoptb.exe`.

**Marks.** (run) = seen in the emulator in this work. (code) = only read in the decompiled code.
**Units.** Map: 512 per cell, 65,536 around the world. Angle: 2,048 per full turn. A **tick** is one picture of the original at its default 40 pictures per second, 25 ms. A **turn** is one step of the engine, 12 per second.

**Built:** `app/full-screen.ts` is the way into the full screen and out of it (chapter 7.1). `app/controls/controls.ts` passes the browser's mouse and keyboard on to the engine, `keys.ts` knows which key is which (chapter 5). `hands.ts` holds the movements of chapter 2, `camera.ts` shows them together with what the converted C does. Flights, following, views, scripts and the globe stay C (`app/docs/plan.md`, chapter 5). `touch.ts` turns fingers into the same clicks and keys (chapter 8). Chapter 10 lists the comparisons with the original.

## 1. The most important points

1. **The camera belongs to the game rules.** People turn toward the camera (`face_player_camera` 004eee50, `face_tribe_camera` 004eec80), level scripts read its place (script values 0x4d7 to 0x4d9), and "only nearby" counts from it. So TypeScript moves the camera with fractions, and **writes it as whole numbers into the player's tribe record before every turn**. Recordings for the judge must contain the camera of every turn, not only the orders.
2. **Almost all camera motion of the original counts pictures, not time.** Keys are adjusted for the frame rate, but gliding, flights, following, turning, shake and morphs are not. At 60 pictures per second the original itself behaves differently. We take 40 as the truth and run everything from it by time.
3. **One order per turn.** A click writes one packet. If a packet is already waiting for this turn, the click is lost without a sound (00479cf0). The turn takes the packet, and the next one carries it out, 83 to 175 ms after the click. **Improved gameplay carries it out at once,** so one order no longer pushes out the next (`app/controls/at-once.ts`, chapter 4.1).
4. **There is no double click, no key repeat and no mouse wheel in the original.** Orders and spells happen on **release**, selecting and dragging start on **press**, buttons of the control panel act on **press**.
5. **What a key or click means is decided by converted C.** Chapter 6 says what is left for TypeScript.
6. Two statements in `docs/original/interface.md` need a correction: middle drag moves 19.1 units per pixel, not 12 (2.3), and Alt + group key glides to the group, it does not jump (4.6).

## 2. Camera

State: `x`, `y` (0 to 65,535, wraps, there is no border), `angle` (0 to 2,047), view preset. In the tribe record: +0x24 x, +0x26 y, +0x32 angle. Height does not exist: the camera looks at a point on the map.

Heading 0 looks toward higher y, 512 toward higher x. Forward by v: `x += v sin(angle)`, `y += v cos(angle)`. Left by v: `x -= v cos(angle)`, `y += v sin(angle)`.

### 2.1 Order of one picture in the original

| Step | What | Function |
| --- | --- | --- |
| 1 | script flight (flyby) | 00449320 |
| 2 | input: refresh the order under the pointer, control panel, tooltip, key and button events, held keys, screen edge, middle drag, pointer tool, globe | 004aa4e0 |
| 3 | one waiting camera command and the sum of all movement bits | 0043de90, 004424b0 |
| 4 | shake on | 0047f510 |
| 5 | building preview | 004b8f50 |
| 6 | the turns that are due | 004a5590 |
| 7 | opening camera, result camera, world view, view change, forced turn, flight, script turn, following | 0041bae0, 0041b6d0, 00418950, 00417510, 00417b70, 00418270, 00417c40, 00419a90 |
| 8 | drawing; it also finds what is under the pointer | 00522570, 004673b0 |
| 9 | shake off | 0047f6d0 |

Consequences: held keys count before the turn, flights and following after it. A click uses the picture that was on screen before it.

### 2.2 Keys and screen edge

Movement is a set of bits per picture: 1 forward, 2 back, 4 left, 8 right, 16 turn left, 32 turn right, 64 fast (00479dd0).

| | Per tick | Per second |
| --- | ---: | ---: |
| Move | 192 | 7,680 = 15 cells |
| Move fast | 768 | 30,720 = 60 cells |
| Turn | 16 | 640 = 112.5 degrees |

- The original divides these by its measured frame rate and rounds down. Below 20 pictures per second the step stays at 384 (fast 1,536, turn 32), so everything gets slower. We do not copy that.
- There is **no speeding up**: full speed at once. Forward and sideways are added, so diagonal is 1.41 times faster. Opposite keys: forward wins over back, left over right, **turn right over turn left**.
- **Fast** comes from Shift with a movement key, or when **the same direction is asked twice**: by two keys (arrow and keypad), or by a key and the screen edge (run: 768 instead of 192). Turning has no fast version, but turning and Shift do not disturb each other.
- **After letting go** the speed is multiplied by k and rounded toward zero every tick. `k = clamp(option * 8 + 120, 0, 255) / 256`, option 0x895dad, default 4: **k = 0.59375**. So 192, 114, 67, 39, 23, 13, 7, 4, 2, 1: 270 more units, half a cell, in a quarter of a second (run).
- The same bits turn first and then move along the new angle.
- **Screen edge:** pointer x <= 0, x >= width - 1, y <= 0, y >= height - 1. Both axes at once are possible. It also works over the control panel, with a tool in hand and while a box is dragged. Not during middle drag and not while the encyclopaedia is open.
- Movement keys do nothing during text entry. With the original's keys they also do nothing while Q is held.
- In the world view, Left and Right move sideways instead of turning. The camera angle there is 0.

**Independent of the frame rate** (`Glide`, `Hands`):

- Key held: `step = speed per second * dt`.
- Key released: `left = rest(speed per tick, k)`, the whole-number sum above. Then per picture: `step = left * (1 - exp(-fade * dt))`, `left -= step`, with `fade = -ln(k) * 40 = 20.85` per second. This is exact for any split of the time.
- Moving and turning together: move along `angle + turn * (0.5 + tick / (2 * dt))`, with the angle before the turn. At 25 ms this is the original's "turn first". At other rates it keeps the same curve.

### 2.3 Middle mouse button

- Press at a height above 13/16 of the screen (y <= 390 of 480): **pan**. Below: **turn**. The kind stays until release.
- Pan: 12 units per pixel, and the glide of k times that runs **in the same picture**. The real figure is `12 * (1 + k)` = **19.1 units per pixel** (run). The land follows the hand: pointer right moves the view left, pointer down moves it forward. At the screen centre land moves about 1.9 times as far as the pointer sideways.
- Turn: 1 unit per pixel, really `1 + k` = 1.59. Pointer right turns right.
- Holding still stops at once. After release the last 25 ms glide on.
- A press does nothing in the world view, with Shift, Ctrl or Alt held, and on the control panel (run). Other buttons that are held do not matter: it starts beside them, and its own release ends it (run). In a browser that needs `mousedown` and `mouseup`, because there is only one `pointerdown` for all buttons together.
- **Pixels are pixels of the 640 x 480 picture.** Divide the pointer movement by (view height / 480), or a 4K screen flies four times as fast.
- **More of the world, more way:** the original counts the pixels of its own resolution, so at 800 x 600 a drag over the whole screen goes 1.25 times as far. So do our units, which are as much smaller, and we multiply by the setting Drag speed.
- **With the free camera of 2D-HD** the button turns and tilts the view wherever it goes down. "Hold the mouse wheel to: Move" on the page Controls gives it the two parts of the original there too.
- With these two parts the wheel does nothing while the button is down. It is easily turned by the finger that holds it.
- Per picture: `step = movement * 12 * (1 + k)`. For the glide use the sum of the last 25 ms, not of the last picture, because mice report less often than 144 times per second (`Glide.drag`).

### 2.4 Flights

Used by: camera places, Shaman's cell, home, tower alarm, right click on counters and messages, groups with Alt, scripts, result, opening. `request_camera_focus(point, angle or keep, at once)` 00417ca0. The same target twice changes nothing.

Plan (00417d80), done once at the start:

1. Distance decides the top speed per tick: up to 2,048 units: 256; up to 6,144: 768; up to 14,336: 1,536; beyond: 2,048. Turning: 91 per tick.
2. Speeding up takes 4 ticks: 6, 25, 65, 90 % of the top speed. Braking uses 100, 95, 85, 60, 45, 25, 12, 10, 6, 4, 2 %, each value for as many ticks as fit.
3. If the way is too short, the top speed drops in steps of 16 (turning 4).
4. The shorter of moving and turning is slowed down so that both end together.
5. At the end place and angle are set exactly.

Results: 18 to 36 ticks, 0.45 to 0.9 s, straight line, shortest way around the world. Very short ways (about 100 units) jump. **Quirk to keep:** without a turn the count for turning ends at -1, which stretches short flights (run).

**Shown:** the C flies in ticks, and the picture goes straight from one tick to the next, one tick late.

What ends a flight: moving by key or edge, and the middle button, both pan and turn. **Turning by key does not**, because the original looks at the present angle in every tick.

### 2.5 Following a person (Backslash)

`set_follow_camera_mode` 00419a60, `start_portrait_follow` 00419a20, `step_follow_camera` 00419a90. The followed person is the **portrait person**, normally the one selected or inspected last.

- **Place:** more than 2,048 units away: 2,048 per tick straight toward him. Nearer: at most 192 per tick (times game speed + 1). Below 64: exactly on him, as he is drawn between two turns. A walking person is therefore simply the centre. In the original he is, but both move unevenly: it counts pictures since the last turn, 3 or 4 of them, so a brave who walks 83 units per turn makes steps of 9 to 34 per tick (run). We draw people evenly, so while the C has the camera on him we put it on the person as we draw him. That is decided once per tick: the C is on him if it is no further from his place than his last step. The way between the two places is made up in about 0.1 s, so nothing jumps when following begins or ends. If he is moved further in a turn than anybody walks (192 per step along x or y, `movement_types`), the camera flies to him as the C does.
- **Angle,** mode 3: every 4 ticks `find_follow_angle` 0041a0a0 chooses the wished angle: his heading +768 or -768, whichever is nearer. If ground hides him there, the present angle, then angles around it in steps of 93.
- The camera turns only when it is more than 68 units (12 degrees) off. It waits 3 ticks, then turns by `34 / n` per tick with n = 7, 6, 5, 4, 3, 2, 1, 1 ... Once it is within 68 units it stops pushing, and the last speed fades by 0.72 per tick. A half turn takes about a second.
- Mode 0 no turning, 1 a fixed angle, 2 constant turning; scripts and the Angel use them.
- It ends when he dies, after 9 ticks of standing still (not when a script set flag 8), when another person is selected, when the player moves the camera, and when a tool other than "people selected" is taken. Turning by hand only switches the turning off.
- The turning is C too and is blended like a flight.

### 2.6 Views and zoom

`+` nearer, `-` higher: preset 3 (near) - 0 (normal) - 2 (high) - world view. Preset 1 exists but no key leads to it.

640 x 480 values from `vconfig0.dat` (run):

| Preset | Curvature | Scale | Pitch | Centre offset y | Horizon | Land |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 0 normal | 46,000 | 40,786 | 1932 | 16 | 195 | corners -10,-16 10,-16 16,39 -16,39 |
| 2 high | 0 | 39,250 | 1732 | 16 | 0 | round, 25 cells |
| 3 near | 58,800 | 79,186 | 1988 | 126 | 343 | round, 50 cells |
| 4 toward the globe | 0 | 17,746 | 1536 | -16 | 222 | round, 50 cells |

**2D-HD has no steps.** There `zoom.ts` goes freely from the near view to the whole world on one number, see [2d-hd.md](2d-hd.md). The engine gets the nearest preset once it rests. It also lifts the camera with the land, and tilts it over hills that would come before the eye. Both softly, because players got dizzy when it followed each hill (`CALM`). After a flight and while the player zooms it is quick, or the place that he wants would be off the screen. Who does not want that chooses the setting Camera: Original (`Controls.originalCamera`). Then 2D-HD has the views of the original, number by number, its world view, and the middle button of 2.3.

2D-HD draws the world as a ball. In the views of the original this ball gets the size that lies nearest to their curve (`CameraMan.bend`), and is flat from above as there. Places of the map are then 2 to 3 of 480 lines beside those of the classic look, and from above at most one or two.

**More of the world** (`Screen.seen`), up to 2.25 for a screen of 1920 x 1080. Beyond 2 the original has no view of its own, so it is the last one with more around it. The original has such records for each resolution, five for each, and `get_vconfig_index` 004171f0 takes those with the same size:

| Size, `seen` | Normal: curvature, scale, centre, horizon | High: scale, centre, horizon | Near: scale, centre, horizon |
| --- | --- | --- | --- |
| 640 x 480, 1 | 46,000 40,786 16 195 | 39,250 16 0 | 79,186 126 343 |
| 800 x 600, 1.25 | 46,000 35,154 -7 276 | 37,202 32 0 | 79,186 130 395 |
| 1024 x 768, 1.6 | 35,248 40,786 0 335 | 31,570 0 0 | 97,106 130 500 |
| 1280 x 1024, 2 | 35,248 40,786 -77 425 | 32,594 16 222 | 97,106 130 640 |

Pitch, the other curvatures and the way to the globe are the same in all. The engine here always uses the first line, so it and the recordings do not depend on what the player sees. `views.ts` leads from there to the line that is wanted, blended between two. The horizon counts from the middle of the picture. On its way from one view to another a camera is a mixture of their records, and gets the same mixture of the wanted ones. At rest all numbers are the original's; during a flight of 30 ticks the size is at most 1.4 % off, the middle 7 pixels and the horizon 12, because the engine counts in whole numbers (run). The high view needs land up to the upper corners. In a tall window there is not enough of it, so there `seen` is less.

- **Change of view: 30 ticks, 0.75 s, a straight blend** (run). Part = `min(1, t / 0.725)` for all fields, `min(1, (t - 0.025) / 0.725)` for the centre offset. The drawn land is round with 50 cells while it runs. Pressing again starts a new 30 ticks from the present values. The original's whole-number steps leave this line by at most 4 % of the way.
- **World view** (Enter): 30 ticks change to preset 4 while the angle turns to 0 in equal steps, then the ground bends into the globe in 15 ticks. Back: the globe opens in 15 ticks, then 30 ticks to the old preset and the old angle. Taking a tool or a drag ends at the start; a building in hand comes back afterwards. Shift+Enter or Ctrl+Enter: at once.
- Those 15 ticks come from the frame rate measured when the globe was last centred: half the ticks of a view change, at least 6. The emulator, which starts with an assumed 20 pictures per second, used 7 (run).
- On the globe: left drag turns it by `12,800 / disc radius` units per pixel (66.7 at 480 lines) and it **keeps turning** with the last speed, at most 2,048 per tick, until the next press. Keys move it as on the ground, but it stops at once when they are released (run). Left click on the map goes there. Right click: 30 ticks centring, after half of them the return to the ground begins (run). All of this happens while the original **draws** the globe (0041cee0), also the opening at the start of a level.

### 2.7 Map, scripts, start, end, shake

- **Click on the round map:** goes there **at once**, to the centre of the cell (run, one point). Cells = `trunc(pixels from the map centre * 0.83) * 128 / 100` for each axis, turned by the camera angle, plus the camera's cell. Then the original puts the pointer back on the map centre and repeats from the tick after the 6th while the button is held, with improved gameplay from the 6th. So holding works like a joystick. A browser cannot move the pointer: when the C asks for it (`move_mouse_pointer`), `controls.ts` adds the way from then on to what it tells the C, until the button comes up. So the C sees the pointer in the middle, and only movement counts. Fractions are kept (the original loses slow movement here). Our own pointer stays where it is.
- **Who watches a match** with the eyes of a player has the camera of that player, see [match.md](match.md#watching): `CameraMan.follow`. Keys, edges, drags, the wheel, fingers and both maps move nothing then, and no key changes the view.
- **Script flights** (flyby): converted C, 24 steps per second, really one every 41 ms. It measures the frame rate for 6 pictures and scales all times with it, so give it `frames_last_second` = 24 and call `step_flyby` 24 times per second. Blend its results over one step. Input is locked. Space skips to the end in 2 seconds where the level allows it.
- **Level start,** kind 1: 4 ticks, then the globe centres on the start cell and opens to the ground, input free 16 ticks later (run). Start cell and angle are in the level header. Kind 2 is the tutorial's tour.
- **Result:** input locked, a flight to the start cell of the decided tribe, input free again. The statistics follow from the interface.
- **Armageddon** turns the camera all the time by 1 to 4 units per tick, so 40 to 160 per second. The value is byte +0x88 of its object (code).
- **Shake:** Earthquake up to strength 181, Volcano up to 90, arena 16, rising island up to 32. An effect asks once per turn, and **exactly one picture** after that turn is moved (run). x and y: `random % s - s/2`, angle: `random % (s/16) - s/32`. The numbers come from the simulation's random value **without changing it**. The C does it (0047f510, 0047f6d0) in the tick after the asking turn: before that tick's turn, and back at its end. Show the offset for that tick. At 144 pictures per second these are 3 or 4 equal pictures. 

### 2.8 Proof

Our formulas against the original's own code in the emulator, in map units and angle units (512 = one cell, 2,048 = full turn). "Worst" is measured whenever our picture and one of the original's pictures fall on the same moment.

| Movement | Way | At 40, worst / end | At 60 | At 144 | The original at 60 instead of 40, end |
| --- | ---: | ---: | ---: | ---: | ---: |
| forward 0.5 s | 4,110 | 7 / 0 | 7 / 0 | 6 / 0 | 93 |
| forward 0.1 s | 1,029 | 9 / 9 | 9 / 9 | 19 / 12 | 96 |
| fast forward 1 s | 31,807 | 38 / 38 | 38 / 38 | 38 / 38 | 338 |
| left 0.5 s | 4,135 | 33 / 29 | 32 / 29 | 33 / 29 | 84 |
| diagonal 1 s | 11,164 | 98 / 98 | 98 / 98 | 98 / 98 | 150 |
| turn 0.5 s, angle | 337 | 3 / 0 | 3 / 0 | 1 / 0 | 29 |
| forward and turn 1 s | 7,923 | 37 / 37 | 37 / 37 | 37 / 37 | 565, angle 49 |
| fast forward, then back | 38,661 | 68 / 68 | 68 / 68 | 68 / 68 | 168 |
| middle drag, pan and stop | 3,690 | 12 / 11 | 58 / 54 | 33 / 29 | not measured |
| middle drag, turn, angle | 140 | 7 / 1 | 7 / 1 | 6 / 0 | not measured |
| 120 random flights | up to 32,000 | **0** | **0** | **0** | flight takes 2/3 of the time |
| following, angle, 133 ticks | | **0** | 0 on the ticks | 0 on the ticks | |

The remaining error is the original's rounding down in every step (up to 1 unit per axis and tick). It does not grow with the frame rate. The worst case is a fifth of a cell after more than 20 cells of way. At 144 and 0.1 s the press itself is 14 pictures, not exactly 0.1 s.

That was the formulas alone. What runs, against recordings of the original's whole main loop:

- **What the C moves is the same after every tick** (`node tests/original/camera.ts`): opening, script tours of missions 1 and 4, the second with changes of the zoom, 6 flights, flights broken off by keys, view changes, world view in and out, right click on the globe, following, turning, result, shake and the map edge. 16 recordings, 3,220 pictures: place, angle, all fields of the view and the globe.
- **The hands** at 40, 60 and 144 pictures per second, worst: the same as in the table, for the middle button 30 units on a way of 1,049, and 2 of 2,048 when turning. All of this is the original's rounding.
- **Slow drags** differ more, because the original rounds down in each tick: at 5 units of the mouse in a tick it turns by 5 + 2 instead of 5 + 2.97. `tests/hands.test.ts` finds 46 units on a pan of about 1,280 in half a second, and 12 of 2,048 on a turn of 80 units of the mouse. It allows 50 and 14.
- **Evenness** (`app/controls/camera.test.ts`): at 40, 60, 144 and very uneven pictures the shown speed is constant, also over the map edge, and behind a person at every game speed.

## 3. The pointer

### 3.1 What is under it

The original decides while painting from back to front: everything that is painted under the pointer replaces the result before it. **Last painted wins** (004673b0). A new renderer has no such order, so TypeScript does it in one function `pick(x, y)`:

1. Collect candidates at the pointer:

| Candidate | Hit test | Result |
| --- | --- | --- |
| Person, effect, log, gift | rectangle of the picture as drawn (width and height from the frame header, borders included), **not pixels**. Centred on the anchor, standing on it. Only with `render_flags` 0x80 and not a person in a finished tower | person, model = 0 |
| Building, tree, vehicle, head | first the box around all points of the model, then a front-facing triangle, invisible faces (mode 0) included. Only the last 3 boxes painted count, and each box once: if something covers a part of the model, the rest is no longer found | model, person = 0 |
| Land | front-facing triangle | cell and point, person = model = 0 |

2. Give each its paint bucket, as in `docs/original/drawing.md` chapter 4: people anchor depth - 300, models and land the mean of three corners, land with a building footprint + 0x100, models minus their bias.
3. The nearest bucket wins. In one bucket the one queued **first** is on top.

`app/picture/pick.ts` does this. What it has found of the land and of models it keeps while the pointer, the camera and they themselves stay, so only people and waves are looked at each time. `tests/original/pointed.py` asks the original for 400 places in each scene, half of them on people and things, and `tests/original/pointed.ts` compares: the numbers are in `picture.md`, chapter 16.

So a hill hides people behind it, and a person in front of a hut wins over the hut. Effect sprites share the slot of people: the original's name `hovered_person` means "sprite".

Then the original finishes the result (0046e250). **Keep this part in C** as `finish_pick`:

- An own person in a vehicle becomes the vehicle.
- Scenery 6/9 (part of a building) becomes the building it belongs to.
- With a person or model, the **target** cell and point are those of the object. For a building it is the point inside it, `building_inside_point`.
- The ground point and cell under the pointer are kept separately. Box corners and building places use the ground, orders and spells use the target.
- With no land and no object the flags are 0.

Over the control panel the land behind it can still be found, but orders and spells are refused through `pointer_on_hud`. Over an info panel, too, but nothing is marked there: `Input.point` writes `Pointed.panel` to `info_panel_pointed` for the picture.

**When:** the original uses the result of the last picture. We pick at the moment of the event with the event's own position, on the picture that is shown. For hovering, once per picture is enough.

**Point inside a cell:** the original interpolates on the screen triangle without perspective (00473c90). Only spells use the exact point, everything else uses the cell. Use the same formula, it is five lines.

### 3.2 Hover, mark, tooltip

- **Models blink** white and grey (0xc8), changing every 2 order turns: 167 ms. Tinted are own objects, vehicles, things without an owner, an enemy building under attack, and every model while people are selected or a spell is in hand. The own Angel never.
- **People** get four corner brackets, 6 pixels long, 2 lines thick, brightness going up and down in 12 ticks (0.3 s).
- **After a click** the target gets the thick mark for 5 ticks (125 ms), flickering every second picture, or a marker object on the ground. Cue 0x6a.
- **Tooltip:** after one second on the same thing (`frames_last_second` pictures, at least 12, measured once per program start; 43 pictures from pointing to text in the emulator). Use 1.0 s. Another thing starts again, empty sky keeps the old text. Order: message tab, building tool, status, person, model, cell. The first showing also inspects the object, which can send packet 0x4e (interface document).
- **Order picture** beside the pointer: from the order's row in table 005a7db8, blocked sign HFX 589 when `click_allowed` is 0. It animates in 1/12 s steps. The number of selected people stands next to it.

## 4. Tools and the mouse

One byte `pointer_tool` 0089c6e7, function 0047a550. Keep it in C memory, converted C reads it.

| Tool | State | Enters by |
| --- | --- | --- |
| 0 | nothing | |
| 0xf | pressed on an own person | press |
| 0x10 | pressed on ground, people are selected | press |
| 9 | dragging a box | press on ground with nobody selected; or leaving the person in 0xf; or moving **more than 256 units** on one axis in 0x10 |
| 0xc | people selected | by itself, when 0 is set and somebody is selected |
| 0xd | spell in hand | spell button |
| 7 | building or guard post in hand | building button |
| 0x11 | asks for help | `?` button |
| 4 | text entry | |

### 4.1 Mouse table

First match wins. "Ctrl+Alt" always counts like Shift for choosing orders.

| Event | When | Does | Packet |
| --- | --- | --- | --- |
| Left press | own building, no tool, Shift | first resident leaves | 0x2b |
| Left press | own person; no Shift, no Ctrl+Alt | tool 0xf, mark | |
| Left press | own person; Shift or Ctrl+Alt, nobody selected | tool 0xf | |
| Left press | ground or anything else, people selected | tool 0x10 | |
| Left press | ground, nobody selected | box starts at once, marker | |
| Left press | vehicle | nothing yet | |
| Left release | vehicle, no tool, no modifier | select its crew | 0x67 (1, vehicle) |
| Left release | own vehicle whose first passenger is not selected, Shift | one passenger leaves | 0x60 (vehicle, 0) |
| Left release | tool 0xf | select only him, unless he is selected already; Ctrl: add or remove him. Not a person in a vehicle or finished tower | 0x7b (0 or 1, person) |
| Left release | tool 9 | box, chapter 4.3 | 0x6d, Ctrl 0x79 |
| Left release | tool 0xc or 0x10 | order; Ctrl: plan one more | 0x57, 0x37 + n |
| Left release | spell in hand, in reach | cast; Ctrl keeps the spell | 0x51 |
| Left release | spell in hand, too far (test gives -2) | she walks there | 0x6e |
| Left release | building in hand | place; Ctrl or Alt keeps the tool | 0x0e, guard post 0x62 |
| Right press | no tool, on land | inspect; holding keeps the panel open | |
| Right release | Shift, own plan | remove the plan | 0x11 |
| Right release | Shift, guard post | delete it at once | |
| Right release | Shift, own swamp in this or a neighbour cell, nobody selected | remove it | 0x78 |
| Right release | spell in hand | put it away | 0x6f |
| Right release | building in hand | put it away | |
| Right release | people selected | deselect all | 0x1e |

Seen in the emulator: selecting, Ctrl adding, order to ground, hut, tree, planned order, guard, deselecting, casting near and far, turning and placing a hut. The others are read. In the building phase of some network games Alt + click raises and lowers land (packets 0x84, 0x85); not needed now.

**With improved gameplay** `deliver` calls `Game.hurryOrder` after each event of the mouse and the keys. It runs `process_tribe_cmd` and `clear_staged_packets`, and counts the selected people again: the engine counts them once in a turn, and lets go of all if there seem to be none. In a match it is `Match.give`, which also sends the order. Orders still wait for the turns in the Rolling Demo, under a menu or a message box, on the way out of a mission, and while land is shaped. A recording holds each of these calls as `hurry`, and `tests/original/replay.py` does the same in the original.

**One cast keeps the turn of the original.** A cast that is carried out in the turn in which a Blast throws the Shaman, or while she flies, saves her from the hard landing. The turn before it is too early, and after the push `spell_target_allowed` refuses the click (flags4 & 0x400). So the player clicks before the push, and the original needs a turn to carry that out. At once it would come too early: only a click within 85 ms before the push would save her, against 165 ms in the original. So `carryOut` lets the engine play two turns ahead without a trace (`comesSoon` in `bridge/ahead.ts`), and at a higher game speed as many more as it plays in that time. If she is thrown in them, it takes the order out of its place and gives it again after the next turn. What the player does in between waits behind it. If no turn comes for 12 ticks (300 ms), because the line of a match is down, the cast goes out all the same, so that the keys work again. A recording has this as calls of `clear_staged_packets` and `set_tribe_command`. In a match her voice and the button do not wait with it (`announceCast` in `bridge/match.ts`). `tests/blast.test.ts` holds the window, in a mission and in a match.

Two more things differ there. **A click counts where it began:** the person or the ground at the press stays what the engine finds, for 12 ticks (300 ms) at most and while the pointer stays within 6 units. In the original a click is lost when the camera moves on by more than 256 units of the map before the release, or when the person walks away, because it has become a box (tools 0xf and 0x10). **A box takes its people at the release:** the original only notes `camera_command` 0x6c there, and `process_video_commands` makes the order of it once the input was read. `carryOut` would find it a tick later, or a turn takes it into its queue and the next one carries it out. So `carryOut` calls `step_box_drag` itself. For the begin of a box it does the same, or a release in the same tick would overwrite the place. With people selected a press is an order until the pointer has moved by more than 256 units, and only `step_pointer_input` looks for that, once in a tick. On a slow page the release can come before it has. So `controls.ts` calls it before the release too, or the box would send the people to where it ends.

**The first 1.6 seconds of a match or mission take no box and choose nobody**, as in the original. For half a second the input is locked, and then the view comes down from the whole world. Until `world_view_step` is 0 `can_pick_people` refuses each press (`group_keys_allowed` 004fee90). Such a click sends nothing, not even an empty box. A page that comes late to a match has this time later than the others, and a slow one has it for longer.

And **every click on the world counts in the next picture,** however many come and wherever each one was. The original reads its mouse once in a tick and looks at one place in it, so a press and its release need two ticks, and the next click two more. Chapter 6 says how ours does without.

"Stay Selected" (option, on) adds bit 0x20000 to an order. Alt flips it for this click, also for "Autocast".

**Before all this,** a button event is offered to: message box, control panel, message tabs, info panels. Exception: while a box is dragged or a person is pressed, the control panel does not take the release.

**Double click:** the original has none. A plain click on a person who is already selected changes nothing: the others stay selected too.

### 4.2 What a click means as an order: stays converted C

The decision is made by four functions that are already in `engine/converted/orders`. TypeScript never repeats it.

1. `update_click_context(1)` 00437010: collects the bits about cell and object, looks which kinds of people are selected.
2. It calls `choose_context_command` 00437750: the first order in the list that one selected kind can carry out. The full table is in `docs/original/orders.md`, "Which order a click gives".
3. It calls `move_command_allowed` 004380f0: `click_allowed` 0 or 1, and `click_argument`.
4. TypeScript reads `click_choices[click_choice]`, `click_argument`, `click_allowed` for the pointer picture, and on release builds the packet:

```
command = 0x37 + staged_count            // plan: more follow (Ctrl), only while staged_count < 7
        = 0x57 + staged_count            // last one
arg1    = order | click_argument << 16
arg2    = target cell | 0x10000 | 0x20000 if people stay selected | 0x40000 if Shift
```

After a planned order call `keep_command_for_next_stage()`, `advance_staged_orders()`, `update_click_context(1)`. If the click is not allowed, nothing happens: no packet, no sound, no move instead.

Run it once per picture while people are selected, and once more at the click with the fresh pick.

### 4.3 Box

Function 00443d30, corners 004440a0, catching 004449d0.

- The first corner is the exact ground point at the press (or the person's place), and stays on the land. The second is the ground under the pointer, every picture. Without land under the pointer the last one stays.
- The box is aligned with the **camera**, not the map. Each side is cut at 10,240 units (20 cells). The C moves its corner once in a tick. The picture puts it where the pointer is now (`Picture.boxEnd`). Turning the camera while dragging turns the box around the first corner.
- Release sends start point, camera angle / 2 (10 bits), direction / 2 (10 bits) and length of the diagonal / 8 (12 bits):

```
arg1 = x | y << 16
arg2 = (angle >> 1) | (direction >> 1) << 10 | (diagonal >> 3) << 20
```

- So the engine calculates the box again from rounded values. Draw the box from the same rounded values, or a person at the edge can look caught and is not.
- **Who is caught decides C:** own people in the box who may be selected, not in a finished tower, not walking into a building; a person or vehicle in the box brings the whole crew. The old selection goes only when the first one is found. An empty box changes nothing.
- `cancel_pointer_tool` (window loses focus, menu, message box, world view) ends the box as if released.

### 4.4 Spells

- Button: tool 0xd, `selected_spell`. Not on the globe, not while the Shaman is in a prison, not after the result.
- Allowed or not: `spell_target_allowed(tribe, 1, spell, point, 0)` in C. 1 yes, -2 too far, -1 or -3 no. With a last argument of 1 it may show a hint, so use that only at the click.
- Ready: `spell_ready_state(tribe, spell)` must give 3, else hint 0x24b.
- Target: sprite under the pointer, else model (not a guard post), else ground point. `spell_would_work` can refuse or warn when nobody would be affected.

```
0x51: arg1 = cell from sky_shot_start | (spell << 11 | object number) << 16,  arg2 = x | y << 16
0x6e: arg1 = spell, + 0x80 with Autocast,                                    arg2 = x | y << 16
```

### 4.5 Buildings

- Button: tool 7, entry in `build_menu_models` (18 bytes each: model, +2 quarter turn), packet 0x7a. The turn is remembered per kind.
- Every picture: `update_placement_preview()` in C. It reads the tool, the entry, and the ground cell. It marks the ground cells in the game state and sets `session_flags` 0x200000 when blocked. A guard post preview is a real short-lived object.
- Space: quarter turn + 1, of 4. Cue 0x26. Extra keys may do the same.
- Click: blocked: tooltip at once and cue 0x25. On an own plan that is in the way: packet 0x69 removes it, the tool stays. Otherwise cue 0x24 and packet `0x0e (model | turn << 8, cell)`. With the guard post tool on a cell that has a post: the posts are deleted.
- After placing, the tool is put away. With Ctrl or Alt it stays, for guard posts too. It also stays after a blocked click and after removing something.

### 4.6 Groups

`group_key` 0047c350. No own table: bits 1 to 6 of the person's selection byte.

- Store: packet 0x46 (group). Pick: 0x47 (group, 1 = replace, 0 = add).
- With Alt the camera also glides to the first member in the list and his panel opens. This works even if he cannot be selected (code).
- Group numbers over the heads show for 6 ticks after the key, longer while it is held.
- Not while a box is dragged and not in the world view.

## 5. Every key

Events come as press and release, in order, with time. "Letter" keys follow the keyboard layout: use `event.key`. All others are places on the keyboard: use `event.code`. In the table order of the original (0x5d5de8) the first fitting row wins. Modifiers must fit exactly unless noted.

| Key | Does | Packet or function | In pause |
| --- | --- | --- | --- |
| Up, Down, keypad 8 2 | forward, back | bits 1, 2 | yes |
| Left, Right | turn; with Ctrl or option Rotation sideways, both together cancel | 16, 32 | yes |
| Delete, Page Down | sideways; with Ctrl or Rotation turn | 4, 8 | yes |
| keypad 4 6 / 7 9 | sideways / turn, never swapped | | yes |
| Shift with these | fast, not for turning | 64 | |
| Middle mouse | pan, turn | 2.3 | yes |
| Shift + Z X C V | store camera place 1 to 4, cue 0xdd | | yes |
| Z X C V | fly there, to the cell centre, with the stored angle | camera 0x16 | yes |
| `.` | Shaman's cell | camera 0x16 | yes |
| H | own start cell | camera 0x16 | no |
| Backslash, with Shift | follow the portrait person, the nearest own Angel | 2.5 | no |
| keypad 0 | face north, over a view change | 00417aa0 | yes |
| Space | first that fits: turn the building in hand; skip the reward flight; leave the result; else tower alarm place, and skip a script flight | | no |
| Enter; Shift or Ctrl | world view; at once | 00418890, 0041d4b0 | yes |
| - and + | view higher, nearer | 2.6 | no |
| Insert, Home, Page Up | tabs Buildings, Spells, Followers | any modifier | yes |
| 1 to 6 | pick the group; Ctrl adds; Alt also flies there | 0x47 | no |
| Shift + 1 to 6 | store the group | 0x46 | no |
| Shift + Backspace | add the people of the last order | 0x47 (0, 0) | no |
| Backspace | show the last message again | | yes |
| G | guard the Shaman, or stop | 0x82 | no |
| D | scatter | 0x7e | no |
| N | end guard and patrol, next order | 0x68 | no |
| B | Call To Arms, with text for 16 ticks | 0x7c | no |
| L; Shift+L | only nearby; Stay Selected | 0x5f; option | yes |
| S | statistics, from turn 11 | | yes |
| P | pause; also ends it | | yes |
| F1 | encyclopaedia | | yes |
| Esc | "no" to a question; leave the help pointer; menu. Menu ends a drag and drops a building | | yes |
| Shift+Esc, Alt+Esc | deselect all | 0x1e | no |
| Y, keypad Enter | "yes" to an open question. The main Enter would open the world view: its row comes later in the table | | yes |
| F8, F9 | load, save quick game, after a question | | yes |
| Shift + - and + | game speed 0 to 4 | 0x15 | yes |
| M | chat line, network games only | | |

**Cheats:** Tab, F5 and F11 are the browser's, so the key below Escape is the Tab of the original while it is held, and digits are F keys: with 0 the cheats go on and off (Tab+F11, without the word `swirl`), then 1 gives 10,000 mana, 2 makes spells free until the level ends, 3 gives all spells, 4 all buildings, 5 charges all spells. On a Mac the key left of 1 and the one with < and > both do it. While they are on the other keys of the original's cheats work too, with O and the arrows for the hidden list, but those on our own keys, T, 7 and 0, only with that key held. Who chooses it for something else has no cheats. A recorded game plays them again.

While input is **locked** (flights of scripts, result) only Esc, Shift+Esc and Space work. While a message box opens or is open, only Enter does something: it closes the box. Esc then opens no menu. Locking drops all held keys and waiting events, ends a drag and puts the building away. Keep the owner bits (0089c6b1) in C, because rules lock and unlock.

**The Rolling Demo** ends with any key, any mouse button and any finger that goes down, also with keys that the original's table does not have. Only F, F11 and the button of a phone switch the full screen and let it go on. F5 loads the page again.

**Own keys** (`app/controls/own-keys.ts`, at the end of the page Controls of `settings.md`). The original can change the keys of 46 actions, those with a text in `key_action_texts` 005d66c8: letters, groups, places, view, Space. Its own page for them (00488210, `interface_state` 11, action 0xb1) is a bare list on brown, and nothing in the program opens it: no key and no row of a menu. Ours has the same actions, and those that only 1.5 changes: guarding the Shaman, the pages of the panel, world view at once, following an Angel, and the speed. A click or Enter waits for the new key, with Shift, Ctrl and Alt if they are held; Esc gives up. Who heard that key before, with Shift, Ctrl and Alt held or not, gets the one that is free now. When W, A, S and D move the camera again, an action on a key that is gone gets back what it had at first, or shows no key if that is taken. The keys of the camera and of our own actions cannot be taken, nor can those of the other actions, such as Y and the arrows: the page says "Taken" and goes on waiting. While a field waits, None beside it takes the key away, with a click or with Tab and Enter. Then it is free for others. The change goes into `default_key_bindings`, which the C reads, with a scan code that no key has for none (`NO_KEY`), and the browser keeps it as `own keys`.

**Keys for the camera** (`app/controls/move-keys.ts`), at the top of the same page: forward, back, left, right and turning. W, A, S, D and the original keys have a set each. `groups.ts` says in which group of the page each key stands. The arrows stay. A place that moves the camera does nothing else, whatever letter it types: with Colemak the key for turning types F. A key that the game, a spell or anything else uses is "Taken", but for S and D: statistics and scatter go to I and R by themselves, and come back when the camera no longer needs S or D. T and F can have other keys too. The one for the full screen also counts in films and windows, so it is asked with `asksForFull` of `app/full-screen.ts`.

**The buttons at the side of a mouse** are keys: Mouse4 and Mouse5 (`app/mouse-keys.ts`), for everything on that page. In a mission the browser never goes a page back with them.

**Keys for the panel** (`app/controls/panel-keys.ts`), below them on the same page: each spell, each building and "Select Shaman". The original has none. At first only four spells have one: 7, 8, 9 and 0. A key does what a click on the button does, with its sound, also while another page of the panel is open and the button is not there. For a spell or a building it calls what `click_spell_button` and `click_building_button` call, because these want the button itself. The Shaman's key presses her portrait. So it does nothing without a shot, for a building that the player cannot build, or while the page cannot be opened (the script of the tutorial). Not while the left button is held: letting it go would cast the spell. In the original the pointer cannot be on the panel then. Those of spells and the Shaman also work with Shift, unless something else is on that. They are actions by name, like those of mods, and the browser keeps them as `mod keys`. A key of the original's actions has to be taken away there before one of these can have it, and the other way round.

### 5.0 What players know from version 1.5

The community plays with its own version 1.5 and the Matchmaker. What we know of it is in [version-1.5.md](../../docs/version-1.5.md). Its camera, views and first keys are those of the original. What it has more, for the hands:

| In 1.5 | Here |
| --- | --- |
| A key for everything, also for the camera, or none | the page Controls |
| Extra mouse buttons as keys | Mouse4 and Mouse5 |
| A key for each spell, each building and the Shaman | the page Controls, see above |
| Deselect one, deselect five | **U**, **Shift+U** |
| Alt + click on an own building: take it down, or stop that | the same in improved gameplay, with nothing in hand. And **Shift+K** for the one under the pointer, always |
| Trees in a row with Ctrl: the wood is put down before he goes to the next | the same in improved gameplay, see `remove_person_order` in `engine/orders/removal.cpp` |
| Any resolution | View, 100 % to 225 % (2.6) |
| Mouse speed | Drag speed, and Moving speed for the keys and the edge |
| All of it at once | "Play as in" at the top of the page Controls: camera and keys, and whether the wheel zooms |
| Two keys for one action | the small + on the page Controls |
| One key for several actions | with the keys of a file exactly the same, see 5.3. On the page turning and taking down can share a key with anything, for each has its moment (`Bound.when`) |
| Keys for all followers, all idle, and all of each kind | the page Controls, without keys at first |
| Turning speed, and faster with Shift | two settings |
| Key files that players give each other | the same files, 5.3 |
| A chat for the team only (K), a beacon for the ally (I) | the same keys. Beside W, A, S and D the beacon is on **O**, because I is for statistics there. See [match.md](match.md) |

**From other games,** and for both gameplays unless it says more:

- **J, the next idle Brave:** the nearest first, then all in the order of the tribe. He is chosen alone (0x7b), and the camera flies to him. The order does nothing for somebody who is chosen already, so among others he is let go first (0x2a). Idle is what the page of the followers counts as idle.
- **Shift+J, one more of them:** he joins those who are chosen (0x2a), and the camera stays. It is the one nearest to the last one, or to what the player sees if that one is no longer chosen. Fast presses of these keys and of U wait for each other, because each depends on who is chosen then (`people-keys.ts`).
- **A double click on an own person** chooses all of his kind within 12 cells of him, in improved gameplay. Those in buildings and vehicles stay where they are, so no hut loses its people. It is order 0x55 for the idle and for the busy ones, with "only nearby" (0x5f) on meanwhile. Two clicks are what the browser calls a double click. The Shaman has nobody of her kind. "Double click" on the page Controls switches it off.
- **Two taps of a group key** within 350 ms fly to its first member. The original does nothing more at the second tap.
- **A second key** is an action of its own for `OwnActions`, with " (2)" behind its name (`second.ts`). So it is kept, refused and exchanged as all others. For an action of the original it asks the condition of its row and calls `process_cmd`, as the key does.

`app/controls/people-keys.ts` has all of them. Letting go and taking down are orders of the original: 0x2a lets somebody go who is selected, and 0x40 is what the button in the info panel gives. The Shaman goes last. The crew of a vehicle goes together. In the original gameplay there is room for one order in a turn, so five people take five turns. What the player does next waits that long, or his next order would still go to them. Nothing waits while no turn comes, as in a pause.

### 5.1 Keys that move the camera

W, A, S, D, Q and E move the camera from the start. What the original has on them moves to letters that are free in its table:

| Key | Does | In the original |
| --- | --- | --- |
| W, S | forward, back | W free |
| A, D | left, right, also with Ctrl | A is a cheat |
| Q, E | turn left, right, also with Ctrl | Q stops the arrow keys, E is free |
| **I**, for information | statistics | S |
| **R**, for run | scatter | D |

- **For the engine they are the keypad** (8, 2, 4, 6, 7, 9): the same speed, fast with Shift or together with the arrow of the same direction, and they end flights. The arrows always move.
- **The switch** is `controls.originalKeys`, the setting "Move with" (`settings.md`). With it the six keys are what they were, S and D included. It acts at once.
- **With Shift, Ctrl or Alt.** The player can give the camera such a key too. A and D to move, and with Ctrl to turn, is what many know from 1.5. It does not matter which of the two goes down first: `Keys.steer` looks again at each key. While the camera has a key alone, it has it with Ctrl too. Another one, such as Ctrl+P, it can have if nothing else hears that. So with the space bar too: the one that goes on from the result of a game listens whatever is held, but is in nobody's way.
- **Who is given a key has it.** Full screen and some others allow Shift with their key, and only as long as nobody else has just that.
- **By place or by letter.** Movement, digits, function keys and `.` `\` go by the place on the keyboard. Letters, `+` and `-` go by what the key types, because on a German keyboard Z and `+` lie elsewhere. If the typed letter does nothing, the key counts as the letter that an American keyboard has there: on a French one Z lies on the place of W and moves, so the camera place of Z goes to where the American Z lies. The same rule serves Greek or Russian keyboards, also for I, R, F and T.
- **Keypad `+` and `-`** are `+` and `-` too. The original wants the row of the digits: there `=` is `+`, because it looks at the key and not at Shift. So the key of `+` stays `+` with Shift, for the game speed, also where it types `*` (German, Spanish, Italian) or `?` (Swedish) then, and `_` is `-`.
- While a text is typed all keys are letters.

### 5.2 Extras

| Extra | Rule |
| --- | --- |
| Wheel up, down | with "Zoom with the mouse wheel" on the page Controls, which is on at first and which "Play as in: Version 1.5" switches off, because the original does not know the wheel. What 1.5 itself does with it we do not know. Menus and the encyclopaedia scroll in any case. One step of `+` or `-` per 30 CSS pixels, a third of a notch of most mice (browser zoom makes notches smaller). Events less than 100 ms apart are one swipe and make one step. Until the running change is half done notches are thrown away. With Ctrl, and for a pinch on a trackpad, which arrives as the same event, the game does nothing: the browser zooms the page. Only the free camera of 2D-HD zooms with them, also while the switch is off. In a menu with a list that has more entries than it shows, one notch moves the list by one entry, as its arrows do, but not while a name is typed. A notch is the first event after a rest or one of at least 50 pixels, for zoom and slow wheels make it small. Smaller events in a row are collected: 90 pixels are one entry |
| F, or another key | the full screen, in and out (7.1), also in a film and in the Rolling Demo, which go on |
| T, for "to them", or another key | fly to the first selected person, else home. In the original only a cheat is on it, as on 7 and 0 |
| 7 8 9 0 | Firestorm, Earthquake, Tornado, Magical Shield. The player can change them, see "Keys for the panel" in 5 |

### 5.3 Key sets and the key file of 1.5

Set of keys on the page Controls changes all keys at once (`app/controls/key-sets.ts`): W A S D, the original, which 1.5 also begins with, and the letters beside W, A, S, D for spells, with or without the buttons at the side of a mouse. That last layout is the one of a 1.5 player whose file goes around.

**Own** is what the player has made himself. When a set, a file or Reset takes its place the browser keeps it, with the keys of mods, and "Own before" brings it back. In "Play as in" that is the camera and the switch of the wheel too. It keeps three, and lets go of keys from a file first, because the player has those there. With them it keeps what only that file had.

**Save and Open** use `key_def.json` of 1.5 (`app/controls/key-file.ts`). [version-1.5.md](../../docs/version-1.5.md), 3, has its format and what the code of 1.5 does with it.

- `FIRST` has the keys that 1.5 begins with. Without a file our keys go into these.
- We read versions 16 and 17 and write 17, the only one that 1.5 takes today. So a file that goes around comes out as one that works again.
- **What is in a file and not here stays in it,** such as the key for a picture of the screen. So does a key that could not be taken, until the player changes that action, or another one gets or loses the key. A file of today that nobody changes comes out byte by byte as it came in. `tests/key-file.test.ts` checks that.
- What we have and 1.5 has not stands behind it as `Stonehead`, where 1.5 does not look.
- **The file decides what a key does** (`app/controls/first-fit.ts`), as in 1.5: the first entry of the list that fits gets the press, and what acts when a key comes up is looked for then. So everything in it works: several actions on a key, an action beside the camera, more keys than the two that the page shows, F5 and F11, and the buttons that click. The engine gets a key only when the file gives it to the same action. What the file takes off a key or a button is gone there too. A change on the page goes into the file, so the same rule holds after that, and a key that would never work is refused. Reset and the sets leave the file behind.
- The page names what does nothing: what 1.5 has and we do not, keys that a browser does not have, Esc, and what stands behind something that always has the key. That never works in 1.5 either.
- Without a file the page keeps one key for one action, but for what has its moment. Saved, that stands before what always fits.
- **+ and -** have the numbers 187 and 189 wherever a keyboard has them, as Windows gives them. Those of the number pad are 107 and 109, and do the same as these here while the file has nothing on them.
- **Letters for the camera** are those on the keys. The camera goes by places, and a file by letters, so `layout.ts` asks the browser for the player's keyboard. Only Chromium tells it. Elsewhere a French or German keyboard gets Z, Q, W, A and Y of an American one.
- **A key of the camera with Ctrl** counts only with just that held, as in 1.5. Saved, each of the two keys stands there as it is and with Shift, which makes it faster, and the one alone not as "any": else 1.5 would move and turn at once. Ctrl swaps moving and turning for the actions 5 and 6, so a key with Ctrl gets 195 or 196.
- **Dismantle** is Alt and a click in the first file of 1.5, which works here anyway. A key that somebody has given it is ours for it too.
- **Mods keep their keys,** unless the set or the file wants the same one. Then the page names them.

**Any** (`ShiftFlags` 0x40): a key that works whatever is held. Only a file brings it, and the order in its list decides who comes first.

**Tab** can only come from a file too. In the original it is for cheats, and on the page it leads on.

## 6. Where C ends and TypeScript begins

Rule: C decides **what happens**, also what a key, a click or a held button means. TypeScript says where the pointer is, what is under it, and which key or button changed. It never writes into people, buildings or cells.

`handle_input` 004aa4e0 is converted with all it needs: the key table and its conditions, the control panel, tooltips, message tabs, info panels, pointer tools, middle drag, screen edge, the globe, the encyclopaedia and the menu over the game. `tests/original/input.py` compares it with the original.

| TypeScript calls (`bridge/game.ts`) | When | With |
| --- | --- | --- |
| `point(pointed)` | before each tick, with the place of the first click that waits, else that of the pointer. `aim(pointed)` in the same tick before a click somewhere else | place in pixels of 640 x 480; ground, person and thing from the picture; entry of an info panel, link, window button or menu row from the interface |
| `key(code, down)` | inside `controls` of `tick` | scan code. For keys that go by letter, such as Z and Y, `key_layout` chooses the original's table of the player's keyboard |
| `mouse(button, down)` | the same | 0xf0 left, 0xf1 right, 0xf2 middle |
| `pressButton(id)` | any time, happens in the next tick | a button of the control panel, for touch or a mod |

- **Locked input:** when the engine locks the input in a tick, or a key closes the menu, `key` and `mouse` ignore what still waits, as the original does. `pressButton` does nothing while the input is locked, the menu is open or the panel is hidden, like a click there. With the help pointer, the encyclopaedia or the statistics open it is not the same as a click: a click shows the help page of the button, or closes the statistics. There touch uses `point` and `mouse`.
- **Menu:** the game or the menu gets all keys and clicks of a tick, whichever was open when the tick began.
- **What is under the pointer** comes from `Picture.pick`, and `Interface.under` adds what the interface knows: entries of info panels, links, rows of menus, and the place in the engine's screen of what stands elsewhere on ours, such as the message box on wide screens.
- **Place on the engine's screen:** units from the top left. The last pixels are only sent where our own screen ends, or the C would scroll. In the world view the way of the pointer counts from the middle of the window.
- **Clicks** are picked at once, on the picture that the player sees, and wait with their place for the next tick. With improved gameplay that tick does not wait for its time: it runs whole for the next picture (`Controls.hurries`, `plan.md` 5). No more than one tick is ahead, and none under a menu or a message box. After a press on the interface none comes early until a picture has shown it, or a quick tap would never show the button down.
- **Several clicks at once:** the C looks at the place at the start of a tick, for example to choose the order. With improved gameplay `deliver` repeats just that for each further click on the world (`Game.aim`: `point`, `step_click_context`, `update_placement_preview`), and gives it to the C in the same tick. Clicks that come while a tick is ahead already need none: `Controls.hear` gives them to the C between two ticks, once per picture. Nothing is counted there, so the game is no faster. Keys keep their order between the clicks. Shift, Ctrl, Alt and the keys that move the camera go the same way as the clicks. A recording holds what `hear` does before the next tick.
- **After a button of the control panel:** the C works out the order of a click before it looks where the panel is, and refuses it if the last tick had the pointer there, also for the key of a tab. So with improved gameplay a click on the world says so (`onWorld` of `Pointed`), and counts right after such a key or click.
- **What still takes a tick for each step:** all clicks with original gameplay. Clicks on the interface, because the button has to show, and because the control panel changes with the ticks. Menus, message boxes, the statistics, the world view, typed names, the middle button, and clicks while land is shaped. Between two ticks also keys that do something, and our own, because a flight or a menu needs the rest of a tick; the clicks behind them wait too. A click after a key that has begun a flight waits for the tick after it, or it would wipe the flight out.
- **There** what goes down stays down for one tick at least: a tap on a trackpad, or a page that draws slowly, brings press and release at once, and then the C would draw its box from where the last one began. Clicks at another place wait for the tick after it. In a menu the release can need two or three. The C looks for nothing under the pointer until it has moved after the last key (0x20 of `menu_flags`), and a click while a name is typed only ends the typing: the place that was clicked gets its turn in the next tick, if the button is still down. So the release waits for both.
- **Focus lost:** as in the original's main loop (004a4450): `cancel_pointer_tool` ends a box as if released and puts a building away, then `forget_input` drops all keys, buttons and what waits. A release for each button would be wrong: with people selected it would be an order. The original then stands still, without turns, pictures or sound, until its window is in front again; a network game goes on. `controls.away` says so. `main.tsx` stops the time of the game, and the sound has to be silent as long.
- **Command** on a Mac is Ctrl. While it is held no key comes up any more, so all others are released.
- **The player's own hands** on the camera (chapter 2) go in through hooks on `step_camera_input`, `move_camera_forward`, `move_camera_sideways` and `turn_camera` (`plan.md` 5).
- **The map** moves the pointer to its middle after a click (`move_mouse_pointer`), so holding the button stops there. How a held button goes on from there is in 2.7.

| Part | Holds |
| --- | --- |
| `camera.ts` | chapter 2: hands, blending |
| `keys.ts` | scan codes for the browser's keys, and the switch of 5.1 |
| `controls.ts` | mouse and keyboard, waiting clicks, extras |
| `touch.ts`, `hold.ts`, `pinch.ts`, `typing.ts` | chapter 8 |

**Mods** hook the functions of the original by name, for example `process_cmd` for every action, `match_key_binding` for keys and `choose_context_command` for what a click means. The pointer picture then follows by itself.

### 6.7 Tests worth keeping

1. `camera.ts` against small recordings of the original (keys, drag, 20 flights, following) at 40, 60, 144 and uneven pictures.
2. What the browser reports and what the engine hears of it: `controls.test.ts`. What the engine makes of it needs the original: chapter 10.
3. Box: drawn corners equal to the corners C calculates from the packet.

## 7. Browser details

- Fullscreen: the screen edge works as in the original. With several monitors the pointer leaves the edge, which **pointer lock** with our own cursor would stop; not built. The map joystick (2.7) would then work exactly, too.
- In a window: the outermost 6 CSS pixels scroll, because the pointer does not stop at the last one, and it ends when the pointer leaves the page. The tutorial tells the player to do it, so it is on. The setting "Edge scrolling" also has only in the full screen, and never.
- Release outside the window: `mouseup` comes to the window by itself, touch needs pointer capture on press. Lost capture, `blur` or a hidden page ends a drag as if released and puts the building away, as the original does when it loses the window.
- Buttons, links and fields of the page keep their clicks and keys, and without a mission Tab goes through them.
- The browser does not get the context menu, middle-click scrolling, Tab in a mission, and the keys of the game. Together with Ctrl or Alt it keeps all but those that mean something there: movement, 1 to 6, Enter, Esc. F5, F11 and F12 are always the browser's.
- **Ctrl+W closes the browser tab and cannot be stopped in a window.** Ctrl is a normal key here (plan orders, add people), and W moves. So the page asks before it closes while a key of the game is down (`beforeunload`). `Keyboard Lock` in fullscreen, which only Chromium has, would stop it; not built. Ctrl + 1 to 6 changes the tab in some browsers for the same reason.
- On a Mac, Ctrl+click is a right click. Cmd counts as Ctrl.
- Alt alone opens the browser menu on Windows, so its release is ours.
- AltGr arrives as Ctrl+Alt, in the original too, and gives the order to guard.
- Use events between two pictures (`getCoalescedEvents`) only for the drag distance, not for picks.

### 7.1 Full screen

`app/full-screen.ts` is the only place that asks the browser for it. The key, the button, the first tap and the setting call it. Nobody keeps the state: Esc, F11 or a gesture of the phone can end it at any time, so the button, the setting and the edge scrolling ask the browser each time (`isFull`).

- **F** toggles it everywhere: in menus, on the star map, in a mission, in the encyclopaedia, during films and while the input is locked. Neither the engine nor a film hear of the key. It goes by the rule of 5.1, so it is the same key on German, French and Russian keyboards. With Ctrl, Alt or Command it belongs to the browser, and while a text is typed it is a letter. On Colemak the letter F lies on the place of E and turns the view, so there F works only with the original keys; the button and the row always do.
- **The button** stands in the upper right corner of all menus before a game, beside the title, where the original has nothing. For a mouse it is 32 units with only the corners of a screen; under the pointer the words Full Screen (F) light up beside them, which also tells of the key. While they show they belong to the button. Only the left button presses it. For fingers it is 44 CSS pixels high and has the words. A page that has moved up shows only the corners, because its rows pass there. In a mission and on the star map only players with fingers have it, beside the button of the menu (chapter 8), with the same corners. It is gone while the page is full, on the home screen, and where the browser cannot do it.
- **The first tap on the title page of a phone** fills the screen by itself. That tap means nothing but "go on", the bars of the browser take up to a third of a phone that lies on its side, and the picture needs all of it. A phone is what has a shorter side of less than 600 CSS pixels. It happens once in a visit, until the tab closes, so a player who has left the full screen stays outside.
- **With it** the page asks for Esc (`navigator.keyboard.lock`, only Chromium), so that Esc still opens the menu; there a long press leaves. It also asks for landscape (`screen.orientation.lock`), which works on Android.
- **F11:** the browser does not let a page end what its own key has begun. F then asks for the page's own full screen and back.
- **An iPhone** has no full screen for pages. Its button says how to put the game on the home screen, until the next tap. The row of the options is not there. `public/manifest.webmanifest` makes that a program that starts full and lies on its side. Its icon is our own drawing.

## 8. Touch

Everything ends in the clicks, keys and movements of chapters 2 to 6, so the engine never hears the difference. `touch.ts` holds the gestures, `hold.ts` how the land sticks to the fingers, `pinch.ts` the zoom, `typing.ts` the keyboard on the glass. Lengths are CSS pixels.

| Gesture | Does | Same as |
| --- | --- | --- |
| **Tap** | select a person, give the order, press a button | left click |
| **One finger moves** on the land | look around. The land sticks to the finger and glides on like after a drag | middle drag |
| **Two fingers**: together or apart, turn, move | zoom, turn, look around, all at once | wheel, Q and E |
| **A finger rests** 0.35 s | inspect, for as long as it stays. On a button of the panel or a message tab: what the right button does there | right button |
| **Rests, then moves** | box, from where the finger went down | left drag |
| **Two fingers tap** | put away spell or building, deselect | right click |
| **Tap while the input is locked,** or on the land and the statistics after the end of a mission | on with the tour, the flight or the result | Space |

**With a spell or building in hand** one finger aims: it moves the target or the building, and **letting go casts or places**. What is in hand rises up to 44 pixels above the finger as soon as that moves, so it can be seen; a tap without a movement means its own place. A tap of another finger turns the building. Back on the control panel the finger puts it away. Two fingers that come together look around as always. The finger can also go straight from the button to the land. A building stays where the last finger has left it; the first time it stands in the middle of the view.

**Buttons.** They show at the right edge, only for a player with fingers and only while they do something. The pictures are the original's, except the corners for the full screen.

| Button | Is | Shows |
| --- | --- | --- |
| Menu | Esc. A finger that rests on it: the statistics | in a mission and on the star map |
| Chat | M | in a match, but not for who watches |
| Full screen | see 7.1 | if the browser can and does not yet, before a game too |
| Put away | right click | something is in hand, also the question mark, people are selected, or the world view is open |
| Turn | Space | a building is in hand |
| Add | Ctrl: add people, plan one more order, keep the tool | something is in hand, or people are selected |
| Guard | Ctrl + Alt | people are selected |

Add and Guard count for the next tap, and Turn works in between. Held by another finger they count for as long as that stays.

- **On the control panel, in menus and on pages** a button counts when the finger comes up, unlike with the mouse. So a finger that has hit the wrong one slides to the right one, which lights up. The arrows and the handle of a page follow the finger at once, and the text of the encyclopaedia moves with a finger on it.
- **All people of a kind:** rest on their button. That is Shift with a click. After Add a tap takes five.
- **Finger sized.** A button is hit from 14 pixels around, without changing its look; the nearest one counts, and land beside the panel stays land. A person is hit from 22 pixels around if the finger is on nothing but land: one's own while nobody is selected, enemies once somebody is. Otherwise an order beside one's own people would select one of them.
- **The land sticks** to the finger as a point of the map with its height: `hold.ts` asks where that height is under the finger and moves the camera by the difference, whatever the slope. A finger in the sky holds the first land below it. Two fingers turn the view after 8 degrees, so that a pinch does not turn it by accident, and the land turns around the point between them.
- **Zoom** goes smoothly from near over normal to high with the original's own blend for flights (0041c700). Twice the way between the fingers is one view. Let go it goes on to the nearest view in 8 ticks. Together beyond the high view opens the world view, apart closes it. In 2D-HD the same fingers go on to the whole world without a step.
- **World view:** one finger is the left mouse button. In 2D-HD it holds the ball, and a tap flies there.
- **Without a finger there is no pointer:** nothing blinks, no edge scrolls, no arrow shows. In menus the last row stays lit.
- **When a script, a message box or the menu takes the camera,** the fingers let the land go, as with a held mouse button. Until they are up they do nothing more. A pinch still ends in one of the views, but gives way at once if the engine sets one, as the Armageddon does.
- **Three fingers tap:** only the performance display.
- **Typing:** names of saved games open the keyboard of the device. A first touch may need a second one on an iPhone, because Safari shows it only in the moment of a touch.
- **The page** never scrolls, zooms, marks text or opens a menu. `manifest.webmanifest` lets it stand on the home screen, without the bars of the browser.
- **The mouse** goes on working at any time. The device used last decides whether the buttons show and how large the panel is. The page only changes once nothing is on the glass: the first tap after the mouse still counts on the page that the player has touched.
- **A pen is a finger where the browser makes touches of it,** as on phones and tablets: a click only comes there when the pen leaves the glass, so as a mouse it could not drag or type. Elsewhere it is a mouse. `touch.ts` learns it from the pen's first touch. Until then a pen that hovers is a mouse, and one that comes down without hovering goes on as what was used last: a finger after fingers, or on a device made for them.

### 8.1 Small windows

The original needs 480 rows. On a phone with the bars of its browser that is half a CSS pixel for each, and a spell button is 16 wide. The world stays like this, because it shows what the original shows. **What a mission has over the world is larger** (`Screen.zoom`, `app/screen.ts`): control panel, message tabs and box, tooltips, info panels, lines of text. They get a screen of their own with fewer units and are laid out as always.

- A unit of the panel is 1 CSS pixel, or as much as fits. "Size of buttons" of the settings changes this and the 0.7 below.
- **If the whole panel would be smaller than 0.7,** its lower part, with spells, buildings and followers, stands beside the upper one, as long as both take no more than a third of the window. Then it needs 277 rows instead of 480. Nothing scrolls, so every button is always one tap away, and the picture is the original's in two pieces. A wide, low window has the room.
- The message box takes the same size if it fits, else less.
- **A page** is a menu, before a game, over it or over the star map, the encyclopaedia or the statistics. A unit of it is 1 CSS pixel if it would be smaller than 0.7 (`pageOf`), or as much as the width allows. It is higher than the window then and moves under the finger; two arrows at the right edge show that there is more and move it too. A row is 30 CSS pixels high instead of 15. A new page begins at its top, the menu over a game in its middle, where its rows are. In the encyclopaedia the page moves first, and at its end the text goes on.
- **A name that is typed** moves up to a tenth of the window, or upright to two fifths, because the keyboard on the glass covers what is below.
- **Star map:** its panel is as large as a page, and the nearest level within 14 pixels counts. Space stays as it is.
- **Notch and round corners:** the land goes on below them, the panel and the buttons keep away.

| Window | Unit of the world | Unit of the panel | Columns | Panel takes |
| --- | ---: | ---: | ---: | ---: |
| 757 x 248, phone with bars | 0.52 | 0.90 | 2 | 24 % |
| 780 x 360, the same in full screen | 0.75 | 0.75 | 1 | 10 % |
| 844 x 390 | 0.81 | 0.81 | 1 | 10 % |
| 844 x 390, buttons of 150 % | 0.81 | 1.41 | 2 | 33 % |
| 390 x 844, upright | 0.61 | 1 | 1 | 26 % |
| 1180 x 820, tablet | 1.71 | 1.71 | 1 | 14 % |

Without fingers a small window looks as before.

## 9. Decided

- W, A, S, D move the camera from the start, Q and E turn it. A switch brings back the original keys (5.1).
- One order per turn (83 ms) with original gameplay, and no double click in the original one. With improved gameplay each click is an order at once (4.1).
- The edge of the screen scrolls in a window too. A setting changes it (7).

## 10. What was checked, and how

| Comparison | Checks |
| --- | --- |
| `python tests/original/clicks.py .tools/game` | 44 clicks, drags and keys, one by one: select, add, box, orders to ground, hut and tree, planned order, guard, groups, plan placed and removed, Blast near and far, panel, map, statistics. The original and our page get the same, and after each of about 500 ticks all data are the same, orders that wait included. It prints the orders |
| `python tests/original/input.py .tools/game --page new` | the same with random hands. `--page original` with the switch of 5.1 |
| `node --test` | places and order of clicks, keyboards of other countries, lost focus, drags, wheel, edges (`app/controls/controls.test.ts`); keys and drags at 40, 60 and 144 pictures per second through the real engine, against the original's own code (`tests/hands.test.ts`) |
| `node tests/page/page-hands.ts` | a real browser with mouse and keyboard: message, select, box, walk, build, cast, menu, train. With `--touch` the same with several real fingers, also turning, zooming and the world view |
| `app/controls/touch.test.ts` | a tap, a box and the other gestures against what the mouse gives the engine |
| `tests/fingers.test.ts` | mission 1 through the real engine, once with the mouse and once with fingers: select, add, walk, let go, box, hut, Blast. The orders are the same, number by number |
| `node tests/page/fingers-page.ts 757 248` | a real browser with nothing but fingers, at any size: title page, options, star map, saving with a typed name, mission, statistics, encyclopaedia, menu, the end of a mission, loading, and back to the main menu. With `--pen` all touches say that they come from a pen |
| `app/full-screen.test.ts`, `tests/full-screen.test.ts` | who is offered the full screen, what the browser is asked for, and that the button covers nothing of the original at eleven sizes from 320 x 568 to 32:9 |
| `node tests/page/full-screen.ts` | a real browser: F on every screen and in a film, the button, the setting, Esc; a phone with fingers; an iPhone, by taking the full screen away from Chromium |
| `python tests/original/camera.py`, `node tests/original/camera.ts` | chapter 2 |

What is under the pointer is given in the first two; `tests/original/pointed.py` compares that.

**Not tried:** a real pen, the swamp click, a real keyboard that is not American, a Mac, Firefox and Safari, a real iPhone, the page on a real home screen, and fingers on a real phone or tablet.
