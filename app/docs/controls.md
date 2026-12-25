# Controls: camera, pointer, keys, orders, touch

What to build in TypeScript, what stays converted C, and the exact numbers. Addresses are functions or data of `d3dpoptb.exe`.

**Marks.** (run) = seen in the emulator in this work. (code) = only read in the decompiled code.
**Units.** Map: 512 per cell, 65,536 around the world. Angle: 2,048 per full turn. A **tick** is one picture of the original at its default 40 pictures per second, 25 ms. A **turn** is one step of the rules, 12 per second.

**Built:** `app/controls/hands.ts` holds the keys, the screen edge and the middle button of chapter 2, `camera.ts` shows them together with what the converted C does. Flights, following, views, scripts and the globe stay C (`app/docs/plan.md`, chapter 5). `judge/camera.py` records the original, `node judge/camera.ts` compares.

## 1. The most important points

1. **The camera belongs to the game rules.** People turn toward the camera (`face_player_camera` 004eee50, `face_tribe_camera` 004eec80), level scripts read its place (script values 0x4d7 to 0x4d9), and "only nearby" counts from it. So TypeScript moves the camera with fractions, and **writes it as whole numbers into the player's tribe record before every turn**. Recordings for the judge must contain the camera of every turn, not only the orders.
2. **Almost all camera motion of the original counts pictures, not time.** Keys are adjusted for the frame rate, but gliding, flights, following, turning, shake and morphs are not. At 60 pictures per second the original itself behaves differently. We take 40 as the truth and run everything from it by time.
3. **One order per turn.** A click writes one packet. If a packet is already waiting for this turn, the click is lost without a sound (00479cf0).
4. **There is no double click, no key repeat and no mouse wheel in the original.** Orders and spells happen on **release**, selecting and dragging start on **press**, buttons of the control panel act on **press**.
5. **Several rule functions behind the controls are not converted yet**, among them the box selection itself. Chapter 6 lists them.
6. Two statements in `original/docs/interface.md` need a correction: middle drag moves 19.1 units per pixel, not 12 (2.3), and Alt + group key glides to the group, it does not jump (4.6).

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
- Movement keys do nothing during text entry, and while the key Q is held (a leftover; drop it, Q becomes an extra key).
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

- **Change of view: 30 ticks, 0.75 s, a straight blend** (run). Part = `min(1, t / 0.725)` for all fields, `min(1, (t - 0.025) / 0.725)` for the centre offset. The drawn land is round with 50 cells while it runs. Pressing again starts a new 30 ticks from the present values. The original's whole-number steps leave this line by at most 4 % of the way.
- **World view** (Enter): 30 ticks change to preset 4 while the angle turns to 0 in equal steps, then the ground bends into the globe in 15 ticks. Back: the globe opens in 15 ticks, then 30 ticks to the old preset and the old angle. Taking a tool or a drag ends at the start; a building in hand comes back afterwards. Shift+Enter or Ctrl+Enter: at once.
- Those 15 ticks come from the frame rate measured when the globe was last centred: half the ticks of a view change, at least 6. The emulator, which starts with an assumed 20 pictures per second, used 7 (run).
- On the globe: left drag turns it by `12,800 / disc radius` units per pixel (66.7 at 480 lines) and it **keeps turning** with the last speed, at most 2,048 per tick, until the next press. Keys move it as on the ground, but it stops at once when they are released (run). Left click on the map goes there. Right click: 30 ticks centring, after half of them the return to the ground begins (run). All of this happens while the original **draws** the globe (0041cee0), also the opening at the start of a level.

### 2.7 Map, scripts, start, end, shake

- **Click on the round map:** goes there **at once**, to the centre of the cell (run, one point). Cells = `trunc(pixels from the map centre * 0.83) * 128 / 100` for each axis, turned by the camera angle, plus the camera's cell. Then the original puts the pointer back on the map centre and repeats from the 6th picture while the button is held. So holding works like a joystick. A browser cannot move the pointer: after the first jump use the pointer's **movement** with the same factor, and keep the fractions (the original loses slow movement here). Hide our pointer or draw it at the centre.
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

