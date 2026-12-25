# Picture: land, models, people, sky, globe

What to build in Three.js, how it stays equal to the original, and where modern effects and mods attach. Numbers like 0046dbe0 are functions or data of `d3dpoptb.exe`. `original/docs/drawing.md` describes how the original draws. This page does not repeat it. Chapter 2 corrects it.

**Marks.** **[T]** tested here, against pictures or draw lists of the running original. **[R]** only read in the code. **[P]** a proposal, not tried.
**Units.** Map: 512 per cell. **Camera units**: half of that, 256 per cell; heights are not halved. **Original pixel**: one pixel at 640 x 480. A **tick** is 1/40 second, a **turn** 1/12 second.

**Working trial:** `/tmp/claude-0/s/029295391233/scratchpad/playable/render/`, see its `README.txt`. `www/load.js` (49 lines) reads the original files, `www/proto.js` (180 dense lines) draws land, water, models, people, simple effect sprites and sky from a memory dump of the original. Three.js 0.188.0, WebGPU and WebGL2. It is a trial to prove the method, not code to ship. Pictures: `show_1080.png` (our large picture), `w1607.png` (32:9), `d_*.png` (ours, original, difference x 4).

## 1. The short version

1. **The original's look can be matched on the graphics card, without sorting triangles on the CPU.** Four scenes from four missions were drawn by both programs from the same memory. Below the horizon the average difference is 0.6 to 1.7 of 255 in three scenes. It is 4.0 in the fourth, which is full of large sparkles: the original stores those at half size, we do not (chapter 2) [T].
2. **The trick:** the original paints back to front by the average depth of each triangle. We compute the same number in the vertex shader and give it to the depth buffer as **one constant depth per triangle**. So the paint order survives, quirks included.
3. **The world needs about ten draw calls**, however many objects there are: sky 3, land 1, models 2, everything half transparent 1, globe or overlays 1 to 3.
4. **The whole map's land texture stays on the card.** No tile cache, no coarse tiles that become sharp later. Only changed cells are baked again.
5. **Very wide screens have no holes.** All cells within 44 cells around the camera are drawn, in every view. At 32:9, drawing 60 cells instead changed no pixel by more than 8 of 255 [T, normal view]. The other views were calculated only.
6. **Smooth motion:** everything is shown between its last two turns, at the display's own rate, one tick late. Effects still change picture 40 times per second as in the original.
7. **WebGPU and WebGL2 use the same shaders**, written once in TSL. In all four scenes the scores below the horizon were equal on both [T].
8. **No speed was measured.** This machine draws in software. Only the CPU part of people was timed: 0.4 ms per picture for 5,000 people [T].

## 2. Corrections and additions to drawing.md

| Topic | What is right | |
| --- | --- | --- |
| Point numbers in faces | Count from **0**. Only "first face" and "first point" of a model count from 1 | [T] |
| `skylens.dat` | **26 rows of 81 points, two i32 each** (not 52 rows of i16). Column c, row r: `x = -(c - 40) * a(r)`, `y = b(r)`, exact to 1. It is a flat cloud plane in perspective, so more columns for wide screens are a straight continuation | [T] |
| Cloud layers | Opacity falls toward the horizon: `255 - 160 * y / horizon`. A sky of type 1 (one opaque layer) instead gets darker: `255 - 64 * y / horizon` [R] | [T] |
| Sky pictures | Shrunk while loading (004b60d0): clouds from 512 x 512 to 128 x 128, the backdrop from 128 x 128 to **16 x 16**. Both are drawn with filtering, the backdrop clamped at its edges | [T] |
| Height of the sky | The 31 points have their horizon at **180**, not at 192. Clouds end a bit below it, at 192 | [T] |
| Texture mapping | All vertices carry w = 1. So textures and light run **straight across the screen**, without perspective | [T] |
| Which model faces are see-through | Modes 4, 7, 22, 32 are blended. Mode 6, the most common after 7, and mode 3 are **opaque**: their empty texels show the colour copied into them, or black | 6, 7 [T], rest [R] |
| Large sprites | Pictures wider or higher than 64 are stored at **half size** (004608a0) and stretched again, so big glows look coarse. All pictures are first cut to their covered part | [T] with HFX 1289 |
| Standing shadow of people | Element flag 4 means: normal palette at opacity 85/255. It is not an alpha sprite | [T] |
| Edge of a land tile | With a card that can clamp, the tile runs from 0 to 1 and is clamped. The half texel inset is only for others | [T] |
| Model darkening | Per **triangle**, from its first corner. So a model has flat light, no gradients | [R] |
| Building plans and marks | Such a triangle is painted **right after** its land triangle | [R] |
| Globe light | Missing so far, see chapter 8 | [T] |

**Open:** alpha sprites have the colour (13,13,13) of 15 where `al0` and `pal0` give (14,13,13), and black hair is (1,1,0) instead of 0. The original seems to use another palette for sprite textures. Either way it is one step of 16. Nobody should "fix" this before the cause is found.

