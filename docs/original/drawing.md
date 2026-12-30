# Drawing in the original (d3dpoptb.exe)

How the original turns the game state into a picture. Numbers like 004a4450 are addresses in the program. A **frame** is one drawn picture, a **turn** one simulation step (12 per second). HFX n is picture n of the bank `hfx0-0`.

In short: the land is a grid of cells, each with its own small baked texture. Buildings, trees and vehicles are 3D models, people and effects are flat sprites. Everything is cut into commands, sorted by distance and painted back to front.

## 1. One frame
`main_3` (004a4450) is the outer loop. One pass is one frame:
1. Set the deadline: now + 1000 / frame limit. The limit is the registry value `DrawFrameRateLimit`, 12 to 60, **default 40** (0089ce62).
2. `0049c9f0` measures frames and turns of the last whole second and advances the sky clock.
3. `frame_counter` (00897981) + 1. This is the **frame counter**. All free-running animation uses it.
4. `0044fbd0` advances the animated model tiles (flames). Not gated by pause.
5. `draw_main` (004a4960): turns that are due, camera steps, `draw_1` (00522570), then `step_animations` (004ee770).
6. Present, then busy-wait for the deadline.

`game_state` byte +0xd195c holds temporary caps: bit 0 = 24 (script flyby), bit 2 = 20 (a reward flies to the control panel), bit 1 = 14 fps (demo playback). If any is set, it replaces the normal limit; with several, 14 wins over 20 and 20 over 24.

`draw_1` picks one view: `draw_mode` 0 = ground, 2 = globe. Order: sky, land and objects, cursors, HUD, text, flush. Pause (`session_flags` bit 1) stops turns and `step_animations`, not drawing: halo, flames, lightning branches and clouds keep moving.

### Drawing changes the game state. Read this before you separate the two
| What | Where | Consequence |
| --- | --- | --- |
| Object animation (`frame`, `frame_time`, `sprite`) advances in `step_animations`, called only from `draw_main` | 004a4c9a | **Rules read it.** Worship start (0043bcc0), sermons (0043a4d0) and resting people (004d73e0) wait for the last picture, marching (00501000) and effect 0x3f (0050a750) for the first one. For the Angel (004db980) and Stone Heads (004a8b00) only sound depends on it. People, Stone Heads and Totems (scenery 9), the Angel's visible model and water splashes have flags3 0x40000: they advance once per frame *that ran a turn*. One Stone Head cycle is 18 turns. So per turn: raise the frame counter, run the turn, then this step. `Mission.step` in `tests/original/original.py` runs only the turn, so there these animations stand still and some people fields (+0x76, +0xa8, +0xaa, +0xb2) differ from a real game. |
| A visible model with flags3 0x200000 creates splashes: effect 7/0x41 at up to 2 points per draw, on water only | 004708d0, 00471c40 | In single player it takes **normal object slots** and so changes later slot numbers (emulated: 3 draws, 3 objects, same random number). In network games and demos it uses the short-lived pool. Set on vehicles in state 5, scenery in state 2 and formation objects (00500a30). |
| The same with flags3 0x400000: dust 7/0x33 around sinking vaults and rising or sinking stones | same | Always the short-lived pool. |
| `render_flags` bit 0 = "queued in this frame": cleared for all objects before each draw (004eca90), set by the drawer | 0046ec80 | Part of the object record, but no rule reads it. Leave it out when comparing states. |
| `recovery_counter` (+0x65), the wobble after a Blast, counts **draws** | 004762b0 | 3 visible draws, then 0. Hidden models do not count. Vehicles use the same byte for steering around obstacles (step_obstacle_steering), so a boat in the picture loses that count. |
| Lightning branches draw from `cosmetic_random` | 00475350 | Rate depends on frame rate. |
| Cell light (upper 6 bits of `cell.building`) only covers lights near the local camera | 00401350 | View dependent state. |

## 2. Camera and projection
Map units: 512 per cell, 65536 around the world. **The renderer halves horizontal distances** (`(wrapped difference) >> 1`), but not heights. So a land cell is 256 units wide in camera space.

`project_point` (0046dbe0, and 0046de00 without clip flags), all int32:
1. `x,y,z` = basis x vector, each `>> 14`. a = right, b = up, c = away from the camera.
2. Curvature: `y -= ((2z)^2 + (2x)^2) * curvature >> 32`. This bends the flat map into the visible planet.
3. `inverse = (1 << (16 + perspective)) / (z + depth)`. `z + depth < 1` means behind the camera: a far off-screen point is stored, not rejected.
4. `sx = centre_x + (scale * x >> 16) * inverse >> 16`, `sy = centre_y - (same with y)`. Some devices keep 4 fraction bits. Stored as float. Half the view size plus the preset's offset gives the centre.
5. Flags: 2 left, 4 right, 8 top, 16 bottom. Only the first that applies is set. Sprites, shadows, tornado and lightning are dropped if their anchor is above the top edge, halo dots if they are off any edge.