These numbers come from the first trial. What runs now, against recordings of the original's whole main loop:

- **What the C moves is the same after every tick** (`node judge/camera.ts`): opening, script tours of missions 1 and 4, the second with changes of the zoom, 6 flights, flights broken off by keys, view changes, world view in and out, right click on the globe, following, turning, result, shake and the map edge. 16 recordings, 3,220 pictures: place, angle, all fields of the view and the globe.
- **The hands** at 40, 60 and 144 pictures per second, worst: the same as in the table, for the middle button 30 units on a way of 1,049, and 2 of 2,048 when turning. All of this is the original's rounding.
- **Evenness** (`app/controls/camera.test.ts`): at 40, 60, 144 and very uneven pictures the shown speed is constant, also over the map edge, and behind a person at every game speed.

## 3. The pointer

### 3.1 What is under it

The original decides while painting from back to front: everything that is painted under the pointer replaces the result before it. **Last painted wins** (004673b0). A new renderer has no such order, so TypeScript does it in one function `pick(x, y)`:

1. Collect candidates at the pointer:

| Candidate | Hit test | Result |
| --- | --- | --- |
| Person, effect, log, gift | rectangle of the picture as drawn (width and height from the frame header, borders included), **not pixels**. Centred on the anchor, standing on it. Only with `render_flags` 0x80 and not a person in a finished tower | person, model = 0 |
| Building, tree, vehicle, head | first the box around all points of the model, then a front-facing triangle, invisible faces (mode 0) included. Only the last 3 boxes painted count | model, person = 0 |
| Land | front-facing triangle | cell and point, person = model = 0 |

2. Give each its paint bucket, as in `original/docs/drawing.md` chapter 4: people anchor depth - 300, models and land the mean of three corners, land with a building footprint + 0x100, models minus their bias.
3. The nearest bucket wins. In one bucket the one queued **first** is on top.

So a hill hides people behind it, and a person in front of a hut wins over the hut. Effect sprites share the slot of people: the original's name `hovered_person` means "sprite".

Then the original finishes the result (0046e250). **Keep this part in C** as `finish_pick`:

- An own person in a vehicle becomes the vehicle.
- Scenery 6/9 (part of a building) becomes the building it belongs to.
- With a person or model, the **target** cell and point are those of the object. For a building it is the point inside it, `building_inside_point`.
- The ground point and cell under the pointer are kept separately. Box corners and building places use the ground, orders and spells use the target.
- With no land and no object the flags are 0.

Over the control panel the land behind it can still be found, but orders and spells are refused through `pointer_on_hud`.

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
| Left release | tool 0xf | select only him; Ctrl: add or remove him. Not a person in a vehicle or finished tower | 0x7b (0 or 1, person) |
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

"Stay Selected" (option, on) adds bit 0x20000 to an order. Alt flips it for this click, also for "Autocast".

**Before all this,** a button event is offered to: message box, control panel, message tabs, info panels. Exception: while a box is dragged or a person is pressed, the control panel does not take the release.

**Double click:** the original has none. A second click on a selected person selects only him again.

### 4.2 What a click means as an order: stays converted C

The decision is made by four functions that are already in `original/raw/orders`. TypeScript never repeats it.

1. `update_click_context(1)` 00437010: collects the bits about cell and object, looks which kinds of people are selected.
2. It calls `choose_context_command` 00437750: the first order in the list that one selected kind can carry out. The full table is in `original/docs/orders.md`, "Which order a click gives".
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
- The box is aligned with the **camera**, not the map. Each side is cut at 10,240 units (20 cells). Turning the camera while dragging turns the box around the first corner.
- Release sends start point, camera angle / 2 (10 bits), direction / 2 (10 bits) and length of the diagonal / 8 (12 bits):