## 3. Structure

```
game state in WebAssembly memory
   | once per turn: copy what is drawn          once per picture: camera, time
   v                                             v
 tables (textures, instance buffers)  ---->  vertex shaders: blend, bend, project, paint depth
```

The picture **only reads** the state. It never writes to it. Two kinds of drawing code in the original change the state (animation steps, splashes and dust). They belong to the rules side, see chapter 9.

| File in `app/picture/` | Holds | Lines, about |
| --- | --- | ---: |
| `view.ts` | camera matrix, projection on CPU and as TSL functions, paint depth | 180 |
| `ground.ts` | tables of all corners and cells, copied once per turn, and how shaders read them | 150 |
| `land.ts`, `bake.ts`, `tiles.ts` | land mesh and water; painting of a cell; the texture of all cells on the card | 450 |
| `colours.ts`, `png.ts` | palette of the landscape, light; PNG without the browser's decoder | 130 |
| `banks.ts`, `objects.ts` | sprites, animations, model tiles; what is copied per object and turn | 450 |
| `models.ts` | triangle tables, instances, morphs, construction stages, debris | 450 |
| `sprites.ts` | people layers, effects, shadows, halo, swamp, lightning, tornado; sorting | 600 |
| `sky.ts` | backdrop, clouds, flash | 330 |
| `globe.ts`, `map.ts` | chapter 8 | 500 |
| `picture.ts`, `stage.ts` | renderer, passes, size, lost card, what mods use | 350 |

About 3,500 lines.

**Rules for all of it**

- Colours are raw screen values: textures with `NoColorSpace`, output `LinearSRGBColorSpace`, no tone mapping, no mipmaps. [T]
- One shader code for both backends. No storage buffers and no compute in the standard picture, because WebGL2 has none. Tables are data textures read with `textureLoad` in the vertex shader. [T]
- `position.z` goes from 0 to 1 on both backends; Three.js converts it for WebGL2. [T]
- Never set `depthNode` for the paint depth: writing depth per pixel makes the card slower. It is set in the vertex shader.
- The browser changes the colours of half transparent PNG pixels. Decode the `dsky` files ourselves: `DecompressionStream('deflate')` plus the five PNG row filters, about 60 lines.
- Three.js with our shaders is about 240 KB compressed [T].

## 4. Projection and paint order

### Projection

The camera matrix and presets are those of drawing.md chapter 2. `controls.md` says how they change. With `p` in camera units relative to the camera:

```
v   = basis * p
v.y = v.y - (v.x² + v.z²) * 4 * curvature / 2^32
w   = v.z + 6500
k   = scale / 65536 * 2048                         // 1274.6 in the normal view
screen x = cx + v.x * k / w      screen y = cy - v.y * k / w     // in original pixels
clip = ( w * (cx/halfWidth - 1) + v.x * k / halfWidth,
         w * (1 - cy/halfHeight) + v.y * k / halfHeight,  paint * w,  w )
```

- **While the view changes**, `scale` and the pitch come from the tribe record (`camera_scale`, and the 16 bits at 0x2e, behind the scale), the rest from the preset. The original fills the record before it moves the preset one step (0047f480, 00417510), so these two are one tick behind. With the preset's pitch or scale the land is many pixels off. [T]
- `cx`, `cy`: middle of the view plus the preset's offset. Half width and height are in original pixels.
- To compare with the original add 0.5 to `cx` and `cy` for land and models: Direct3D 5 puts pixel centres on whole numbers. [T]
- **Exact mode** takes the original's own matrix from the tribe record, and rounds `v` and rotated points down as the original does. With the original's sixteenths of a pixel on top (`View.locate`) all 1,873 corners of the land in seven scenes are where the original has them [T]; the shader leaves out that last step. A matrix from sine and cosine is up to 0.7 pixels off in the near view: the original turns in whole numbers and rounds after every step. Normal mode does not, or slow camera motion would tremble.
- Texture coordinates and light run straight across the screen in exact mode: send `value * w` and `w`, divide in the pixel shader. [T] Normal mode uses correct perspective: large fences and walls no longer bend along their diagonal.
- Positions are always sent relative to the camera cell. So 32-bit floats are enough and the map wraps without a seam.

### Paint depth

Every land and model triangle calculates its three corners in each of its three vertex shader runs, and from them its bucket (drawing.md chapter 4). Then:

```
paint = (bucket * 256 + sub + 1) / (3586 * 256)      // 0 near, 1 far
```

`sub` settles ties in one bucket. Smaller is in front. The trial used 4, 8 and more, and 240 [T]; 239 is new [P]:

| sub | What |
| ---: | --- |
| 4 | sprites, shadows, effects |
| 8 to 208 | model faces: 8 + number of the face in the model |
| 239 | building plans and marks on the land |
| 240 | land |

The largest value is 918,016, so a 24-bit depth buffer has 18 steps for each. All three corners get the same depth, so nothing depends on how a card interpolates.