Basis: `0047f480` rotates identity by the camera heading around axis 2 (up), then by `-pitch` around axis 1, with `0047fab0`. That routine renormalises with integer square roots after **every** rotation, so small errors are part of the result. Angles are 0 to 2047.

Reference values (640x480, preset 0, heading 0, view 540x480; input is already halved): basis `16384,0,0 / 0,15357,5708 / 0,-5708,15357`.

| Input (x, height, y) | Camera space | Screen | Bucket |
| --- | --- | --- | --- |
| 0, 0, 0 | 0, 0, 0 | 270, 256 | 1792 |
| 256, 0, 0 | 256, -2, 0 | 320, 257 | 1792 |
| 0, 256, 0 | 0, 239, -90 | 270, 209 | 1786 |
| 0, 0, 2560 | 0, 645, 2399 | 270, 164 | 1941 |

### View presets: `data/vconfig0.dat`
50 records of 94 bytes: 10 resolutions x 5 presets. Preset 0 normal, 2 bird's eye, 3 close, 4 the ground end of the globe transition, 1 not used by zoom.

| Offset | Type | Meaning |
| --- | --- | --- |
| 0x00 | i32 | curvature. 0 in presets 2 and 4: flat |
| 0x04 | i32 | diameter in cells of the round drawn area |
| 0x08 | i32 | projection scale |
| 0x0c | i32 | reference scale for sprite size |
| 0x10, 0x14 | i32 | depth offset 6500, perspective shift 11 |
| 0x20 | i16 | pitch: 1932 = -20 degrees, 1732 = -56, 1536 = straight down |
| 0x22 to 0x28 | i16 | view x, y, width, height. Computed at run time |
| 0x2a, 0x2c | i16 | offset of the projection centre from the view centre |
| 0x2e | i16 | horizon row on screen (sky height) |
| 0x30, 0x32 | u16 | resolution of the record |
| 0x34 | u16 | sprite enlargement / 256. **Overwritten with 280 for all records** after loading (00417000) |
| 0x44 | i16[8] | 4 corners (x, y) in cells of the drawn quadrilateral |
| 0x54 | u8 | 0 round area, 1 quadrilateral. Preset 3 is round in the 640 x 480 record only |
| 0x5d | u8 | 1 = scale sprites with distance (level_flags_1 bit 0x100) |
- `004171f0` takes the exact resolution, else the smallest **signed** product of the two size differences. Larger screens can therefore pick odd records. `00416e50` replaces the corners for 800x600, 1024x768, 1280x1024 and uses one default for everything else.
- Zoom transition (00417510): 3/4 of the measured fps, made even, 8 to 32 frames. The centre offset moves by `(target - value) / frames left`, all other fields by `(target - value) / (frames left - 1)`. The drawn area is round with diameter 50 while it runs. The fly-by zoom (0041c700) blends preset 0 to 2 (positive) or 3 (negative).

## 3. Which cells are drawn
`draw_land` (00467130) walks a 220 x 220 cell window around the camera, so cells may repeat beyond the 128-cell map. Each row has a start and end column (0046e450 round, 0046e510 rotated quadrilateral). Two traps:
- A cell uses the bounds of the **next** vertex row, and the end column is excluded.
- Objects are drawn through the cell they are linked in. An object whose cell is outside the area is not drawn, even if its picture would reach in. Position is interpolated only after that test.

With fog of war (level_flags bit 2) objects in cells without flag 8 are skipped. Fog comes from bit 0 of level header byte 98: only missions 9 and 18 have it.

## 4. Draw order
Everything becomes a command in one of 3585 buckets (0075d50c). Bucket 0xe00 is the farthest and is drawn first.

`bucket = clamp((z + 0x7000 + bias) / 16, 0, 0xe00)`; below 0x40 before the division gives 0.

| Command | z used | Bias before division |
| --- | --- | --- |
| Land triangle | mean of 3 corners, computed as `(sum + 0x15000) * 85 >> 8` | +0x100 if a corner lies in a building footprint (flag 0x200 without 0x100000) |
| Model triangle | same mean | then **minus** (model bias + face bias) buckets |
| Person or sprite | anchor | -300, or `morph * 16` if flags3 0x400 |
| Ground shadow | anchor | -192 |
| Halo, swamp | anchor | -300 |
| Lightning, tornado, insects | anchor | -128 |
- Commands are added at the **head** of a bucket. In one bucket the last queued is drawn first, so the first queued ends up on top.
- Queue order in a cell: sprites and effects (pass 1 over the object chain), models (pass 2), then the land of that cell. Cells go row by row. After all cells: drag selection, pointer brackets, halo.
- Final depth is not geometric. `0047c7e0` gives each command one constant depth, 0.999 minus 1/16384 per command. Triangles never intersect; it is a painter's algorithm. Opaque commands are then batched by texture, translucent ones keep their order.
- Pools: 0xc8000 bytes of commands, 2 MB of triangles. When full, drawing silently stops adding.
- Land triangles are drawn only if front facing (signed area > 0) and not completely left, right or below the view. There is no test for the top edge.