```
arg1 = x | y << 16
arg2 = (angle >> 1) | (direction >> 1) << 10 | (diagonal >> 3) << 20
```

- So the rules calculate the box again from rounded values. Draw the box from the same rounded values, or a person at the edge can look caught and is not.
- **Who is caught decides C:** own people in the box who may be selected, not in a finished tower, not walking into a building; a person or vehicle in the box brings the whole crew. The old selection goes only when the first one is found. An empty box changes nothing.
- `cancel` (window loses focus, Esc, world view) ends the box as if released.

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

Cheats (Tab+F11, `swirl`) go into the developer menu instead: 0, 7, A, O, T, `[`, `]`, apostrophe, comma, F2 to F7, F10, F12, Print Screen, Alt+V.

While input is **locked** (flights of scripts, result, demo, message box) only Esc, Shift+Esc, Space and the box's Enter work. Locking drops all held keys and waiting events, ends a drag and puts the building away. Keep the owner bits (0089c6b1) in C, because rules lock and unlock.

**Own keys:** the original can only change letter keys, groups, places, view and Space. We store a list `action -> keys` in the browser, for all actions.

### 5.1 Extras from `app/README.md`

| Extra | Rule |
| --- | --- |
| Wheel up, down | one step of `+` or `-` per 30 CSS pixels, a third of a notch of most mice (browser zoom makes notches smaller). Events less than 100 ms apart are one swipe and make one step. Until the running change is half done notches are thrown away. With Ctrl, and for a pinch on a trackpad, which arrives as the same event, the game does nothing: the browser zooms the page |
| `=` | like `+` |
| Q, E | turn left, right, same speed as the arrow keys. The original's block on Q goes |
| Right mouse drag | turn, 1.59 units per pixel as in 2.3. It starts after 6 pixels. Then the release must **not** deselect. The press still inspects as in the original, but a started drag closes that panel |
| F | fly to the first selected person, else home |
| W, A, S, D | forward, left, back, right, only with the option in the options menu, because S and D are keys of the original (chapter 9) |
| 7 8 9 0 | Firestorm, Earthquake, Tornado, Magical Shield in hand, through the same function as the button |

They use the bits of 2.2, so a second key for the same direction makes it fast as in the original.

## 6. Where C ends and TypeScript begins

Rule: C decides **what happens**. TypeScript decides **what the player means and what he sees**. TypeScript never writes into people, buildings or cells. It writes the few input values below and sends packets.

### 6.1 TypeScript calls C

| Function | Arguments | For |
| --- | --- | --- |
| `set_tribe_command` 00479cf0 | tribe, command, arg1, arg2 | every packet; first one per turn wins |
| `finish_pick` (rest of 0046e250) | sprite, model, has land, cell, x, y | 3.1 |
| `update_click_context` 00437010 | 1 | order under the pointer |
| `keep_command_for_next_stage` 004386d0, `advance_staged_orders` 004358f0 | | planned orders |
| `spell_target_allowed` 004c24f0 | tribe, 1, spell, point address, hint 0 or 1 | reach |
| `spell_ready_state` 004c28a0 | tribe address, spell | shots |
| `spell_would_work` 00499ac0 | spell, point address | warning |
| `sky_shot_start` 004bb160 | tribe address, point address | packet 0x51 |
| `update_placement_preview` 004b8f50, `clear_placement_preview` 004b9150, `clear_guard_post_preview` 004ba5d0 | | building tool |
| `guard_post_allowed` 004b98f0 | cell, tribe, 0 | |
| `guard_post_in_cell` 004ba640 | cell | |
| `own_unstarted_plan_in_way` 004ba6b0 | cell, model and turn, turn, tribe | red preview |
| `person_in_completed_tower` 004de610 | person address | |
| `owned_swamp_at` 0049a220 | cell, tribe | |
| `calc_point_height` 0044e940 | x, y | markers, follow angle |
| `find_follow_angle` 0041a0a0 | angle, person address, address for "hidden" | every 4th tick |
| `create_secondary_object` 004edbd0 | 7, 0x3d, tribe, point address | click marker; its height - 0xa0, field +0x6c = 4 |
| `delete_object` 004ef180 | address | guard posts |
| `step_flyby` 00449320, `skip_flyby` 00449080, `cancel_flyby` 00448fa0 | | 24 per second |