This rule is right inside a cell. Between two cells the original takes the one queued first. That case only matters when two objects of different cells overlap in the same bucket of 16 depth units. No visible case was found in the four scenes.

### Passes

| # | What | Depth test | Depth write |
| ---: | --- | --- | --- |
| 1 | sky: backdrop, two cloud layers | at far depth | no |
| 2 | land and water | yes | yes |
| 3 | models, solid texels | yes | yes |
| 4 | models of mode 7, soft edge texels (opacity between 0.004 and 0.996) | yes | no |
| 5 | overlays on the land | yes | no |
| 6 | **the sorted list**: sprites, shadows, bolts, and faces of modes 4, 22, 32 | yes | no |
| 7 | selection box, brackets, halo | no | no |

Pass 3 and 4 together replace the original's sorting of leaves and fences. The trial still draws flames (modes 4 and 32) there, and small black dots appear where two flames cross. So those few faces, 193 of 11,435, go into the sorted list instead [P].

**The sorted list** is one instanced draw. The card paints instances in their order, so half transparent pictures blend correctly. The CPU sorts by bucket with linked lists, exactly the original's method: 3,585 heads, the last one added is painted first. No comparison sort, no garbage.

`Mesh.renderOrder` sets the order of the passes, and all meshes have `frustumCulled = false`.

## 5. Land and water

### On the card

| Table | Size | Changes |
| --- | --- | --- |
| `corners`: height and light now and one turn ago | 128 x 128, 4 floats | every turn (262 KB) |
| `cells`: bits for diagonal, footprint, sea, "models follow the ground"; map height | 128 x 128, 4 floats | when a cell changes (262 KB) |
| `land`: baked colours | 4096 x 4096 RGBA8, 32 texels per cell (64 MB); 2048 x 2048 as low quality | changed cells |
| `water` | 256 x 256 RGBA8 | per level |

Practically every device we target allows 4096. If not, use 16 texels per cell.

### Drawing

One instance per cell, 6 vertices, no index buffer. The instance is the cell's offset to the camera cell. The list is a disc of 44 cells radius: 6,077 cells, 12,154 triangles. It never changes. The vertex shader reads the three corners, picks the diagonal, drops back faces and calculates light, darkening and paint depth.

- Corner height and light: exactly drawing.md chapter 5. On land the map height, and 32 plus the upper 6 bits of `cell.building`. On other corners the two samples of `watdisp`.
- The pixel shader takes the texel inside its own cell only: `cell * n + clamp(uv * n, 0.5, n - 0.5)`. This gives the original's edges between tiles. [T]
- Sea cells use the water texture: `(cell & 7) * 32 + uv * 32`. Cells with fog in missions 9 and 18 use land tiles instead.
- Light below 32 multiplies, light above adds the warm glow.

**How far one sees** [calculated from the formulas, for flat ground, in cells]:

| View | 4:3 | 16:9 | 21:9 | 32:9 |
| --- | ---: | ---: | ---: | ---: |
| 0 normal | 14 | 14 | 14 | 16 |
| 3 near | 11 | 12 | 12 | 12 |
| 2 high | 10 | 12 | 14 | 21 |
| 4 toward the globe | 17 | 21 | 26 | 39 |

Hills and towers behind the edge rise a little above it. 44 covers them all, and more than the original's 39 cells forward.

### Baking tiles

Three steps: the formula of drawing.md chapter 5 up to the palette number, then the `FADE` row for fog and footprints (`32 + min(12, 3 * marks)`), then the palette. Footprints are not in yet; they come with step 13.

Changed cells are packed side by side into one staging texture of 16 x 16 cells. One instanced draw copies them to their places in the big texture. The whole map goes the same way when a mission loads, in 64 draws.

- A cell changes when its own or a neighbouring corner's height, `darkness` or `cliff` changes, or its fog. Reading all corners and comparing them takes about 0.4 ms per turn. We do not need the original's "tile outdated" bits.
- `add_footprints` 004bf630 is an import: it tells the picture "marks at x, y". The picture keeps the ring of 65,536 marks and at most 1,500 per cell.
- Cost in TypeScript on this busy machine: 7 µs per cell at 32 texels, 0.12 s for the whole map [T, Node]. 200 people on the move touch some 200 cells per turn, that is 1.4 ms. A version in C is not needed.

The original's coarse 8 x 8 tiles for cells it had no time for are not copied. The globe needs an own small 1024 x 1024 texture.

## 6. Models

### On the card

All models of the bank in two float textures: **points** (scaled x, y, z) and **triangles**, 4 texels each:

| Texel | Content |
| ---: | --- |
| 0 | three point numbers, tile + flags (tribe tile, calculate the normal, blended) |
| 1, 2 | three texture coordinates; depth bias of model + face; light kind (shaded, full white, flat colour); face number |
| 3 | brightness for each of the four quarter turns, already looked up |

The tiles are a texture array of 256 layers of 32 x 32, repeating, filtered, coordinates `uv * 31/32 + 1/64`. Animated tiles (flames) copy one layer per tick.