Command types (byte 0): 0 land, 1 sprite, 4/5 old markers, 6 model triangle, 8 ground overlay, 0xd person, 0xf/0x10/0x19 shadow sprites HFX 22/71/70, 0x11 insect, 0x12 tornado sprite, 0x13 lightning, 0x15 model pick box, 0x17 pointer brackets, 0x18 halo, 0x1a large trail sprite (render flag 0x40), 0x1b/0x1c drag fill and border, 0x1e/0x1f swamp. Type 0x16 is queued for a hovered model but draws nothing.

**Picking is part of drawing.** While commands run back to front, each one under the pointer overwrites the result. People use the header rectangle of the frame, not pixels. Models need both the pick box (type 0x15, only 3 remembered) and a triangle hit; faces with mode 0 are invisible but still hit, and the cut through an unfinished building shows them.

## 5. Land
Vertices are cell corners; `cell.height` belongs to the corner (x, y). Cell flag 1 selects the diagonal: clear = (x,y)-(x+1,y+1), set = (x+1,y)-(x,y+1). `calc_point_height` uses the same split.

Terrain categories (005aa328, 16 rows of 14 bytes, index `cell.category & 15`): byte 0 bit 0 = all land, bit 1 = all sea, bits 2 to 5 = coast. Bit 7 of byte 13 says whether this corner itself is land.

Brightness value per vertex, used for land, water, models and overlays (0046c340):
- below 32: grey diffuse `value * 8`.
- 32 and above: full diffuse plus an added glow of `min(value * 5 - 160, 256) / 256` times colour 0xfdb935 (warm orange).
- a full ARGB value is used as it is, without glow.

Dry land is 32 + the cell's light. So **slopes are not lit by vertices**; shading is baked into the tile.

**Land and water get darker with distance** (0046e930). For camera depth z above -800: `value -= min(((z + 800)^2 >> 16) * 15 * 256 >> 16, 32)` per vertex. At the screen centre (z = 0) nothing is lost, at z = 2400 it is 9, at 5000 it is 30, and from about 5200 (20 cells behind the camera point) plain land is black. The start and the 15 are options (0089ce45, 0089ce41) with these defaults; nothing but debug keys changes them.

### Land tiles
Every cell has its own texture, built from tables of the landscape bank: 16x16, or 32x32 with high detail (level_flags_2 bit 31). The table of options says off, but the first start applies "Quick Defaults" (004c54e0) and turns it on when the computer is fast. This is the 32x32 case; 16x16 reads every second DISP value. For each pixel, bilinear between the 4 corners:

```
dark  = clamp(cell.darkness + ((DISP[down one row, right one pixel] - DISP[here]) >> 2), 0, 255)
level = height + 75          (or min(height + 150, 1022) when the corner's cliff byte is not 0)
row   = level + ((amplitude[level] * DISP[here]) >> 10)
pixel = CLIFF[(cliff >> 2) * 128 + BIGF[row * 256 + dark]]
```

`amplitude[level] = clamp(3 * level - 64, 320, 1024)`. DISP is signed and repeats every 8 cells. Shifts round down.
- **`cell.darkness`**: BIGF column 0 is the brightest, 255 the darkest. `004bdd40`: `clamp((147 + 147 * dx + 147 * dy) / 350 + (shadow + 8) * 16, 0, 255)`; dx, dy = height of the next corner minus this one, so ground rising towards +x or +y is darker.
- `shadow = object_shadow & 15` (00450d50): 6 under buildings (stage * 6 / 3 while building), 2 to 6 for scenery, summed, at most 15. The high 4 bits hold something else (which corner is lowest). Trees refresh the cells of their shape, or of shape 1.
- Fog: FADE row = seen 32, unseen 0, blended between corners. Row 32 is the identity, row 0 has about a quarter of the brightness (not black).
- Footprints (004bf630): 4 marks per animation visit of a walking person (once a turn), in a ring of 65536, at most 1500 per cell. Each covers one tile pixel (16x16 units, or 32x32 with 16x16 tiles), adds 3, at most 12, and picks FADE row 32 + n. Rows above 32 are **brighter**: paths are lighter than the ground. They never fade; new marks push out old ones. Only for person sprites 0, 40, 72 and 216.
- Tile cache: 512 tiles, at most 150 rebuilt per frame. Nearest cells come first. A cell without a tile uses the 8x8 globe tile (every fourth DISP value, `DISP >> 2` instead of the difference, no footprints), so new land appears coarse first. UV: half a texel inset, bilinear filtering, no mipmaps.