### 6.2 Values TypeScript writes before it calls

| Value | Address | Who reads it |
| --- | --- | --- |
| camera x, y, angle | tribe +0x24, +0x26, +0x32 | rules, see chapter 1 |
| pick results | 0087caba to 0087cae5 | `finish_pick` writes them |
| `pointer_tool` | 0089c6e7 | preview, death of a person |
| `held_input_flags` | 0098e908: 0x400 Shift, 0x800 Alt | click context |
| Ctrl | `keys_down`, `keys_up` at 0x1d and 0x9d (00984591, 00984691) | click context |
| `selected_spell` | 0089ce81 | cleared by C |
| `preview_menu_entry`, turn in `build_menu_models` | 00895de0, 005a8858 | preview |
| chosen tribe or building kind on the panel | 005cae80 (-1 none), 005cae74 (0 none) | orders 16 and 34 |
| `draw_mode` | 0089c6c1: 0 ground, 2 globe | scripts, flights |
| flight running, target | 0089bc17, 0089bbff, 0089bc01 | `end_land_shaping` |

**C can move the camera too** (scripts, level load, land shaping). After every turn compare the three values with what we wrote. If they differ, C wins and the camera jumps or blends there.

### 6.3 C calls TypeScript

Converted C calls these, so they are imports of the WebAssembly module. TypeScript implements them. Each is also an event for mods.

| Import | Called by |
| --- | --- |
| `request_camera_focus(point, angle, at once)`, `plan_camera_motion(point, angle)` | scripts, Armageddon |
| `start_portrait_follow(flags)`, `set_follow_camera_mode(mode, angle, speed)`, `set_portrait_person(person)` | scripts, Angel, selection |
| `turn_camera(angle, glide)` | Armageddon |
| `begin_result_camera(tribe)` | win and loss |
| `camera_config(zoom, range)` | script zoom: -0x4000 near to 0x4000 high |
| `set_world_view_at_once(on)`, `change_display_setting(kind, a, b)`, `process_cmd(action, x, y)` | scripts, flights, pause |
| `lock_input(owner)`, `unlock_input(owner)` | scripts, flights, result |
| `set_pointer_tool(tool, tribe)` | after each selection and order packet, when the Shaman dies |
| `pointer_on_hud()` returns 0 or 1 | order and spell tests |
| `show_hint(bit, text)`, `play_sound(object, cue, flags)` | many |

### 6.4 Not converted yet, but part of the rules

These decide what happens. They sit in the original's interface group and are missing in `original/raw`. The browser needs them for step 2 of phase 3:

- `select_people_in_box` 004449d0 with 004440a0, 00444270, 00444430, 004445d0
- `carry_out_order_packet` 00444f60 (gives every player order)
- `select_person_and_crew` 00445750, `mark_person_selected` 004458d0, `select_transport_passengers` 004e31f0
- `order_shaman_guard` 00443b40
- `within_nearby_radius` 00451ac0, `next_follower` 00451720, `nearest_person_by_task` 004518c0, `classify_follower_task` 004513e0, `nearest_crewed_vehicle` 004514f0
- `owned_swamp_at` 0049a220, `spell_would_work` 00499ac0
- `set_tribe_command` 00479cf0, `take_interface_order` 0047aac0, `clear_staged_packets` 0047ac30
- the end of 0046e250 as `finish_pick`
- Not a rule, but easier in C because it reads 22 ground heights per try: `find_follow_angle` 0041a0a0

Note: the statement "all 1,450 rule functions" does not cover them. In the comparison so far the original's own versions ran.

### 6.5 New TypeScript, replaces these originals