### Drawing everything with one call

An instance is **a piece of up to 32 triangles of one object**, not a whole object. The vertex shader finds its triangle from `instance.first + vertexIndex / 3`; unused ones collapse. So huts, trees and boats are one draw call, and nothing is grouped by model. The four scenes had 1,800 to 4,400 model triangles in 74 to 166 pieces [T].

- **Object record**, written once per turn: position and angle now, change per turn, tilt, roll, scale, first point of two shapes and the mix between them, tribe, stage bit, hover, flags.
- **Piece list**, written once per picture: object number, first triangle, count. Only objects within 44 cells.
- **Following the ground:** points over cells with flag 0x20000 take the land's height there, with the same split of the cell. [T]
- **Light:** `28 + (15 * dot >> 16)` from the table, or from a normal calculated in the shader when face flag bit 0 is set. [T]
- **Morphs:** two point lists and a mix value per object. The original writes the result into the shared model; ours are independent, so two stone heads can move differently.
- **Construction and damage:** a stage bit per object. A cut face takes tile 250 and shows both sides.
- **Hover:** grey 0xc8 or white instead of light and glow, no darkening.
- **Blast wobble:** counts pictures in the original. We use ticks: three steps of 25 ms.
- **Debris** (kind 12): one triangle or quad each, in the same tables, with its own rotation.

Models on the control panel and in the encyclopaedia use the same tables with the flat projection of drawing.md chapter 6. They are drawn into a corner of the world canvas and copied into a small one for the interface (`plan.md` 8). Three.js can only draw into a second canvas itself with WebGPU, not with WebGL2 [T].

## 7. People, effects, shadows

### On the card

Two textures of 2048 x 2048, two bytes per texel: **the original byte and "covered or not"**. 7,953 people pictures and 1,615 effects hold 5.4 million pixels, 17 MB. The palette is a 256 x 1 texture. The caller decides how a byte is read (palette or colour with opacity), as in the original. A new landscape changes only the palette. Mods with full colour use a third texture.

### Per turn, per person

From `vstart`, `vfra`, `vele` build once, at start, a table "animation frame - list of layers". Per turn copy for each person: place, change, frame, tribe, clothes, flags. Direction depends on the camera and is chosen per picture.

### Per picture

Blend, project, bucket, sort, write: `x, y, width, height, source rectangle, colour, opacity, paint depth`, 48 bytes per layer. In a village scene all 23 visible rectangles had the same place, size and order as the original's [T].

- **Size:** fixed original pixels in views 0 and 2, times the screen scale. The Shaman 280/256. Views 3 and 4 scale by distance (00476090).
- **Rounding:** the original cuts the anchor to whole original pixels. We round to whole **screen** pixels: sharp, and three times finer at 1440p.
- **Sharp but not jagged:** scale by 2.25 or 3 with "sharp bilinear": the pixel shader blends only within one screen pixel at each texel edge. Four reads, premultiplied by coverage. [P] The trial shows plain hard texels.
- **Half transparent** pictures: opacity from the low 4 bits, colour from `AL`, times the tint.

### Other commands of the list

| Thing | How |
| --- | --- |
| Shadows (HFX 22, 70, 71) | sprites at 85/255, bias -192 instead of -300 |
| Swamp, halo, insects, tornado, swarm | more sprites, numbers in drawing.md |
| Lightning | quads between points; the 32 x 32 blue texture is calculated (004b7de0). Branches: random numbers from **our own** generator, new ones per tick |
| Reward pictures and flights | sprites and pieces of models above all; 20 steps per second, blended |
| Drag box, brackets, markers | drawn last; `controls.md` says when |

**Limits:** the original stops drawing when its memory for commands is full. We do not. Buffers start at 8,192 layers and double when needed.

## 8. Sky, globe, minimap

### Sky

31 points and 42 triangles per layer at 0058f910 and 0058fa08, 640 wide with the horizon at 180, stretched to the horizon row. Coordinates with our own turn and drift are equal to the original's to four digits [T]. The average difference is 0.1 to 1.4 of 255 when the original's card gets the sky in full colours; with its 16 bits it is 1.5 to 6.5 [T].

- One mesh and one draw for backdrop, both layers and the flash. The shader mixes them.
- The original stretches the sky over the whole screen, also behind the control panel.
- **Wide screens:** eight more columns of 130 at each side, with the lens formula continued. For windows taller than 480 it goes on upward: `1/b(r)` is close to a straight line. These rows shrink with the horizon like all others, so they reach far up, or a gap shows above them while the view changes to the high one. The backdrop is mirrored at its sides, and its first row goes on above.
- **Below the horizon** the cloud plane goes on for 48 units and its opacity falls to 0. Below that only the lowest row of the backdrop shows. At 32:9 the land's edge falls to row 349 at the sides [T].
- `x`, `y` and angle of the sky are smooth values of ours: half the camera's turn, all of its way, wind 17 and 9 units per 512 of the sky clock. They start from what the memory holds.
- Full size pictures in normal mode, the shrunk ones in exact mode. In three of the cloud pictures the last row does not fit to its neighbours. The original's shrinking hides that; we replace that row in the full pictures.
- No sky picture (mission 18): one opaque layer from `sky0-g.dat`, its numbers plus 112. It is dithered, so we always shrink it like the original.