### Water
- All-sea cells use one 256x256 texture that covers 8x8 cells. It is made once when the landscape loads (004bdcb0): `BIGF[(75 * 256 + 128) + 256 * (425 * DISP >> 10)]`, shifted by `order_turn` at that moment. **It does not scroll.** Coast cells, and sea cells in fog missions, have normal land tiles.
- Movement is in the vertices (0046cb90), for every corner that is not land, coast included. Two samples of WATDISP (256x256), 16 entries per cell: index + turn * 257 and index + 76 - turn * 257. `height = sum / 8`, `brightness = clamp(sum / 16 + 16, 1, 32)`. Clock is `game_state.turn`, period 256 turns, so it stops in pause and moves in steps of a turn.
- The map height of water stays 0; the waves are only drawn.
- Lava has no picture of its own: it is the cell's cliff byte. The code for an extra lava layer (`alavaa.dat`, cell flag 0x40000) ends in an empty function (00472d80).

### Overlays (00474ba0)
Building plans and marked cells are land triangles drawn again with a tile from the model atlas. The tile depends on which of the 8 neighbours have the same mark: 7 alone, 3 end, 2 strip, 6 corner, 5 one open side, 0, 1, 4 inner corners, 15 filled; plus 48. Mark 0x100 (invalid) is tinted 0xffff2020. Mark 0x400 shows only for its owner. Tile 242 is the entrance arrow, turned with the building.

Over marks 0x80, 0x100 and 0x800, but not over plans, and over the selection box stands a beam of light (00474870): 16 triangles with tile 9 in a fan, from half a picture above the middle of the view toward the marked corners farthest left and right. Only cells with at least one queued triangle count. The corners of the box are cut to the screen (00424d30). It ends a third of the way before them. Light 12 outside, 32 in the middle, -192 of depth. The box itself (00422fc0) is tile 15 on the ground, -352 of depth and 13 buckets nearer over water, with strips of tile 23 along its sides and 31 at its corners, 8 pixels wide.

## 6. Models
Files `objects/objs0-N.dat` (54 bytes each), `facs0-N.dat` (60), `pnts0-N.dat` (6: i16 x, y, z), `morph0-N.dat`. The bank comes from level header byte 97; **bank 0 loads bank 2**. Missions 3, 5, 16 and 22 use bank 6. Point and face indices in the file count from 1.

Model record: 0x00 flags (1 = has tribe tiles, 2 = use light table 2, 0x40 sequence, 0x80 morph), 0x02 faces, 0x04 points, 0x06 i8 depth bias, 0x0c scale, 0x10 first face, 0x18 first point, 0x20 to 0x2a bounds: 2 * point * scale / 256 on all three axes (min x, y, z, max x, y, z), 0x2c four shape indices, one per quarter turn.

Face record: 0x02 tile, 0x04 bit 0 = recompute normal, 0x06 points (3 or 4), 0x07 mode, 0x08 UV pairs (21-bit fixed, 0x1fffff = 1), 0x28 points, 0x30 four stored normals per quarter turn, 0x3a i8 depth bias, 0x3b stage bits.

Drawing a model (004708d0):
1. Point * scale >> 8. Tilt, roll, then `-angle` around the up axis. Add position (halved), height.
2. If flags2 bit 2 is set (finished models: and flags3 0x100000 is not), points over cells with flag 0x20000 follow the ground.
3. Shade = sunlight table [normal]. Normal = two 5-bit angles.
4. Beyond camera depth -0xd00 the shade falls by 1 per 256 units, at least 1. So a model at the screen centre already loses 13 of its 28 to 42. **Far models go almost black by design.** All corners use the depth of the first corner.
5. Back faces are dropped. Quads are two triangles, each with its own bucket.

| Mode | Effect |
| --- | --- |
| 0 | not drawn, only picked |
| 1 | flat colour, no texture |
| 3, 4, 32 | full white, ignores shade (flames, glowing parts). The warm glow stays |
| 22 | alpha 0xaa |
| others | shaded texture |
- Construction and damage (00471c40, kind 4): stage s = byte +0x78. A face is drawn if bit s of its stage byte is set. If bit s+4 is set it becomes a cut surface: tile 250, full UV, mode 7. **Both sides are drawn.**
- Tribe colours: tiles 162, 170, 178, 186, 194, 202, 210, 218, 226 and 251 (005aa218) add the owner number, only for models with flag 1. Set in code for models 0x1e, 0x3e, 0x45, 0x8f and 0x90. Disguised buildings use the shown tribe.
- Animated tiles: `anibl0-N.dat`, 25 records of 20 bytes: 12 frame tiles at +4, target tile +16, count +17 (0 = still). In use: 88 (8 frames), 92 (9), 72 (8), 232 (8), 84 (4). Tile 92 is the flame: 92-95, 100-103, 108. One step per frame, one shared phase per record for the whole world.
- Morphs: 25 records of 368 bytes: base model, number of keys n, wrap model, keys, and segment lengths - 1 from +0x58. Points are blended with integer division and written **into the shared base model**, so the drawer must run it before each draw. Stone heads 45, 56, 59, 146, 149: two segments of 9 steps. The hoist beside a hut (model 53, annex look 3) names the morph of model 149: it stands still, and changes 149. Vault door 152 uses 40 steps set by the rules. A one-off morph (render flag 0x1000, 0040cc30) goes from the last drawn key to a given one.
- Angel: model 69 normal (morph 5), 62 near a strike (morph 4), each with 6 keys of 2 steps. The change takes 5 turns over the key models 76, 77, 77, 78, 78, then 62; back over 78, 77, 77, 76, 76, then 69 (004de440). Only the first turn is blended, over 2 frames, because the hold flag stays set. After that the model jumps.
- Hover tint: the light of every corner becomes grey 0xc8 or white, changing with `(order_turn / 2) & 1`. The texture stays; there is no glow and no darkening with distance. Tinted are own models, vehicles, everything without an owner (trees, heads), enemy buildings under attack (+0x9c bit 0x10), enemy Angels, and any model while people are selected or a spell is in hand (pointer tool 0xc, 0xd). The own Angel never is. Off while a message box is open. The pointer test belongs to the frame before, so the tint is one frame late.
- Blast wobble (004762b0): points within 1024 (halved) units are pushed away from the hit cell by up to 10 units, more at the top, halved each draw.
- Debris (kind 12) is a single face with its own points and rotation.
- **Models on the control panel layer** (encyclopaedia, building reward) have no perspective: `screen = centre + coordinate * scale / 256`. They use only buckets 0 to 256, drawn by 0046c3f0, bucket = `((z1 + z2 + z3 + 0xc00) * 85 >> 8) / 16` minus the biases. Tribe tiles take the local player's colour. A whole model (00472da0) drops back faces; shade = sunlight[stored normal] + a value from the caller, 1 to 63. A model in pieces (00473210) shows both sides; shade = sunlight[computed normal], -20 from depth 400 on, +4 from -400 down, 0 to 63.