`handle_input` 004aa4e0, `handle_key` 004a9d90, `handle_mouse_button` 004aa1c0, `match_key_binding` 00489470, `process_cmd` 004aab80, `step_pointer_input` 004adbb0, `move_camera_by_key` 004ae200, `issue_click_order` 004aa8b0, `step_box_drag` 00443d30, `group_key` 0047c350, `set_pointer_tool` 0047a550, all of chapter 2, the picking in 004673b0.

### 6.6 Suggested parts

| Part | Holds | Lines, about |
| --- | --- | ---: |
| `camera.ts` | chapter 2, no browser, no game: input `dt` and bits, output place, angle, view | 350 |
| `pick.ts` | 3.1; gets the projection and the drawn list from the picture | 150 |
| `tools.ts` | chapter 4: state machine of the pointer tool and packets | 300 |
| `actions.ts` | named actions with default keys, one function each | 250 |
| `devices.ts` | mouse, keyboard, touch to actions; the only part that knows the browser | 250 |

One picture: read `dt` (at most 0.25 s) - events in order - held keys and edge - `Hands.step` - write the camera - due turns - compare the camera - flight, following, view - shake - draw - pick for hovering.

**Mods** use the same names: `actions.add('name', keys, run)`, before / after / instead of every action, `pick`, `sendPacket` and `flyTo`. What a click means is changed by taking over `choose_context_command` in C, and the pointer picture then follows by itself. Our interface calls the same actions as the keys.

### 6.7 Tests worth keeping

1. `camera.ts` against small recordings of the original (keys, drag, 20 flights, following) at 40, 60, 144 and uneven pictures.
2. Packets: about 25 clicks from `c7.py`, recorded as "state + event = packet".
3. Box: drawn corners equal to the corners C calculates from the packet.

## 7. Browser details

- Fullscreen: the screen edge works as in the original. With several monitors the pointer leaves the edge, so offer **pointer lock** in fullscreen with our own cursor. Then the map joystick (2.7) also works exactly.
- In a window: edge scrolling while the pointer is inside the outermost pixel is hard to hit. Proposal: count the outermost 2 pixels, and stop when the pointer leaves the page.
- Release outside the window: `mouseup` comes to the window by itself, touch needs pointer capture on press. Lost capture, `blur` or a hidden page ends a drag as if released and puts the building away, as the original does when it loses the window.
- Prevent the context menu, middle-click scrolling, `Space`, `F1`, `F3`, `Backspace`, `Tab`, `Ctrl+D`, `Ctrl+S`.
- **Ctrl+W closes the browser tab and cannot be stopped in a window.** Ctrl is a normal key here (plan orders, add people), so with the option for W, A, S and D, moving forward while holding Ctrl ends the game. Ask before leaving (`beforeunload`) during a level, and use `Keyboard Lock` in fullscreen, which only Chromium has. Ctrl + 1 to 6 changes the tab in a window for the same reason. This speaks for the arrow keys as the default.
- On a Mac, Ctrl+click is a right click. Accept Cmd as Ctrl.
- Alt alone opens the browser menu on Windows: prevent the default on Alt release.
- AltGr arrives as Ctrl+Alt. Read `getModifierState('AltGraph')` and ignore it for orders.
- Use events between two pictures (`getCoalescedEvents`) only for the drag distance, not for picks.

## 8. Touch, a proposal

Four ideas, no hidden modes. Everything ends in the same actions as the mouse.

| Gesture | Does | Same as |
| --- | --- | --- |
| **Tap** | select a person, give the order, press a button | left click |
| **One finger drag** on land | look around. The land sticks to the finger, 1 to 1, and glides on after letting go | middle drag |
| **Two fingers**: pinch, twist, move | zoom, turn, look around, all at once | wheel, Q and E |
| **Hold** 0.35 s, then drag | box, starting where the finger rests | left drag |
| **Hold** 0.35 s, let go | inspect: panel and name | right click |
| **Two-finger tap** | put away spell or building, deselect | right click |