### Globe

A disc of the wrapped map: 128 x 128 cells as one grid mesh, projected in the vertex shader (drawing.md chapter 10), with the 1024 x 1024 globe texture. Its light, for a point `px, py` from the middle in disc radii, y down, and `d = px² + py²`:

```
n = 0.8 * sqrt(1.05 - d) + 0.4 * px - 0.4 * py
L = max(0.4 * n, -0.2) + max(0, 2 * (d - 0.9)) + 0.2 * n^4 + 0.4
v = clamp(L * 64, 20, 63) * 8                      // while it opens: blended toward 32 * 8
colour = texture * min(v, 255) / 255 + white * min(255, (v - 352)² / 200) / 255   // second part only above 352
```

All 3,594 vertices of a globe picture had exactly these values [T]. We calculate it per pixel, which is smoother. Markers and circles are sprites and lines in screen space. Stars are points, scaled with the screen.

### Minimap

A 128 x 128 texture, one texel per cell, colour formula in drawing.md chapter 11, updated with the baked cells. Drawn into the world canvas at the place of the map, under a hole in the control panel, scrolled and turned in the shader. Markers are drawn over it, also turned. Two bugs of the original are listed fixes: the building dot takes the size of the object before it, and dots sit 3 cells off.

## 9. Time

### Clocks

| Clock | Rate | Drives |
| --- | --- | --- |
| turn | 12 per second | rules, people's animation, waves |
| **tick** | 40 per second | `frame_counter`, `step_animations`, flames, halo, lightning, blink, globe steps |
| picture | display | blending, camera, sorting |

`controls.md` takes 40 as the truth as well. In script flights a tick is 41 ms, while a reward flies 50 ms (`plan.md` 5). The game loop does, for each tick that is due: counter + 1, the turns that are due, `step_animations`, `step_animated_tiles`. This is the original's order. At 144 pictures per second most pictures have no tick, at 30 some have two. So effects run at the original's speed on every display.

**Belongs to the rules side, not to the picture:** `step_animations` (rules read its results), and the splashes and dust that drawing creates (004708d0). They take object numbers. **[P]** A small C function once per tick does this for the objects in the original's own drawn area, from the camera values in the tribe record. Then the size of a window cannot change the game.

### Blending

A turn runs at the first tick after its time, up to 25 ms late. If the picture used that moment, people would move unevenly: 3 ticks, 3 ticks, 4 ticks. So **the picture shows the time "now minus one tick"**:

```
a = clamp((now - 1 tick - due time of the shown turn) / 83 ms, 0, 1)      // 1000 / 12, cut off as in the original
place = place - velocity * (1 - a)
```

The velocity is the way of the last turn, so this goes from the last place to the present one. The original does the same with counted pictures; it shakes when the rate changes, and ours cannot.

| Blended | Jumps |
| --- | --- |
| x, y, height of objects with flags3 0x100 | objects without that flag, new objects (velocity 0), place more than 2 cells away |
| angle of models (`angle_change`, short way around) | frame of an animation, direction of a person |
| shadow: x, y; height from the ground there | palette, tribe, stage, model number |
| morph mix, blast wobble | cell flags, diagonal, tile colours |
| waves, land height, local light (from the two copies in `corners`) | opacity and size steps of effects |
| camera, sky, globe, reward flights | footprints |

- At more than one turn per tick keep the place of the last shown turn ourselves and blend from there. The original lets people jump.
- **Pause:** `a` stops where it is. The original jumps back one turn.
- A dropped or hidden page: skip ticks after 0.25 s, never catch up with the picture.

### Work per picture

Camera values, `a`, the piece list and the sorted list. Everything else is per turn. All arrays are made once and grow by doubling. No objects, closures or array methods in the loop. Uploads use the used part of a buffer only (`addUpdateRange`).

## 10. Screen sizes

```
S = min(view width / 540, view height / 480)          view = screen without the control panel
```

The original's 540 x 480 view sits in the middle, scaled by S. Whatever remains shows more world at the sides, or more sky and ground above and below.

**This differs from the original on purpose.** Its large modes keep people and huts at the same number of pixels and show far more land; at 1920 x 1080 this leaves black areas at the sides of the land [T, `draw/b80.png`]. Pictures for 1280 x 1024 have their own presets. We take the 640 x 480 record for all sizes, so the game looks and plays as the owner knows it, only sharper. A "see more" slider is simply a smaller S.