## 7. Sprites and animation
### Banks
`hspr0-0` people (7953), `hfx0-0` effects and interface (1615), `point0-0` cursors (162). PSFB format: magic, u32 count, then u16 width, u16 height, u32 offset. Rows of signed bytes: 0 ends the row, -n skips n pixels, n copies n palette bytes.

All sprites are centred on the anchor and stand on it (bottom edge at the anchor; sprite 0x518: 20/32 of its height above it). **A sprite can be drawn in two ways, and the caller decides, not the bank:**
- normal palette: byte = palette index;
- alpha: high nibble = colour, low nibble = opacity. `rgb = PAL[AL[(v | 15) * 256]]`, `alpha = (v & 15) * 17`.

`object.palette` selects it: -16 = normal palette. -15 to 15 = alpha, tinted with `PAL[AL[value * 0x1000 + 0x2f82]]`, that is AL colour value + 2; 15 means 0. 16 and up: not drawn. AL colours 0 to 4 are red, yellow, cream, green, blue. Render flag 0x4000 without a palette = ghost: normal colours at opacity 85/255. Shadows use that too.

### People
`vstart-0.ani`: u16 first frame, u16 mirror. 8 records per animation, one per direction. `vfra-0.ani`, 8 bytes: first element, u8 width, u8 height, 2 bytes, next frame (a loop). `vele-0.ani`, 10 bytes: sprite * 6 (from 1), i16 x, i16 y, flags, next element.

Direction = `((camera_angle - angle - 0x380) & 0x700) >> 8`. The Shaman adds tribe * 8 and does not use tribe layers.

Element flags: bit 0 mirror, bit 2 draw as alpha sprite (only the standing shadows, sprites 22 and 68 to 70), bits 4-8 layer kind, bits 9+ variant. The animation table by activity is in the people document.

| Kind | Drawn when |
| --- | --- |
| 0 | always. Variant 1 is the standing shadow: left out in flight (render flags 0xa000) and in the portrait |
| 1 | variant = tribe |
| 2, 3 | kind and variant equal the draw type's person_type_1 and 2 (weapons, clothes) |

Mirrored: `x = -(x + width)` per element. In flight the shadow is HFX 22 on the ground under the person, 2 pixels below the anchor.
**Size on screen (00476090).** In the normal view sprites have a **fixed pixel size** at every distance. The Shaman is drawn at 280/256. In close and globe-transition views sprites scale with `camera_scale / reference`, and from bucket 0x700 on they shrink to 1/8 at the far end. Each layer offset and size is scaled and rounded alone, then limited to 256 pixels.

**Pictures in another size (004f98a0).** Only the part without the empty border is drawn, at its scaled place, from the middle of its first texel to the middle of its last, blended. What is less than half covered is left out. The icons at the edge of the globe follow this to 0.2 of 255 where nothing covers them [emulated, mission 24].

Extras in this order: health bar (00525450; only own people below full health, only if switched on; a frame of 6 x 26 pixels, inside it a fill 4 wide and 24 * health / max high), body, shimmer HFX 1489-1498 (flags3 0x1000), Magical Shield (flags3 0x8000, three pieces from table 0059d9d8), Bloodlust HFX 1478-1487 (0x80000), Hypnotise HFX 1553-1563 (flags4 0x4000), selection arrow HFX 53 (+0x7a bit 0x80), group digits. Shield and Bloodlust blink for the last 16 counts. A new Spy disguise flickers between both tribes with `turn & 2`.