**With a spell or building in hand** one finger aims instead of looking around: press shows the target or the building, slide moves it, **let go casts or places**. The building stands 40 points above the finger so that it can be seen. Sliding back onto the control panel cancels. A tap of a second finger while aiming turns the building. Two fingers look around as always.

Details:

- A tap is under 0.25 s and moves under 10 points. The hold shows the original's marker, so one sees when the box is ready.
- Pinch moves smoothly between near, normal and high with the original's own blend (0041c700: zoom -0x4000 to 0x4000 between presets 3, 0 and 2), and settles on the nearest preset in 0.2 s. Pinching further out from "high" opens the world view.
- Twist turns 1 to 1, but only after 8 degrees, so that a pinch does not turn by accident.
- For looking around 1 to 1: keep the map point under the finger, found by the same `pick`. Glide as in 2.2.
- Finger tolerance: first the exact pick. If it gives only land, take the nearest own person, then enemy, then model within 22 points of the finger. With people selected, enemies come first.
- **Three modifiers need a button**, shown at the screen edge only on touch devices and only when they do something: *Add* (Ctrl: add people, plan another order, keep the tool), *Guard* (Ctrl+Alt), and *Put away* (right click). Add and Guard last for one tap, held with a second finger they stay. They use the original's pictures.
- Followers: one, five with Ctrl, all with Shift: tap one, hold for all.
- The control panel at the automatic size gives buttons of 46 x 52 original pixels. From factor 1.5 on they are large enough. The follower strip is 16 wide, so its touch area reaches 14 pixels up and down.
- No hover: the tint shows while the finger is down. Names appear by holding.
- Page: `touch-action: none`, no text selection, no zoom, safe areas for rounded corners, fullscreen or installed as an app, because the edge gestures of the system otherwise take drags from the border. No screen-edge scrolling on touch.
- A pen behaves like a mouse. A tablet with keyboard or mouse switches by the last device used.

## 9. For the owner to decide

1. **S and A.** S is the statistics key in the original. Proposal: the original keys are the default. An option "WASD moves the camera" turns W, A, S **and D** into movement, and then Shift+S shows the statistics and Shift+D scatters. Mind Ctrl+W in chapter 7.
2. **Lost clicks.** Only one order per turn (83 ms) counts. Classic mode keeps this. Proposal for the list of fixes, on by default: keep a second and third packet for the next turns.
3. **Double click** does not exist in the original. Proposal: leave it out, or offer "all of the same kind nearby" as a listed extra.
4. **Edge scrolling in a window:** on, as in chapter 7, or only in fullscreen?

## 10. What was checked, and how

Scripts in `/tmp/claude-0/s/029295391233/scratchpad/playable/input`, run with `/tmp/claude-0/s/029295391233/scratchpad/native/venv/bin/python`.

| Script | Checks |
| --- | --- |
| `frame.py` | the original's own order of one picture in the emulator, without drawing |
| `t3.py` | keys, edge, drag, H through the whole input path |
| `c2.py`, `cmp_flights.mjs`, `cmp_between.mjs` | 120 flights |
| `c3.py`, `cmp_keys.mjs` | keys at 40 and 60 |
| `c4.py`, `cmp_drag.mjs` | middle drag |
| `c5.py` | presets, view change, shake offsets |
| `c6.py -3000 1000`, `cmp_follow.mjs` | following a walking person |
| `c7.py`, `t8.py` | clicks and their packets, box, building, groups |
| `c8.py` | far spell, map click, tooltip delay, edge with key |
| `c9.py` | opening lock, world view in and out, one shaken picture per request |
| `bind.py` | key table |

**Only read, not run:** globe drag and centring, the globe part of the opening, script flights, result camera, Armageddon turning, most keys of chapter 5, info panels, the swamp click, and picking itself (the emulator runs set the pick result by hand). Nothing here was tried in a browser. The touch proposal was not tried by anybody.