- `S` may be any number. Whole and half steps look best for people.
- The pixel ratio of the display is part of the canvas size. Let the player lower the resolution of the world to 75 or 50 % without touching the interface.
- Check size and pixel ratio every picture. Moving to another monitor sends no event.
- A lost card (sleep, driver, too much memory) takes all textures with it, and a lost canvas never works again. Then a new canvas takes the place of the old one, and all layers are built again from the game's memory. Tried twice in a row with both backends: the picture is the same [T]. So nobody may keep the canvas or a texture outside the layers.

## 11. Where we do not match exactly

| What | Why |
| --- | --- |
| 16-bit colours of 1998 (5-6-5 for land, 4-4-4-4 for models and people) | not wanted. We use the full palette. The test switch cuts colours the same way |
| Smooth places instead of whole pixels, correct perspective on textures | needed for smooth motion; exact mode has the old way |
| Far land first coarse, then sharp | a weakness of the tile cache |
| Sprites above 64 pixels keep their full size | the original halves them to save memory. Glows look finer, not different |
| Edges are smoothed (4 samples) | jagged edges are not a look anyone misses; can be switched off |
| Two objects of different cells in the same bucket | may swap. Not seen in the tests |
| Picture while the frame rate changes, first second, pause | the original jumps |
| Lightning branches, sparkles by chance | random by design |
| Colour of alpha sprites, one step of 16 | open question, chapter 2 |
| Nothing missing when very much is on screen | the original stops drawing |

**Exact mode** is one switch, `&exact` in the address: floor, w trick, shrunk sky pictures, halved large sprites, no smoothing. The window has to be 640 x 480. Land has 32 texels per cell as in the reference pictures. Colours are not cut: the reference pictures have them in full, except for sky and water as long as `judge/display.py` cuts those. It exists for the tests and is not a player option.

## 12. Modern options

Off by default. None is built now. What the first version must already do for them:

| Prepared now | For |
| --- | --- |
| Vertex shaders are built from three functions: `worldPoint` (flat map, blended), `bend`, `paint`. | shadow maps use only the first |
| `worldPoint`, normal and real distance are available to every material | light, fog, ambient occlusion |
| The final picture goes through one Three.js post processing chain, which is empty by default and then costs nothing | bloom and so on |
| Colour, light and distance are separate steps in the material | replace one of them |
| Tile baking can leave out the painted shadow of buildings (`object_shadow` in `darkness`) | real shadows would double it |

**Important:** the depth buffer holds the paint order, not distance. Effects that need distance get it as **second output** of the materials (view distance and normal, half floats). It is written only while such an option is on.

| Option | How | Cost |
| --- | --- | --- |
| Smooth edges | multisampling, on by default. With WebGPU it ran in the trial [T] | low |
| Real shadows | one map of the visible 44 cells from the sun's fixed direction (1,1,1); land and models cast; people as upright cards. Replaces shadow sprites and the painted shade | medium |
| Lights | list of up to 32 lights per picture: place, height, colour, radius. The rules' `terrain_light` records come first, then fires, Firestorm, Lightning, shots. Per pixel on land and models | medium |
| Water | replaces only the colour of sea pixels: moving normals, sky reflection from the cloud plane, foam from the coast bits. Waves and coast stay where the rules have them | medium |
| Ambient occlusion | at half size from distance and normals, only on land and models | high |
| Bloom | from full white faces, alpha sprites and glow above 32, not from bright sky | low |
| Fog | replaces "darker with distance" by a mix toward the sky's colour at the horizon. Also removes black silhouettes of far towers | none |
| Finer textures | tiles, sprites and land details from mods | memory |

Light and blending in the standard picture use raw screen values. The options calculate in linear light and convert back at the end, so they need no second set of textures.

Three levels for weak devices: resolution of the world, 16 or 32 texels per cell, multisampling.

## 13. Mods

Mods get `api.picture`, the same object our own code uses. Everything a mod adds is removed when it is switched off. [P]

```js
api.picture.sprites.set('hfx', 1057, image, { scale: 4 })      // replace; or .add(image) gives a new number
api.picture.tiles.set(92, image)                               // model tile, any square size
api.picture.models.set(45, { points, faces })                  // the original's fields by name
api.picture.models.add('zeppelin', await api.gltf('ship.glb')) // gives a number for object.sprite
api.picture.land.detail(bank, bytes)                           // or replace disp0-X.dat as a file
api.picture.shade('land.colour', (colour, at) => colour.mul(at.wetness))
api.picture.effects.add('embers', { on: 'spell:firestorm', make(ctx) { ... } })
api.picture.lights.add({ x, y, height, colour, radius, turns: 6 })
api.picture.passes.add('grain', { after: 'world', node })
```