### Draw types
Table at **005a6af8**, 11 bytes each, types 0 to 52. (The code counts from 005a6ad7, 3 entries earlier, hence the `+ 3` everywhere.) Columns: kind, frame count, hold, step, mode, person type 1, 2, i8 palette, restart, u16 render flags.

| Kind | Drawn as | | Kind | Drawn as |
| --- | --- | --- | --- | --- |
| 1 | HFX sprite | | 14 | the model of its linked object |
| 3, 4 | model, staged model | | 15 | model with own light table |
| 10 | person | | 17 | tornado sprite |
| 12 | flying debris | | 18 | lightning segment |
| 13 | swarm: 6 insects | | 19 | swamp |

Render flags of an object: 1 queued this frame, 2 animation stopped, 8 morph, 0x10 hidden, 0x20 no tilt or roll, 0x40 large trail, 0x80 can be picked, 0x200 own scale at +0x68, 0x400 morph held at the frame in +0x70, 0x800 the morph first runs on to that frame, 0x1000 one-off morph, 0x4000 ghost, 0x8000 ground shadow, 0xa000 in flight.

Modes in `step_object_animation` (004ee7b0): 1 = `frame_time += step`, the picture is `sprite + frame_time / 4`. 2 = person: hold each frame for step + 1 visits, then next. 3 = model sequence (`aniob0`, empty in all shipped banks). 4 = morph.
- With flags3 0x40000 an object advances only in frames where it had a turn. Without it, it advances every frame, so **at 40 fps an ordinary effect plays 40 pictures per second**. Effect length is counted in turns and is independent of this.
- Sprites 1099, 0x454, 0x49c, 0x4aa, 0x4d8, 0x4f0 and 0x518 play once and then become 0x650, which means "nothing". Draw types 18 to 23 (18 = Firewarrior on foot) have step 1: half speed.

**Movement between turns.** A body is drawn at `position - velocity`, so the picture lags one turn. With flags3 0x100 it then moves on by `velocity * (frames since its last turn) * turns / frames`, both rates counted over the last full second (turns = change of `order_turn`). So it overshoots when the frame rate changes, and in the first second nothing is blended. In pause the second part is left out: everything jumps back to its place one turn earlier. At higher game speed several turns share a frame and only the last one is blended, so people jump.

Sprites and finished models blend x, y, height; models also their angle (+0x28 is the change per turn). Shadows blend x, y and take the ground height there. Models with construction stages blend only the angle.

### Special effects
- Halo (00475a70): 85 sprites HFX 1466-1477 around the Shaman at spell range, 24 angle units apart (the last gap is 32), start angle +8 per frame, each with shadow HFX 70.
- Lightning: strip of alpha 200 and half-width 4 px, then random branches of half-width 2 px in steps of 12 px down. The 32x32 blue texture is computed (004b7de0), and a strip uses its middle row from 0.2 to 0.8.
- Insects: a triangle of 7 x 7 px, 5 px left of and 10 px above the place, with `insect.png` in the palette colour at +0x8a. The other five stand beside the object at the offsets from +0x76.
- Debris: its light comes from the normal **in camera space**, because the points are projected first. The second half of a square is darkened with the distance twice, if the first half was in the picture.
- Tornado parts (kind 17), insects, debris, bolts and models with light from below are drawn at `position`, not at `position - velocity`.
- Swamp (0046f290): 9 bubbles at the cell centres of the 3 x 3 block, 32 below the ground, alpha sprites, HFX 1574 + (frame counter + i) % 10. Cells in the order (-1,1) (0,1) (1,1) (1,0) (1,-1) (0,-1) (-1,-1) (-1,0) (0,0). 5 plants on the ground, HFX 537 + (object id + i * variant) % 12, at offsets from 0059d980 (i16 pairs, 4 variants, +0x72). **Plants do not move.** Nothing on sea or where the cliff byte is 128 or more.
- Reward picture: a Vault shows it all the time, at its socket 1. At any other site it appears only when the trigger fires, 800 above the ground. It is one still HFX icon: spells 1057 to 1073, mana 1056, buildings from their table (+0x0a). The flight starts 6 turns after the trigger (automatic rewards, which is all of them in the campaign). Under it, 80 lower, a second object as glow: draw type 43, HFX 1417 to 1430, one picture per frame, alpha, sorted just behind it, with a terrain light.
- Reward flight to the control panel, at most 20 fps, starting at the icon's last screen position, or in the middle of the round map if that is outside (00481900). Spell (00484320): 13 frames to the middle, growing from 0x34 to 0x100 / 256 and turning, a short stop, then to its button, each frame 1.5 times faster, at most 80 pixels. Building (004839f0): the model breaks into its faces and drifts to the middle (18 frames), hangs in pieces (22), joins (30), turns whole for 12, then sheds up to 4 faces per frame, each flying 10 frames to the button. The button pulses with HFX 1288 to 1293.