- **Shader hooks** are functions from node to node. Names: `land.height`, `land.colour`, `water.height`, `water.colour`, `model.point`, `model.colour`, `sprite.colour`, `sky.colour`, `distance`, `final`. They are chained in mod order and the material is built once, before the mission starts. `at` offers: cell, place on the map, height, distance, time, light, normal, tribe.
- A hook that fails to compile is dropped, the material is built again without it, and the mod gets the message.
- **Own objects:** `effects` gets a Three.js group plus `ctx.place(x, y, height)`, which applies bend and projection, and `ctx.paint(bias)` for the right order. Any mesh whose material uses these two sits correctly in the world.
- **Replacing a file** (`files/data/hfx0-0.dat`) works without code, because all loaders read through `files.read`.
- Models from glTF need one texture and triangles only. Up to 65,535 points per model.
- More than 256 tiles: the array grows. WebGL2 promises only 256 layers, real devices have 2,048 as a rule. If one has fewer, the mod's tiles are refused with a message.
- One larger tile makes all layers larger: 128 x 128 for 256 tiles is 16 MB, 256 x 256 is 64 MB.
- New picture numbers start at 0x4000, so they cannot meet the original's.

## 14. File formats

In drawing.md with the corrections of chapter 2. In short, as the trial reads them [T]:

| File | Reading |
| --- | --- |
| `pal0-X` | 256 x {r, g, b, 0} |
| `hspr0-0`, `hfx0-0`, `point0-0` | `PSFB`, u32 count, {u16 w, u16 h, u32 offset}; rows: 0 ends, -n skips, n copies |
| `vstart-0.ani` | {u16 first frame, u16 mirrored}, 8 directions per animation |
| `vfra-0.ani` | {u16 first element, u8 w, u8 h, u16, u16 next frame} |
| `vele-0.ani` | {u16 sprite * 6 from 1, i16 x, i16 y, u16 flags, u16 next}; flags: 1 mirrored, 4 opacity 85/255, bits 4 to 8 kind, 9 and up variant. The first element is painted first |
| `objs0-N` 54 bytes | +0 u16 flags, +2 u16 faces, +4 u16 points, +6 i8 bias, +12 u32 scale, +16 u32 first face (from 1), +24 u32 first point (from 1) |
| `facs0-N` 60 bytes | +2 u16 tile, +4 u16 flags, +6 u8 points, +7 u8 mode, +8 u32 u, v x 4 (2^21 = 1), +40 i16 point x 4 (**from 0**), +48 u16 normal x 4 quarter turns, +58 i8 bias, +59 u8 stage bits. A quad is points 0,1,2 and 0,2,3 |
| `pnts0-N` 6 bytes | i16 x, y (up), z; times scale, >> 8 |
| `bl320-X` | 256 bytes per row, tile t at (t % 8 * 32, t / 8 * 32); alpha tiles as listed in 005d2910 |
| `bigf0`, `cliff0`, `disp0`, `fade0`, `al0`, `watdisp` | plain byte tables |
| `skylens.dat` | 26 x 81 x {i32 x, i32 y} |
| `dsky0-Xb`, `X1`, `X2` | PNG: 128 x 128 without, 512 x 512 with opacity |
| `vconfig0.dat` | 50 x 94 bytes. We use the five records of 640 x 480 |

Models turn by `x' = x cos + z sin`, `z' = z cos - x sin` with the object's angle. [T]

**From the program itself** (until they are C arrays with names): `draw_types` 005a6af8, `terrain_categories` 005aa328, `tile_has_tribe_versions` 005aa218, `tile_is_alpha` 005d2910, `tribe_palette` 005a89c8, sky grid 0058f910 and 0058fa08, shield pieces 0059d9d8, swamp 0059d980. The animated tiles come from `anibl0-N.dat`.

## 15. Speed

**Goal:** 144 pictures per second at 1440p on a mid-range card, 60 on an older laptop. One picture may then take 6.9 or 16.7 ms.

| Part | Amount | Remark |
| --- | --- | --- |
| Land | 12,154 triangles, 3 corners each | the same every picture |
| Models | up to about 25,000 triangles in a large town (guess; tests had 4,400) | |
| Layers of people and effects | 256 in the sparkle scene; 12,500 for 5,000 people | small on screen |
| Upload per turn | corners 262 KB, objects about 130 KB, changed tiles up to 1 MB | 12 per second |
| Upload per picture | 48 bytes per layer, 12 per piece | |
| Memory of the card at 1440p | about 90 MB of textures with 32 texels per cell (40 MB with 16), plus about 130 MB for a smoothed picture (45 MB without) | calculated |

CPU per picture for people, measured in Node while other work ran [T, `bench.mjs`]: 500 people 0.05 ms, 5,000 people 0.4 ms, 20,000 people 1.4 ms.

The pixel work is small: two texture reads for land, one for models, five for people. So the resolution decides, not the number of people. If a laptop is too slow, lower the world's resolution first.

**For thousands of people later:** no table assumes 2,000 objects. The object record has a 32-bit number. Animation lookups are per turn. Only the sort is per picture, and it grows in a straight line.

The developer menu's speed test shows: time of rules, picture CPU, picture GPU (`timestamp-query` where the browser has it), draw calls, uploads, and garbage collections seen as pictures longer than two others.

## 16. Tests

**Reference:** `cap.py` and `cap2.py` start a mission in the emulator, hold the camera at a place, leave out the interface, and save the picture, the list of draw calls and the memory at the start of drawing. About 10 to 40 seconds per scene. Our picture is made from **the same memory**, so nothing needs to be equal by luck. The emulated card has 16-bit textures. Its option for 32-bit pictures is broken and must not be used.

Two comparisons:

1. **Numbers,** in Node, no browser: our list of sprite rectangles (place, size, order) must be equal; projected model corners within 1/16 to 1 pixel; land corners within 1/16.
2. **Pixels,** in Chromium, exact mode, 540 x 480 beside the control panel.

**Land, water and sky alone** [T]: the original drew 37 scenes without objects and interface, and sky and water in full colours. These are the starts of all 25 missions, the near and high views, four pictures while the view changes, another angle, and the trial's four places.

| Area | Now | Limit |
| --- | --- | --- |
| Land, from 7 rows below the horizon: average difference | 0.4 to 1.4 | 2.0 |
| Land: pixels off by more than 32 | 0 to 0.09 % | 0.5 % |
| Sky, to 38 rows above the horizon: average | 0.1 to 1.4 | 2.0 |
| WebGPU against WebGL2 | at most 1 of 255 in any pixel, in 15 scenes | 0.1 % off by more than 32 |

What is left are footprints, single pixels on the edges of triangles, and the fine places of texture, which the original's card takes from corners cut to 1/16 pixel.

**With models and people,** the trial's numbers for the starts of missions 1, 5, 10 and 22:

| Area | Now | Limit to start with |
| --- | --- | --- |
| Below row 195: average difference | mission 5: 0.6, 22: 1.0, 10: 1.7, 1: 4.0 | 2.0 |
| Below row 195: pixels off by more than 32 | 0.12, 0.16, 0.36, 1.61 % | 0.5 % |

The scene with 1.6 % is the one with large sparkles. For it, exact mode needs the halved sprites too. The exact way of halving is not known yet; the average of the covered texels came closest. The rest is edge pixels, chosen differently by another rasteriser, and the Shaman, whose picture is enlarged and filtered.

Chromium needs `--enable-features=Vulkan --use-vulkan=swiftshader --use-webgpu-adapter=swiftshader` for WebGPU without a graphics card. Without them everything WebGPU draws stays black.

**Scenes needed,** about 30: each view preset at two angles; a change of view half way; globe closed, half open, open; each landscape bank once; coast and fog (missions 9, 18); construction stages 0 to 3 and damage; each spell at three moments; tornado, swamp, shield, Bloodlust, ghost, flying people; boats and balloons; hover, plan, marks; a crowd of 200; stone heads and Angel.

**Without the original:** wide windows show no sky below land (paint it magenta and count: none at 1920 x 1080 and 3440 x 1440 in missions 1 and 10, in views 0, 2, 3 and 4 at two angles each [T]); 40, 60, 144 and uneven pictures give the same places for the same time; 1,000 pictures make no garbage worth mentioning; a mission loaded ten times keeps its memory.

The pictures of the original are game art. Whether they may lie in the repository goes with the owner's decision on the original files (`platform.md`). Until then the comparison runs where the game is installed, and `pnpm run check` stays without it.

## 17. Order of work

1. `assets`, `view`, `land`, sky. Test 1 and 2 for four scenes.
2. Models, people, effect sprites, blending. **Mission 1 moves.**
3. Overlays, hover, construction, shadows, all effects of chapter 7.
4. Globe, minimap.
5. Hooks for mods with one example; levels for weak devices.
6. Modern options, one at a time.

**Needed from others**

| From | What |
| --- | --- |
| Connection | read access to the state; `turn`, `order_turn`, `frame_counter`; loop with 40 ticks; due time of the last turn |
| Rules in C | `update_cell_shading`, splashes and dust per tick; `add_footprints` as an import |
| Controls | camera with fractions, view presets while they blend, hover and shake |
| Interface | place of the view, canvas for the minimap and for models on the panel |
| Gives to controls | `project`, `unproject`, and the sorted list with rectangles and buckets for picking |

## 18. For the owner to decide

1. **Same section of the world on every screen size, scaled up?** I recommend yes, with more at the sides. The original's own large modes show much more land with tiny people.
2. **Smooth edges on by default?** I recommend yes, with a switch.

## 19. Not checked

- Speed on any real graphics card, Safari, Firefox, tablets.
- In the trial are **not** drawn: ground shadows, halo, swamp, lightning, tornado, debris, construction stages, morphs, overlays, hover, footprints, globe, minimap. Their rules come from drawing.md and the code.
- View 4 as a picture of the original. Views 2 and 3 and four moments of a change (two to near, two to high) were compared for land and sky.
- Blending, the one tick delay, sharp bilinear, the single sorted list with model faces.
- A second output for distance next to our paint depth, shadow maps, and all other options.
- All of chapter 13.
- Whether real cards of 1998 drew land edges with clamping or with the inset.
- Mode 3, 22 and 32 faces and the glow of building lights in a picture.