## 8. Light
- Sun (00401040): direction (147, 147, 147), ambient 28, strength 15. Model shade = `28 + (15 * max(0, dot) >> 16)`. Tables of 1024 at 0089bc8e and 0089c08e. The second one lights from below. An optional rotating sun (level_flags_2 bit 11, off) moves one step per 8 turns.
- Local lights (level_flags_2 bit 12, on by default): 50 slots of 0x3d bytes in the game state, within 20.5 cells of the camera. Each lights 7x7 corners by `strength * ((0x24c000 - distance²) * 31 / 0xc4000) * 3 / 128 + flicker` (distance in 3D, about 3 cells at most), clamps the sum to 31, stores what it added and subtracts it first next time. Flicker takes its numbers from a **copy** of `game_state.random`, one step per light, so it does not disturb the simulation.

## 9. Sky
Ground view: backdrop `data/d3d/dsky0-Xb.png` (128x128) shrunk to 16x16 while loading and stretched, filtered, from the top to the horizon row, then cloud layers X1 and X2 (512x512), if level_flags_2 bit 15 is on. All stay behind land because they are queued first. The clear colour behind them is palette index 120.
- 31 screen points in 640x192, scaled to the horizon height. UV come from `skylens.dat`: 52 rows of 81 (i16 x, y), 26 used. Layer 1 has grid scale 256, layer 2 has 192. UV unit = 1 / 2^25.
- The sky turns **half** as far as the camera. It moves with the camera and drifts by 17 and 9 units per 512 of the sky clock (milliseconds * 64).
- Without the backdrop file the type is 1: one opaque layer from `sky0-X.dat` (512x512 indexed), averaged 4x4. Mission 18 (bank g) does this.
- When a tribe dies the sky flashes in its colour with alpha 48, 72, 96, 72.

## 10. Globe view
Not a sphere: a disc of the wrapped map, north up. Radius 40 cells, screen radius 40 % of the height. For offsets in cells: `screen = 80 * radius * d / (dx^2 + dy^2 + 1600)`, rounded to whole pixels. Beyond 40 cells it folds back inside, so parts that turn their back are left out.

- **Way there:** the ground view moves to preset 4 and turns north. Then the disc is blended with the flat map in 6 steps, or half the zoom frames (section 2) if that is more after a click on the globe. Flat it has 21 pixels per cell going out and 18 coming back. The blend counts in 1/256 and rounds down.
- **Land:** the 8x8 land tiles in one 1024x1024 atlas, a texture for each 4x4 cells. The mesh (0042ea10) has squares of 4 cells, cut in two by diagonals that alternate. A triangle is halved at its longest side where the middle of that is marked, down to sides of 2 cells: at 80 points on the edge, and in 10 x 10 cells around a point 10 cells right of and below the camera. A marked point marks those that its triangles need (00462ea0). Light: `app/docs/picture.md`, chapter 8. Each corner of the mesh has it, by its place on the screen.
- **Stars:** 1000 from seed 123456789 in 16 depth layers, one pixel each. None lie in the middle. The nearer a layer, the faster it moves with the map.
- **Ranges:** circles show the view of own Towers (and the range of a Preacher or Firewarrior in one), 2 cells around enemy Towers, and the range of the spell in hand or under the pointer, which pulses.
- **Cells** under buildings, plans and a building in hand are tinted in the colour of the tribe. Corners beyond the edge should lie on it, but they come out upside down (0042dd50), so most cells at the edge fold over and are left out.
- **Which cells:** those whose corner is on the globe, but asked half a cell further on each axis where the camera is in the second half of its cell (0041d730). That decides about tints, building pictures and what stands there.
- **Pictures:** buildings, vehicles and Stone Heads are HFX icons, not models. Huts show how many people are inside, only for the player; Towers who stands on them. Beyond 0.7 radii they shrink, to half their size at the edge. That counts from their upper left corner.
- **Marks:** people outside buildings, creatures, trees, wood, reincarnation stones and fights. The shape says what somebody is: Brave, Shaman and wild people a disk, Warrior a diamond, Preacher a cross, Spy a triangle, Firewarrior a square. Enemy Spies look like Braves of the tribe they copy. Of the effects only the blast ring (2), smoke and fire trails (3, 4, 10) and insects (27) are shown, together with info panels.
- **Order:** ranges, then cell by cell the tints, then the pictures in allocation order, then the marks by kind: stones, trees, creatures, people, insects, blasts, trails, info panels, fights. Of one kind the first cell is on top.
- **Who shows** (004f1280): enemies not on cells nobody has seen, not where a Spy of theirs stands on a Tower, and not in a vehicle with a Spy.

## 11. Minimap
- A picture of 100 x 96 pixels at 640 x 480 for the whole map, so some of the 128 cells are left out. Land (004206e0) has one colour per cell: `BIGF[(height + 120) * 256 + 64]`; with cliff `BIGF[min(height + 140, 1151) * 256 + cell.darkness]`. Unseen cells have the dark colour. No detail, no shadow. It is painted before the globe takes its step, so there it is one picture behind.
- The picture is scrolled in whole pixels so the camera cell is in the middle, then the quad is rotated with the camera and shows 5/6 of the map width, without filtering.
- Markers (004202d0) in allocation order: people 2x2 (wild 1x1), Shaman ring, buildings 2x2, gifts (class 6 model 2, a black dot), fights (class 10 model 8, HFX 59, blinks with `order_turn & 4`). They are placed 3 cells off in y (+0x86 instead of +0x80). As dots are 2 pixels high and the land is cut to whole cells, they still look about right. **Bug:** a building uses the dot size of the object before it. Before the first object the size is an uninitialised value; in all 208 pictures compared that was 1.
- By default (level_flags_2 bit 8 for people, bit 9 for buildings) enemies show only in cells the player owns (cell +0xf) or that have bit 4 + player in cell +0xb (004f1370). Wild people always show.
- Tribe colours: 005a89c8, 5 palette indices per tribe. Column 0 text and flash, 1 people, 2 buildings, 3 AL colour.

## 12. Files of a landscape
Level header byte 96 selects the bank: 0-9 = '0'-'9', 10 and up = 'a' + n - 10. If its `pal0-X.dat` cannot be opened, all files of bank 0 are used.

| File | Size | Content |
| --- | --- | --- |
| pal0-X | 1024 | 256 x r, g, b, 0 |
| al0-X | 65536 | [16 colours][16 opacities][256 background] = index. Used for tints and alpha sprites. The last 4096 bytes are recomputed (004bdb50) |
| fade0-X | 16384 | 64 rows of 256: 0 fogged, 32 identity, 33+ brighter |
| ghost0-X | 65536 | mix of two indices. Direct3D uses opacity 85/255 instead |
| bigf0-X | 1152 x 256 | [height row][darkness], values below 128 |
| cliff0-X | 64 x 128 | [cliff / 4][BIGF value] |
| disp0-X | 256 x 256 | signed detail |
| bl320-X | 256 x 1024 | 256 model tiles 32x32, 8 per row, index 0 transparent |
| watdisp | 256 x 256 | waves |

Model tiles listed in 005d2910 (0-7, 9, 15, 23, 31, 39, 48-55, 63-75, 79-83, 88-103, 108, 241, 242) hold alpha sprites, not palette indices. Reading them as indices makes flames green. The loader also copies colour into transparent pixels next to visible ones, to avoid dark edges.

Drawing options and their defaults come from the table at 005a9a60 (20-byte records: address, bit mask, default, ...), applied by 0049a940 and overwritten by the saved options.

## 13. Pictures outside the world
- **Star map planets**: `data/plstxNNN.dat`, NNN = level: 512x512 palette bytes, **stored as four 256x256 blocks** (top left, top right, bottom left, bottom right). Palette `plspl0-X.dat`, 256 x 4 bytes, X = landscape bank of that level (header byte 96, as in section 12). The planets are textured with a copy shrunk to 128x128 (00428b90). 00412780 also loads `plsft0-X.dat` as fade table (64 rows of 256) and `plscv0-X.dat` (24576 bytes, use unknown).
- `plsbackg.dat`, 640x480 palette bytes, is a golden stone wall. It is loaded, but no drawing of it was found. It is not the star field.
- **Loading picture**: `data/loadlog2.dat`, 130x161 bytes, row by row: the Bullfrog logo. 0 is empty, 254 and 255 are both drawn white. It stands in the middle of a black screen (00522c00). Above it stands the loading text, drawn twice: in palette colour 254, here grey (0x83), and again in 255, white, one pixel right and down.
- **Films**: `fmv/*.tgq`, Electronic Arts TQI video, 25 pictures a second, with stereo ADPCM sound at 22050 Hz. 320x352 with **pixels twice as wide as high**, `trailer.tgq` 320x240 with double lines. More in [app/docs/platform.md](../../app/docs/platform.md#films).

## 14. Pictures of the original
For comparing looks. Settings and versions differ and are not known.
- [Steam page](https://store.steampowered.com/app/2616430/Populous_The_Beginning/): roofs, tribe marks, towers, fences, size of people
- [Settlement and horizon](https://images.igdb.com/igdb/image/upload/t_1080p_2x/jz4wrwlvitlsuszlsco9.webp): how dense a village looks
- [Hills](https://the-beginning.b-cdn.net/wp-content/uploads/2022/01/PopTB_1_5_4044-2022-01-04-19_15_40.png): curved land, standing stones, plants, a large blue tower
- [Building site](https://i.ytimg.com/vi/MMLOns86Rr0/maxresdefault.jpg): schools and scaffolding
- [Early village](https://www.dazeland.com/images/PC-consoles/Populous3-5.jpg): proportions, fences, Warriors
- [Low camera](https://the-beginning.b-cdn.net/wp-content/uploads/2021/11/Campaigns.jpg): tower bases, hut sizes, worn ground, grass terraces, flying debris
