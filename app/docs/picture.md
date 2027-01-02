# Picture: land, models, people, sky, globe

What to build in Three.js, how it stays equal to the original, and where modern effects and mods attach. Numbers like 0046dbe0 are functions or data of `d3dpoptb.exe`. `docs/original/drawing.md` describes how the original draws. This page does not repeat it. Chapter 2 corrects it.

**Marks.** **[T]** tested here, against pictures or draw lists of the running original. **[R]** only read in the code. **[P]** a proposal, not tried.
**Units.** Map: 512 per cell. **Camera units**: half of that, 256 per cell; heights are not halved. **Original pixel**: one pixel at 640 x 480. A **tick** is 1/40 second, a **turn** 1/12 second.

## 1. The short version

1. **The original's look can be matched on the graphics card, without sorting triangles on the CPU.** Four scenes from four missions were drawn by both programs from the same memory. Below the horizon the average difference is 0.6 to 1.7 of 255 in three scenes. It is 4.0 in the fourth, which is full of large sparkles: the original stores those at half size, we do not (chapter 2) [T].
2. **The trick:** the original paints back to front by the average depth of each triangle. We compute the same number in the vertex shader and give it to the depth buffer as **one constant depth per triangle**. So the paint order survives, quirks included.
3. **The world needs about ten draw calls**, however many objects there are: sky 3, land 1, models 2, everything half transparent 1, globe or overlays 1 to 3.
4. **The whole map's land texture stays on the card.** No tile cache, no coarse tiles that become sharp later. Only changed cells are baked again.
5. **Very wide screens have no holes.** All cells within 44 cells around the camera are drawn, in every view. At 32:9, drawing 60 cells instead changed no pixel by more than 8 of 255 [T, normal view]. The other views were calculated only.
6. **Smooth motion:** everything is shown between its last two turns, at the display's own rate, one tick late. The original moves only what has a velocity. Ours moves all: also stones that rise, trees that grow, buildings that shake, boats that rock, shots, sparks, and people who are put somewhere near. A match that goes back finds people in other places: they are drawn where they were seen and glide from there (`Game.asides`). Effects still change picture 40 times per second as in the original.
7. **WebGPU and WebGL2 use the same shaders**, written once in TSL. In all four scenes the scores below the horizon were equal on both [T].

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
| Large sprites | All pictures are first cut to their covered part. If that is wider or higher than 64, it is halved until it fits (004608a0) and stretched again, so big glows look coarse. **Nothing is averaged** (00476cb0): of the rows every 2nd stays, from the first of the picture on, and of each run of texels the first and every 2nd after it | [T], all scenes with glows, dust and lava |
| Sprites that are not in their own size | Their texels are blended, from half a texel inside the left and top edge to half a texel inside the right and bottom one. Pixels that are less than half covered are left out, but not in pictures with opacity | [T] near views |
| Insects | `data/d3d/insect.png`, 14 x 14 texels on a triangle of 7 x 7 pixels, 5 left of and 10 above their place, in a colour of the palette | [T] |
| Lightning | A strip 8 wide with opacity 200/255, and branches 4 wide without it. The texture's u goes from 0.2 to 0.8 across, so the light rises to the middle: `15 * min(x, 31 - x, 15)`, blue `0xc0 +` a quarter of it. Corners are rounded up to whole pixels | [T] |
| Things without blending | Insects, debris, bolts, tornadoes, building smoke and models lit from below stand where they are, not one turn behind like all others | [T] |
| Debris | The second half of a square is darkened with the distance twice | [T] |
| Standing shadow of people | Element flag 4 means: normal palette at opacity 85/255. It is not an alpha sprite | [T] |
| Edge of a land tile | With a card that can clamp, the tile runs from 0 to 1 and is clamped. The half texel inset is only for others | [T] |
| Model darkening | Per **triangle**, from its first corner. So a model has flat light, no gradients | [R] |
| Building plans and marks | Such a triangle is painted **right after** its land triangle | [R] |
| Globe light | Missing so far, see chapter 8 | [T] |
| Colour 15 of alpha pictures | The file `al0` is not used for it: 004bdb50 computes it again as the **first colour of the palette**. Checked in six landscapes | [T] |
| People outside the drawn land | The original leaves out everybody whose cell is not in its drawn part of the map. When the camera has just turned or jumped, that part is old for a moment, and people in the middle of the picture are missing (`panel-stone-head`). We draw them, but not in exact pictures | [T] |
| Light of faces that calculate their normal | The direction is rounded to 32 steps around and 32 up and down, then looked up. Both halves of a square have the light of the first | [T] |
| Frames of some Preachers | An animation can count on beyond its last frame. The original then takes the frames that lie behind it in memory, those of the next animation (`turned`, `fight-big`). We do the same | [T] |
| Size of people in near and moving views | 00476090 gets the number of the bucket **plus one** | [T] |
| Mirrored pictures | The original's card takes each texel one pixel later than ours, because of its pixel centres. Exact mode does the same | [T] |

## 3. Structure

```
game state in WebAssembly memory
   | once per turn: copy what is drawn          once per picture: camera, time
   v                                             v
 tables (textures, instance buffers)  ---->  vertex shaders: blend, bend, project, paint depth
```

The picture **only reads** the state. It never writes to it. Two kinds of drawing code in the original change the state (animation steps, splashes and dust). They belong to the engine side, see chapter 9.

| File in `app/picture/` | Holds |
| --- | --- |
| `view.ts` | camera matrix, projection on CPU and as TSL functions, paint depth |
| `ground.ts` | tables of all corners and cells, copied once per turn, and how shaders read them |
| `land.ts`, `bake.ts`, `tiles.ts`, `cells.ts`, `copies.ts`, `footprints.ts` | land mesh and water; painting of a cell; the texture of all cells on the card, and its smaller copies; where people have walked |
| `looks.ts`, `settings.ts` | the player's choices for the picture, their standard values, names and hints (chapter 12) |
| `relief.ts`, `finer.ts`, `finer-worker.ts`, `crisp.ts` | land finer than its files; tables and tiles enlarged once, in a thread of its own; texels as clean squares |
| `thread.ts` | a question to another thread, and what happens if no answer comes |
| `hd/` | the look 2D-HD, only loaded for it: `2d-hd.md` |
| `final.ts`, `tube.ts` | what lies between the world and the window: another number of pixels, smoothed edges, a tube |
| `colours.ts`, `png.ts` | palette of the landscape, light; PNG without the browser's decoder |
| `banks.ts` | sprites, animations, model tiles, triangles and points |
| `objects.ts` | the objects around the camera in the original's order, and their places between two turns |
| `records.ts` | what the shaders know of each model; places of its triangles and light for the processor |
| `models.ts` | shader and draw call of the closed faces, models for the interface |
| `sprites.ts` | people, effects, tornadoes and smoke |
| `size.ts` | how large sprites are, and whether they stand on whole pixels |
| `sorted.ts` | the sorted list and its shaders |
| `finished.ts` | whole people and effects in their own colours, for all looks but round outlines |
| `plain.ts` | people who are only their picture, which stay known from picture to picture |
| `walkers.ts` | the same people in a crowd: the card places them |
| `shadows.ts` | shadows, swamp, the ring of a spell's reach |
| `spells.ts` | lightning, insects, debris |
| `overlays.ts` | places for buildings, plans, selection box, brackets, beam of light |
| `pick.ts`, `facet.ts` | what is under the pointer; a triangle of the land for the processor |
| `sky.ts` | backdrop, clouds, flash |
| `globe.ts`, `globe-land.ts`, `small.ts`, `stars.ts`, `disc.ts` | world view, its land, stars and projection |
| `globe-mesh.ts`, `whole-map.ts` | the original's triangles of the globe and pixels of the round map, for exact pictures |
| `marks.ts` | everything that lies on the globe |
| `space.ts` | the star map |
| `map.ts`, `dots.ts` | round map and its dots |
| `flat.ts`, `moving.ts` | lists of flat shapes and pictures; places between two turns on both maps |
| `over.ts`, `sheets.ts` | the interface over the world: its painted sheets on one texture, and what flies between them |
| `heard.ts` | what of the world is in view, for the sound |
| `picture.ts`, `stage.ts` | renderer, passes, size, lost card, what mods use |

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
clip = ( cx/halfWidth - 1 + v.x * k / halfWidth / w,
         1 - cy/halfHeight + v.y * k / halfHeight / w,  paint,  1 )
```

- **While the view changes**, `scale` and the pitch come from the tribe record (`camera_scale`, `camera_pitch`), the rest from the preset. The original fills the record before it moves the preset one step (0047f480, 00417510), so these two are one tick behind. With the preset's pitch or scale the land is many pixels off. [T]
- The shader divides by `w` itself. If the card did, two triangles with the same `paint` would get depths that differ by a rounding, and their order would be noise. A triangle with a corner behind the eye gets a depth beyond the far end and is not drawn.
- `cx`, `cy`: middle of the view plus the preset's offset. Half width and height are in original pixels.
- To compare with the original add 0.5 to `cx` and `cy` for land and models: Direct3D 5 puts pixel centres on whole numbers. [T]
- **Exact mode** takes the original's own matrix from the tribe record, and rounds `v` and rotated points down as the original does. With the original's sixteenths of a pixel on top (`View.locate`) all 1,873 corners of the land in seven scenes are where the original has them [T]; the shader leaves out that last step. A matrix from sine and cosine is up to 0.7 pixels off in the near view: the original turns in whole numbers and rounds after every step. Normal mode does not, or slow camera motion would tremble.
- Texture coordinates and light run straight across the screen in exact mode: nothing to do, because `w` is 1. [T] Normal mode uses correct perspective: send `value / w` and `1 / w`, divide in the pixel shader. Then land and large walls no longer bend along their diagonal. Faces in the sorted list are small and stay as in the original.
- Positions are always sent relative to the camera cell. So 32-bit floats are enough and the map wraps without a seam.

### Paint depth

Every land and model triangle calculates its three corners in each of its three vertex shader runs, and from them its bucket (drawing.md chapter 4). In one bucket the original paints what it queued last first. It queues cell by cell, row by row, and in each cell first the sprites, then the models, then the two triangles of the land. So of two things in one bucket the one in the **earlier cell** is on top, whatever it is: land of an earlier cell covers the feet of people behind it.

```
cell  = (row + 45) * 6 + column + 45                 // counted from the camera's cell
paint = ((bucket - 1280) * 6370 + cell * 10 + step) / 2^23      // 0 near, 1 far
```

| step | What |
| ---: | --- |
| 0 | sprites, shadows, effects |
| 1 to 7 | models |
| 8 | building plans and marks on the land |
| 9 | land |

- Everything within 45 cells lies in the buckets 1385 to 2530, so 1,280 of the 3,585 are enough.
- A row counts as 6 columns, or the numbers would not fit. That is right for things less than 6 columns apart, and things farther apart do not touch. The sorted list uses the full order.
- Each value is a whole number below 2^23. It is exact in a 32-bit float and in a 24-bit depth buffer. All three corners get the same depth, so nothing depends on how a card interpolates.
- **Among the faces of models** no number is needed: closed faces are drawn in the order of the original's queue with "less", so the first stays on top. Between closed and half transparent faces of one model the step counts up at each change from one to the other. Models with more than six changes share the last step.

`tests/original/models.ts` checks this against the original's list: 124,953 things in 250 scenes with a view of the ground, and only one pair that overlaps is in another order, in `m3` [T]. It is a triangle whose depth is a hair from the next bucket.

### Holes at the foot of a model

One depth per triangle also brings a mistake of the original: where a large triangle of the ground reaches from the foot of a model toward the eye, its middle can be nearer than that of the wall behind it, and it is painted over the foot. A Stone Head on flat ground loses a corner of its foot in the normal view, at camera angles from about 350 to 525 of 2048 and again half a turn on, at most 105 of its 5,300 pixels at 640 x 480. In the nearest view the holes are larger, up to about 270 of some 20,000 pixels, and there are some at other angles too. The original has the same holes, in its list of triangles and in its picture [T: all Stone Heads of all missions, three views, 36 angles]. Only right where a triangle changes its place in the order one of both can have a hole that the other has not, because the original rounds.

The original paints the ground under buildings 0x100 of depth earlier (`drawing.md`, chapter 4). But it asks the corners of a triangle for the mark of a building, and that mark stands only at one corner of each cell. In a cell that is cut the other way one of the two triangles does not touch that corner, so at the edge of a building it is forgotten: huts and camps have the same holes, up to 160 pixels in the normal view and 400 in the nearest. A big tree loses up to about 70 pixels where its crown sinks into a slope; plants, reincarnation stones, boats, balloons and totem poles have no holes.

**`Picture.wholeFeet` repairs both with one bit in `ground.ts`:** in a cell with a building, or with scenery that nobody can walk through, which are the Stone Heads, both triangles are painted 0x100 earlier. Nothing else changes: the ground outside of these cells, and a slope in front of them, hide a foot as before. It is on, except in exact pictures. It is a plain boolean for a later setting, and another value counts from the next turn on.

`tests/original/turning.ts` finds holes in 351 of 5,400 pictures around all standing Stone Heads in the original, and in none of ours. In 15,416 pictures of all kinds of models, on slopes too, it is 926 to 240 [T]. What stays:

- 179 pictures of Stone Heads that rise or sink, at most 39 pixels, where the original loses up to 155.
- A Vault that sinks into the ground. The original leaves it out on purpose: with this rule it would show through the ground. 2D-HD has the rule there too, because it cuts away what is under the ground.
- A building that an Earthquake throws around, and the trees above. Nothing solid is marked in their cells.

### Passes

| # | What | Depth test | Depth write |
| ---: | --- | --- | --- |
| 2 | closed faces of models | yes | yes |
| 3 | land and water. After the models, so that no pixel is painted that they hide. The grass of 2D-HD comes between both | yes | yes |
| 3.5 | sky: backdrop, two cloud layers. After the solid things, so only where nothing hides it. The sky of 2D-HD too | at far depth | no |
| 4 | free for flat things on the land | yes | no |
| 4.5 | the plain people of a crowd, the farthest first (`walkers.ts`) | yes | yes |
| 5 | **the sorted list**: sprites, shadows, bolts, and faces of modes 4, 7, 22, 32 and cut surfaces | yes | no |
| 6 | selection box, brackets, halo | no | no |

**Leaves and fences** (mode 7) are half transparent nearly everywhere: only a few of their texels are full. Drawn by the card before the sprites, they vanish behind people who stand behind them. So they are sorted like everything else, as in the original [T, `fight-big-near`, `spell-shield`]. There are 320 to 3,400 such triangles within 45 cells. The processor leaves out models beside the picture and works out the others.

**The sorted list** (`sorted.ts`) is one instanced draw. The card paints instances in their order, so half transparent pictures blend correctly. The CPU sorts by bucket with linked lists, the original's method: 3,585 heads, the last one queued is painted first. A layer that comes later finds the place of its things by cell and step, so layers can add in any order. In one cell the order of `Things` decides, which is the original's. No garbage.

An entry has three corners with their places in a texture, 64 bytes: a rectangle, a strip of lightning, an insect, or a triangle with a model tile. Every layer can add to it in its `draw`: `begin(bucket, cell, step, order)` for a thing, then `picture(...)`, `strip(...)`, `insect(...)` or `triangle(...)` for its parts, which stay together. A new effect is a new caller, not a new draw call.

Its material needs `forceSinglePass`. Without it Three.js draws a transparent mesh with two sides twice, first all backs and then all fronts, and the order is lost [T, `stage-1`].

`Mesh.renderOrder` sets the order of the passes, and all meshes have `frustumCulled = false`.

All of this and the interface over it are one render pass into the window (`final.ts`). The control panel hides the world behind it, so the pass begins with a scissor beside the panel, and the first mesh of the interface takes it away. After the pass the card forgets the four samples of each pixel and the depth. At 3600 x 1956 that is 225 MB which a card that draws in tiles does not write into its memory for each picture, and a second pass would write and read them once more.

## 5. Land and water

### On the card

| Table | Size | Changes |
| --- | --- | --- |
| `corners`: height and light now and one turn ago | 128 x 128, 4 floats | every turn (262 KB) |
| `cells`: bits for diagonal, footprint, ground under something solid, sea, "models follow the ground"; map height now and one turn ago | 128 x 128, 4 floats | when a cell changes (262 KB) |
| `land`: baked colours | 4096 x 4096 RGBA8, 32 texels per cell (64 MB); 2048 x 2048 as low quality | changed cells |
| `water` | 256 x 256 RGBA8 | per level |

Practically every device we target allows 4096. If not, use 16 texels per cell. That is the original's option "Landscape Detail", bit 31 of `level_flags_2`. The picture follows it at once. The original's table says off, but its first start on a fast computer turns it on, and so do we. `&tile=16` in the address switches it off.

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

Three steps: the formula of drawing.md chapter 5 up to the palette number, then the `FADE` rows for fog and after it for footprints (`32 + min(12, 3 * marks)`), then the palette. `tests/original/tiles.py` calls the original's four painting functions with a saved memory: every pixel is equal, with 32 and 16 texels, with fog and footprints [T].

Changed cells are written into the big texture one by one (`tiles.ts`), those beside each other together. Three.js would send the whole texture again, or need a pass that draws into it: on a phone such a pass loads and stores all 64 MB, for a single footprint.

- A cell changes when its own or a neighbouring corner's height, `darkness` or `cliff` changes, or its fog. Reading all corners and comparing them takes about 0.4 ms per turn. We do not need the original's "tile outdated" bits.
- The event `add_footprints` says that a person leaves four marks. `footprints.ts` keeps the ring of 65,536 marks and at most 1,500 per cell, outside the layers, so they outlive a lost card. For each cell it counts how many lie on each pixel, so that painting does not walk through a long list. A saved moment of the original holds its own. The option "Footsteps" (bit 16 of `level_flags_2` is "off") clears them. As in the original, a mark that is pushed out stays visible until its cell is painted again.
- Cost in TypeScript on this busy machine: 7 to 9 µs per cell at 32 texels, 0.13 to 0.24 s for the whole map, 0.2 to 0.5 ms to look for changes [T, Node]. In 150 turns each: a big fight changes 93 cells in the middle turn and 166 in the worst (1.7 and 3.7 ms), a Volcano 164 and 590 (1.5 and about 5 ms), an Earthquake at most 149. 2,400 cells are painted in a second, those that wait longest first, and more when many wait: then each waits about an eighth of a second. So the footprints of a crowd never hold a picture up. In 2D-HD, where a cell takes much longer, that lasts at most 3 ms or a fifth of the time between two pictures (`cellsFor` in `land.ts`): on a slow processor each late picture would else have more to paint, and be later still. There many changed cells can wait for some seconds. The original paints at most 150 in a picture. A version in C is not needed.
- `tests/land.test.ts` plays Volcano, Erode and Flatten for 150 turns: painting only the changed cells gives the same land as painting all. With three Volcanoes and the limit it also checks how long a cell waits.

The original's coarse 8 x 8 tiles for cells it had no time for are not copied. The globe has them, see chapter 8.

## 6. Models

### On the card

All models of the bank in two float textures: **points** (scaled x, y, z) and **triangles**, 4 texels each:

| Texel | Content |
| ---: | --- |
| 0 | three point numbers, tile + flags (tribe tile, calculate the normal, blended) |
| 1, 2 | three texture coordinates; depth bias of model + face; step in the bucket (chapter 4); construction stages |
| 3 | brightness for each of the four quarter turns, already looked up |

The tiles are a texture array of 256 layers of 32 x 32, repeating, filtered, coordinates `uv * 31/32 + 1/64`.

### Drawing everything with one call

An instance is **a piece of up to 32 triangles of one object**, not a whole object. The vertex shader finds its triangle from `first + vertexIndex / 3`; unused ones collapse. So huts, trees and boats are one draw call, and nothing is grouped by model. The four scenes had 1,800 to 4,400 model triangles in 74 to 166 pieces [T].

Each piece carries the numbers of its object, 96 bytes, written once per tick. The card blends between the turns, so nothing is written per picture. A table of objects next to the pieces was planned; with two or three pieces per object it would save nothing.

| | |
| --- | --- |
| `place`, `step` | x, y, height and angle at the end of the shown turn, and the way there |
| `body` | tilt, roll, scale, and the way from the first shape to the second |
| `shape` | first triangle, how many, first point of two shapes |
| `look` | bits, tribe, construction stage, light under the pointer |
| `blast` | the blast that shakes it: place and strength |

- **Following the ground:** points over cells with flag 0x20000 take the land's height there, with the same split of the cell. [T]
- **Light:** from the game's own table for the four quarter turns. When face flag bit 0 is set, the shader calculates the direction, rounds it as the original does and looks it up. [T]
- **Morphs:** two models of the bank and a mix value per object. The engine changes it once per turn; the shader glides on between two turns, but not in exact pictures. [T] The original writes the result into the shared model; ours are independent, so two stone heads can move differently. The hoist beside some huts (model 53) names the morph of a Stone Head's model, 149, and so stands still itself. The Angel changes between flying and striking over models of her own: these poses are spread evenly over the turns, where the original stops and jumps.
- **Construction and damage:** the stage of the object chooses its faces. A cut face takes tile 250 and shows both sides. The doorway of a Large Hut is a face without a mode, which only the pointer finds; its cut is seen all the same (`HIDDEN` in `banks.ts`). [T]
- **Hover:** light 25 or 32 instead of its own, no darkening. That is grey 0xc8 and white. [T]
- **Moving tiles** (flames): a table of 256 numbers says which tile is shown for a tile. No texture changes.
- **Blast wobble:** counts pictures in the original. We use ticks: three steps of 25 ms. The engine counts them (`draw_land`), the shader pushes the points away. [T] The count goes on only in the original's own window. In the wider part of ours nothing shakes, and what runs on to a frame (Stone Heads, the Eagle) stands in it at once: there nothing would ever stop it.
- **Debris** (kind 12): one triangle or square each, always in the sorted list. Between two turns it goes on turning, which the original does not do. [T]

Models in the encyclopaedia and what flies to the control panel are drawn over the world in the same picture (`over.ts`). The interface hands over their triangles and pictures, and they go through a sorted list of their own, between its painted sheets.

## 7. People, effects, shadows

### On the card

One texture with two layers of 2048 x 2048, two bytes per texel: **the original byte and "covered or not"**. 7,953 people pictures fill one, 1,615 effects the other, 17 MB. The palette is a 256 x 2 texture, one row for each way to read a byte (palette, or colour with opacity). The caller chooses, as in the original. A new landscape changes only the palette. Mods with full colour use a third texture.

### Per turn, per person

Copy the place and the way of the last turn, for all objects, in `Part.turn()`. Which objects are near is found once per tick, cell by cell in the original's order. Sprite, frame, tribe and flags are read from the game's memory for each picture: ten numbers per person.

### Per picture

Blend, project, bucket, sort, write. In 190 of 191 reference scenes with a view of the ground every rectangle has the same picture, place, size, opacity, tint and order as the original's, 9,738 in all, with shadows, swamps and rings (`tests/original/people.ts`). In the last one, `spell-earthquake-late`, the original adds three clouds of dust while it draws, and shows one of them only in its next picture. The same happens to a splash beside a boat in `demo-5`. All others of 250 scenes more, with fights, spells, all views, and shimmer, Magical Shield, Bloodlust and Hypnotise over people, are the same [T].

- **Size:** fixed original pixels in views 0 and 2, times the screen scale. The Shaman 280/256. Views 3 and 4 follow the scale of the camera, and sprites shrink a little from bucket 0x700 on (00476090). `size.ts` says the size of everything that belongs to a sprite. The player can choose sizes by distance, chapter 12.
- **Rounding:** the original cuts the anchor to whole original pixels. We round to whole **screen** pixels: sharp, and three times finer at 1440p.
- **Sharp but not jagged** [T]**:** scale by 2.25 or 3 with "sharp bilinear": the pixel shader blends only within one screen pixel at each texel edge. Four reads, premultiplied by coverage. 
- **Half transparent** pictures: opacity from the low 4 bits, colour from `AL`, times the tint.

### Other commands of the list

| Thing | How |
| --- | --- |
| Shadows (HFX 22, 71 for whole models) | sprites at 85/255, bias -192 instead of -300, two pixels below their place. `render_flags` 0x8000 says who has one [T] |
| Swamp, ring of a spell's reach | more sprites, numbers in drawing.md [T]. The ring turns with the ticks and is blended between them. In exact pictures its middle is where the Shaman will be at the end of the turn, as in the original; else it is where we show her |
| Tornado, building smoke | sprites with their own width and height, bias -128 |
| Swarm | six insects per object |
| Lightning | strips between points. The light across them is a formula in the shader. Branches: the original's row of random numbers, but new ones per tick, not per picture |
| Reward pictures and flights | sprites and pieces of models above all; 20 steps per second, blended. The interface makes the list, `over.ts` draws it |

### Marks

All are entries of the sorted list, with the original's buckets [T, chapter 16].

| Mark | How |
| --- | --- |
| Place for the building in hand, plans | the triangles of the land again, right on top of them, with a tile that follows from the neighbours. Red where it is not allowed. The entrance has an arrow |
| Selection box | 4 triangles per cell around its middle, cut at the box. 0x160 of depth before the ground, 13 buckets more on water. Along its ends and around its corners a strip of light, 8 pixels wide. The tiles lie as the original lays them: a part that is cut begins at its point with the smallest angle around its middle |
| Beam of light | while a building is in hand or a box is dragged, the original also paints one from above the picture onto the place or the box (00474870). A plan has none. It points at the corners farthest left and right, a fan of 16 triangles, dim outside, bright in the middle. Cells whose two triangles are left of, right of or below the picture do not count, and the corners of the box are kept inside it |
| Brackets around a person | lines of one pixel around his rectangle, at -400. They show while a click means something for him |
| Bars of hurt people, group numbers | with the pictures of the person, while a key is held. A number begins 4 pixels left of his middle. With a wider view the numbers keep their size, as all writing does; the bars get smaller with the people |
| White and grey models | their light, see chapter 6 |

### Pointer

The original finds what is under the pointer while it paints (`controls.md` 3.1). `Pointer` in `pick.ts` does the same with only what lies at the pointer: rectangles that `Sprites` has kept in `Things`, boxes and triangles of the models near it, and the cells that the line of sight crosses. It takes the places of the last picture, so it finds what the player sees, in any window. 0.1 to 0.6 ms in Node on a busy machine [T].

Not repeated: the original rounds the corners of a triangle first. At the horizon some shrink to a line, and it then finds ground everywhere along that line, even in the sky. On the last pixel at the edge of a model its rounding can also decide otherwise: 2 of 158,000 places.

Nothing is marked behind the menu, a message box or an info panel that the pointer is on: no brackets, no lit model (0046e030, `isPointing` in `records.ts`).

Where a corner of the box or a crossing lies close to the border of a cell, the original's whole numbers decide about a thin part: it drops one, paints one twice, paints a sliver that we do not have, or begins at the next point. We paint each part of the box once. This can happen in any box, and more often in a large one.

**Limits:** the original stops drawing when its memory for commands is full. We do not. Buffers start at 8,192 layers and double when needed.

## 8. Sky, globe, minimap

### Sky

31 points and 42 triangles per layer at 0058f910 and 0058fa08, 640 wide with the horizon at 180, stretched to the horizon row. Coordinates with our own turn and drift are equal to the original's to four digits [T]. The average difference is 0.1 to 1.4 of 255 when the original's card gets the sky in full colours; with its 16 bits it is 1.5 to 6.5 [T].

- One mesh and one draw for backdrop, both layers and the flash. The shader mixes them.
- The original stretches the sky over the whole screen, also behind the control panel. We place it the same way, but draw nothing of the world behind the panel. The round map there has its own pass.
- **More of the world** (`screen.seen`): the sky grows with it, as the original stretches it over 1024 x 768. Its horizon comes from the record of that resolution and counts from the middle of the picture. [T]
- **It moves** like the original's: 110 ticks of turning and walking, compared step by step, end within 0.3 % of a cloud picture. [T]
- **Wide screens:** eight more columns of 130 at each side, with the lens formula continued. For windows taller than 480 it goes on upward: `1/b(r)` is close to a straight line. These rows shrink with the horizon like all others, so they reach far up, or a gap shows above them while the view changes to the high one. The backdrop is mirrored at its sides, and its first row goes on above.
- **Below the horizon** the cloud plane goes on for 48 units and its opacity falls to 0. Below that only the lowest row of the backdrop shows. At 32:9 the land's edge falls to row 349 at the sides [T].
- `x`, `y` and angle of the sky are smooth values of ours: half the camera's turn, all of its way, wind 17 and 9 units per 512 of the sky clock. They start from what the memory holds.
- Full size pictures in normal mode, the shrunk ones in exact mode. In three of the cloud pictures the last row does not fit to its neighbours. The original's shrinking hides that; we replace that row in the full pictures.
- No sky picture (mission 18): one opaque layer from `sky0-g.dat`, its numbers plus 112. It is dithered, so we always shrink it like the original. Behind it is one colour, the average of the picture: below the horizon the clouds fade into it, because their plane ends at row 279.

### Globe

One triangle over the whole screen. The shader finds the place on the map for each pixel: right away for the round globe, with three steps of Newton's method while it opens. So there is no mesh, its edge is smooth, and nothing trembles while it turns. `disc.ts` has the same projection for the processor, for everything that lies on the globe. How the original does it: `docs/original/drawing.md`, chapter 10.

Its light, for a point `px, py` from the middle in disc radii, y down, and `d = px² + py²`:

```
n = 0.8 * sqrt(1.05 - d) + 0.4 * px - 0.4 * py
L = max(0.4 * n, -0.2) + max(0, 2 * (d - 0.9)) + 0.2 * n^4 + 0.4
v = clamp(L * 64, 20, 63) * 8                      // beyond d = 1.05: 20 * 8
                                                   // while it opens: blended toward 32 * 8
colour = texture * min(v, 255) / 255 + white * min(255, (v - 352)² / 200) / 255   // second part only above 352
```

All 3,594 vertices of a globe picture had exactly these values [T]. We calculate it per pixel, which is smoother. While the globe opens, land lies beyond the round light. There the change to dark is spread as wide as the original's triangles, and the bright edge fades.

- **Land:** `small.ts` paints all cells with 8 x 8 texels into one picture of 1024 x 1024, 25 to 60 ms for a whole map on this busy machine, once per mission. Later it paints only changed cells, and only while the globe shows.
- **Stars, marks, dots of the small map** go into lists of flat shapes (`flat.ts`), one draw each. Marks and pictures keep their size in units, and move smoothly between two turns. The original shows people where they were at the last turn. The memory may already be a turn ahead of the picture, so also the place of somebody who stands comes from `things`.
- **Wide screens:** the globe keeps its radius of 192 units, and there are more stars, as many per area. When it lies flat, the disc is cut off after 40 cells in the original. Ours grows with the window as it opens, up to 63 cells, so no black corners show before the ground view takes over.
- **Sharp marks:** while the globe rests, what stands still lies on whole pixels of the display. What moves is blended, and so are all marks while the globe moves.
- **Exact pictures** draw the original's triangles (`globe-mesh.ts`), with corners on whole pixels. Without that the noise of the land gives an average difference of 4 to 6.
- `camera.globe` is never 0 in the world view, also when the globe lies flat. Meshes choose their side with `layers`, see `ON_GLOBE` in `stage.ts`.

### Star map

`space.ts` draws the screen `interface_state` 10 alone: sun, 24 planets and moons, 22 orbits, 1,000 stars, four draw calls. The engine moves bodies and camera in ticks, and the picture blends between two of them. The projection keeps the original's 400 units, so a wide window shows more space at the sides. What the original does in 004e3bc0, 00455810 and 004e35c0:

- **Balls** are flat discs with a texture that is bent like a ball: the place on it goes with the angle to the front, a quarter of the texture for each radian, half of it for the sun. The original makes them of `floor(1.2 / a)` rings, and `a` falls from pi/5 to pi/17 with the size. The last ring lies before the edge, so a small planet shows only 0.7 of its radius, and it jumps while it grows. Ours has the same size on average and grows evenly.
- **Light** is the one of the globe with other numbers. It comes from the right above, wherever the sun is: `v = clamp(170 * L, 56, 170)`, `n^4 / 5`, rim `4 * (d - 0.9)`. The colour is `texture * min(2v, 255) + max(0, 2v - 256)`.
- **Textures** turn by 1/50 in every tick. The original shrinks them from 512 to 128 texels, ours keep 512 with smaller copies for far planets.
- **The sun's fire:** the original moves each corner of its triangles on the texture by chance, up to 0.03. Ours has a small grid of such movements. Its glow is a red ring from 0.8 to 1.2 radii, strongest at 0.96, and hides the orbits behind it.
- **Orbits** are ribbons, 2 units wide in space, which face the camera. They get darker until a distance of 2,000. The original has 100 pieces, ours 400. Ribbons thinner than a pixel stay one pixel wide and get weaker. The original draws them with gaps.
- **Depth** counts as in the original: a ball is a cone for the card, its front `radius * sin(pitch)` nearer than its edge. So an orbit goes in at the middle of its planet and comes out behind it.
- **Exact pictures** have the original's sizes, 100 pieces and the small textures. `tests/original/look.ts 'star-map*'` compares them: 0.2 to 0.4 of 255 on average. The sun is judged by its average colours only.

### Minimap

A 128 x 128 texture, one texel per cell. It is drawn into the world canvas at the place of the map (`Picture.mapAt`), under a hole in the control panel, and scrolled and turned in the shader. Dots are drawn over it and turn with it. Colours, dots and who shows: `docs/original/drawing.md`, chapter 11.

- The original counts in cells and whole pixels, and its map jumps from cell to cell. Ours moves smoothly, with land and dots at their true places; that is at most 1.5 pixels of 640 x 480 away. Exact pictures first put land and dots into the original's 100 x 96 pixels (`whole-map.ts`) and turn those.
- We keep the size of building dots as it is, with the original's bug.

## 9. Time

### Clocks

| Clock | Rate | Drives |
| --- | --- | --- |
| turn | 12 per second | engine, people's animation, waves |
| **tick** | 40 per second | `frame_counter`, `step_animations`, flames, halo, lightning, blink, globe steps |
| picture | display | blending, camera, sorting |

`controls.md` takes 40 as the truth as well. In script flights a tick is 41 ms, while a reward flies 50 ms (`plan.md` 5). The game loop does, for each tick that is due: counter + 1, the turns that are due, `step_animations`, `step_animated_tiles`. This is the original's order. At 144 pictures per second most pictures have no tick, at 30 some have two. So effects run at the original's speed on every display.

**Belongs to the engine side, not to the picture:** `step_animations` (the engine reads its results), and the splashes and dust that drawing creates (004708d0). They take object numbers. The C function `draw_land` does this once per tick for the objects in the original's own drawn area, from the camera values in the tribe record. So the size of a window cannot change the game. `tests/original/drawn.py` compares it with the original.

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
| blast wobble, morphs | cell flags, diagonal, tile colours |
| waves, land height, local light (from the two copies in `corners`), and the points of models that follow the ground | opacity and size steps of effects |
| camera, sky, globe, reward flights | footprints |

- At more than one turn per tick keep the place of the last shown turn ourselves and blend from there. The original lets people jump.
- **Pause:** the clock goes on, but no turn is played. So everybody walks to the end of his last way and stands there. The original jumps back one turn and does not blend.
- A dropped or hidden page: skip ticks after 0.25 s, never catch up with the picture.

### Work per picture

Camera values, `a`, the piece list and the sorted list. Everything else is per turn. All arrays are made once and grow by doubling. No objects, closures or array methods in the loop. Uploads use the used part of a buffer only (`addUpdateRange`).

## 10. Screen sizes

```
S = min(view width / 540, view height / 480)          view = screen without the control panel
```

The original's 540 x 480 view sits in the middle, scaled by S. Whatever remains shows more world at the sides, or more sky and ground above and below.

**This differs from the original on purpose.** Its large modes keep people and huts at the same number of pixels and show far more land; at 1920 x 1080 this leaves black areas at the sides of the land [T, `draw/b80.png`]. So the size of the window changes nothing: at 100 % the record of 640 x 480 counts, and the game looks and plays as the owner knows it, only sharper.

- `S` may be any number. Whole and half steps look best for people.
- **View:** the player can see more of the world, up to 2.25 times as much each way (`Looks.seen`, `Screen.seen`). That is what the original's resolutions did: 125 % is 800 x 600, 160 % is 1024 x 768, 200 % is 1280 x 1024. 225 % is what version 1.5 shows at 1920 x 1080. For each of them the original has its own records of the views, with less sky and flatter land than 640 x 480 would give, and between them they are blended (`app/controls/views.ts`, `controls.md` 2.6). At 640, 800, 1024 and 1280 pixels the land is where the original draws it, in the normal, near and high view [T]. In a tall window the high view shows only as much as there is land. Only the world gets smaller. All that lies over it, and the globe, keep the size that they have at 480 lines.
- The pixel ratio of the display is part of the canvas size. The world can have more or fewer pixels than the window (`Looks.sharpness`, the setting "World resolution"): then it goes into a target of its own first, and the interface is drawn over it at full size. That target is never wider or higher than 8192, or than the card allows.
- **Auto**, the standard of that setting, gives the world of 2D-HD as many pixels as 2560 x 1440 has, or all if the window has fewer (`sharpnessFor` in `looks.ts`). So 3600 x 1956 gets 72 % each way and 3840 x 2160 gets 67 %. The style of the game shows little more with more of them. The other looks are cheap and keep all. The page shows what Auto comes to in this window. What a player has chosen stays.
- **While the card has too much to do** (`strain.ts`) Auto goes down to as many as 1920 x 1080 has. Late pictures decide that: four in a second, a quarter of a second or more from the first to the last, and none counts whose processor time was long. After 5 calm seconds the pixels come back. If that was too early, the next try waits twice as long, up to a minute. The change itself makes no picture late, because only the targets get another size. For that a world that could go down always has a target of its own colours, also at 100 %, which costs an M1 Pro up to 0.3 ms. A slower rhythm counts as that of the screen only after 512 pictures, so a card that is slow all the time is noticed too. A window that goes to a slower screen has fewer pixels for 10 to 20 seconds. With SSAA Auto never goes down. With more pixels than an M1 Pro can draw at 120 Hz (3600 x 1956), 49 instead of 736 pictures came late in 25 seconds of camera flight. The speed test never does this.
- **A weak card goes further down**, to as many pixels as 1600 x 900 has and then 1280 x 720, but only to hold 60 pictures a second and never for more. The card itself has to be the reason, so `card.ts` asks the browser after every fifth picture to say when the card is done (`onSubmittedWorkDone`, only with WebGPU). The page hears nothing while it works itself. So there is a least and a most, and of each the middle of 11 answers. Pictures that wait for each other share the time since the last answer.
  - **Down:** pictures come late and the card needs at least 70 % of the time of a picture, or it needs at least 110 %: then pictures pile up, also if none comes late.
  - **Back:** after 5 calm seconds if the card would have the time, by the pixels of this window. If the page cannot say, after a minute, and longer each time that it was too early, up to 12. If the card would not have it, after 5 minutes: a card with little to do slows down, and its time does not say what it could do.
  - In a window of 1920 x 1080 or less the last step of 2D-HD reads between the pixels by itself, so no shader is built for this. What is at a pixel (`Film.second`) comes from one whole texel, or two things mixed would be a third.
  - Only while the resolution is left to Auto, without SSAA. The next mission begins with the pixels that the last one had.
  - A card that was made to need 24 ms for 1920 x 1080 pixels draws 45 to 50 pictures a second, and after three seconds an even 60 [T].
- **Frame limit** (`pace.ts`): off is the standard. It leaves out whole refreshes, always as many, so the pictures stay evenly apart. The rate is the even one nearest to 60: 60 at 60, 120 and 240 Hz, 72 at 144, 55 at 165, 50 at 100, 45 at 90, and 75 at 75. On an M1 Pro at 120 Hz in 2D-HD all of 1,158 pictures stayed for two refreshes, the card had half the work and the processor three quarters. The performance display then takes the limit for the rhythm of the screen. Films and the speed test have no limit.
- Check size and pixel ratio every picture. Moving to another monitor sends no event.
- **Shaders** are built while a screen loads, for a mission, the star map and the menus (`prepare` in `picture.ts`). Else the first picture that needs one would wait.
- A browser can leave the question for a WebGPU card without any answer. After 10 seconds `picture.ts` takes WebGL 2.
- A lost card (sleep, driver, too much memory) takes all textures with it, and a lost canvas never works again. Then a new canvas takes the place of the old one, and all layers are built again from the game's memory. `node tests/page/lost.ts` takes the card away and changes the smoothing at seven moments while missions load and run, on both backends [T]. If that fails, it is tried again and the game waits, see `platform.md` 3. So nobody may keep the canvas or a texture outside the layers.

## 11. Where we do not match exactly

| What | Why |
| --- | --- |
| 16-bit colours of 1998 (5-6-5 for land, 4-4-4-4 for models and people) | not wanted. We use the full palette. The test switch cuts colours the same way |
| No ground over the foot of buildings and Stone Heads | a mistake of the original, chapter 4. `Picture.wholeFeet` brings it back |
| Smooth places instead of whole pixels, correct perspective on textures | needed for smooth motion; exact mode has the old way |
| Far land first coarse, then sharp | a weakness of the tile cache |
| Sprites above 64 pixels keep their full size | the original halves them to save memory. Glows look finer, not different |
| Edges are smoothed (4 samples) | jagged edges are not a look anyone misses. Not where the display has 2.5 pixels or more for each CSS pixel: nobody sees the steps there, and it costs a phone the most. The player can choose otherwise |
| Two things in the same bucket, 6 or more columns apart | may swap, but they do not touch |
| Light of a face just between two directions | may be the next one: the original cuts its angles. 27 of 33,296 triangles |
| Picture while the frame rate changes, first second, pause | the original jumps |
| Lightning branches, sparkles by chance | random by design. In exact mode the branches are the original's |
| Nothing missing when very much is on screen | the original stops drawing |
| Star map: the glass behind a list lies over everything | in the original near orbits stick out of it, because it lies at a fixed depth |

**Exact mode** is one switch, `&exact` in the address: floor, textures straight across, shrunk sky pictures, halved large sprites, no smoothing, and the original's holes at the feet of models. It also leaves out all cells, with what stands on them, that the original does not draw (`bridge/drawn-land.ts`). The window has to be 640 x 480. Colours are not cut: the reference pictures have them in full, except for sky and water as long as `tests/original/display.py` cuts those. It exists for the tests and is not a player option.

## 12. The player's choices

`Picture.looks` holds them, `Picture.change` sets some of them, and `app/picture/settings.ts` lists them as `Setting` objects for the settings page. With the standard values nothing below is on the card, and the picture is the same as without it. `?set=land detail:ultra,tube:monitor` in the address tries them, and `?set=Pixel art` one of the `PRESETS`, which set several at once.

A choice that needs other shaders reaches the layers through `Layer.restyle`. Only a change of the card's own four samples needs a new canvas.

What a choice needs may not come: a file that is gone after an update, or a bad connection. Then the console names the error, the game goes on with the original's detail or with MSAA 4x, and `Picture.about` says what is really there. The next mission tries again, or choosing something else and then this once more.

### Land

The original paints a cell from its corners and four tables (chapter 5). Its highest detail, 32 texels, is all that `disp0` has: 256 x 256 numbers for 8 x 8 cells. In the normal view at 1440 lines a texel covers about 5 pixels. Half of what looks like mush are the dots from which `bigf0` mixes its colours.

**Ultra** works out the same formula for each pixel of the screen (`relief.ts`). So there is no texture of the whole map, only

| Table | Size |
| --- | --- |
| corners: row, darkness, cliff, fog | 128 x 128, 4 floats |
| detail: height, slope, two kinds of grain, with smaller copies | 1024 x 1024 RGBA8 |
| `bigf0` through `cliff0`, in full colours | 128 x 576 x 8 RGBA8 |
| footprints, with smaller copies | 4096 x 4096 R8 |

That is 30 MB of the card instead of 64. It costs 4 reads of numbers and 3 of colours for each pixel in place of one, so it is for cards that are not the weakest.

- **Detail:** `disp0` is enlarged four times along its edges (`finer.ts`): a new value comes from the direction in which least changes, and then soft edges are made narrow again. The slope is measured over half the way of the original.
- **Colours:** each place of `bigf0` is the mean of those around it, so its dots become the colours that they stand for.
- **Grain** goes on where the detail ends: `disp0` less a softer copy of itself, four times as fine. It moves darkness and height a little. In the distance the smaller copies take it away.
- **Fog and footprints** are one factor for each of the three colours, measured in `fade0`.
- The globe uses the same shader.

**Pixels** shows each texel as a clean square (`crisp` in `crisp.ts`): colours mix only within one pixel of the screen at its edges. That edge is what keeps it calm while the camera moves. Far away the card takes smaller copies, eight reads at flat angles. Then the big texture needs them too, a third more memory; `cells.ts` makes them cell by cell. With Ultra the squares are 64 to a cell. The globe has its own squares, 8 to a cell, which are about as large on the screen as those on the ground.

### Buildings and objects

Their tiles are 32 x 32. **Ultra** enlarges them four times in the same way as the detail, and adds smaller copies for the distance. All 256 are 22 MB. They get the land's grain, but not those with opacity (flames, smoke, light, marks) and not the pictures of moving tiles: there it would jump from picture to picture. **Pixels** shows clean squares, with Ultra half as wide. The light of a face is one number in the original's tables, so there is nothing finer to work out for a pixel.

People and effects always were clean squares; **Smooth** blends them and gives them round outlines. The sky as **Pixels** has the original's small pictures.

### Size of people

In the original people and effects are as large far away as near. **By distance** they are as large as a model at the same place (`size.ts`).

- **One size in the world:** a texel is as wide as 5.1 camera units, a fiftieth of a cell. This gives sprites their own size at the point on which the camera turns in the normal view, a little below the middle of the picture. The original measures its near view from the same point. So all views and the ways between them fit together, and people keep their size beside doors, trees and boats.
- **How large:** in the normal view one and a half times their own size at the lower edge, half of it 25 cells behind the point. In the near view 1.9 times at the point, from above 0.96, at the end of the globe 0.4. The icons on the globe stay as they are.
- **All that belongs to a sprite** follows: offsets of its parts, shadow, lights, shield, bolts, insects, smoke. The smoke behind a shot has its own rule in the original, which grows faster; here it follows like all else.
- **Bars, numbers and arrows** over people get no smaller than 0.7 of their size, and a line of them is at least one pixel.
- **Drawing:** places are not whole pixels, or people far away would walk in jumps. A pixel shows the mean of all texels that it covers. That is the sharp picture where texels are large, and loses no arm or weapon where they are small. **Smooth** keeps its round outlines as long as a texel is not smaller than a pixel.
- **Pointer:** whoever is drawn smaller than his own size is still found in all the room that he has in the original. If nobody is right under the pointer, the nearest one counts.

### Edges

| Method | How | Looks at | Remark |
| --- | --- | --- | --- |
| Auto | MSAA 4x. Nothing from 2.5 pixels per CSS pixel on, or with a world resolution of 150 % and more | | standard. A world of 7680 x 4320 with four samples would be 1 GB |
| MSAA 2x, 8x | WebGL 2 only: WebGPU knows 4 | edges of triangles | |
| MSAA 4x | by the window itself | edges of triangles | |
| FXAA | one pass | all pixels | also softens what is fine inside the land |
| SMAA | three passes | all pixels | leaves the land alone |
| SSAA 2x | four times as many pixels | everything | for strong cards |

None of them touches the interface. Methods that use the last pictures are not there: people and effects jump from picture to picture and would leave trails.

### Tube

`tube.ts` shows the finished picture, interface included, as a tube of 1998 with 480 lines did. One pass, and two on a sixteenth of the pixels for the light in the glass.

- **Beams** are wider where the picture is bright. They are added as light, so the gaps take no light away. Middle tones are a little darker than without the filter, because the light of a tube grows with the power 2.4 of its signal and that of our displays with 2.2: about 5 % on land.
- **No patterns:** a beam counts as wide as itself and a pixel together. Below 3 pixels for a line it gets two or three whole ones, so all lines look the same: 540 lines at 1080 pixels. Below 2.2 the gaps get weaker, below 1.6 there are none. On curved glass whole pixels are not possible, so there they get weaker below 3 and are gone below 1.8.
- **The mask** is made of whole pixels of the display: strips for a monitor, holes for a television. Bright places hide it, as they do on a real one.
- **Curved glass** bends the picture. `Picture.through` bends the pointer's place in the same way.

### 2D-HD

Modern light on hard pixels: a sun with shadows, fire that shines, a new sky, soft distance. `2d-hd.md` says how it is built and what it costs. It changes the shaders of land, models and the sorted list. While it is off none of that is on the card: shaders, textures, draws and pixels are those from before.

### Later

What the standard picture already does for effects of light:

| Prepared now | For |
| --- | --- |
| Vertex shaders are built from three functions: `worldPoint` (flat map, blended), `bend`, `paint`. | shadow maps use only the first |
| `worldPoint`, normal and real distance are available to every material | light, fog, ambient occlusion |
| The final picture can go through passes (`final.ts`), and without any it costs nothing | bloom and so on |
| Colour, light and distance are separate steps in the material | replace one of them |
| Tile baking can leave out the painted shadow of buildings (`object_shadow` in `darkness`) | real shadows would double it |

**Important:** the depth buffer holds the paint order, not distance. Effects that need distance get it as **second output** of the materials (view distance and normal, half floats). It is written only while such an option is on.

| Option | How | Cost |
| --- | --- | --- |
| Real shadows | one map of the visible 44 cells from the sun's fixed direction (1,1,1); land and models cast; people as upright cards. Replaces shadow sprites and the painted shade | medium |
| Lights | list of up to 32 lights per picture: place, height, colour, radius. The engine's `terrain_light` records come first, then fires, Firestorm, Lightning, shots. Per pixel on land and models | medium |
| Water | replaces only the colour of sea pixels: moving normals, sky reflection from the cloud plane, foam from the coast bits. Waves and coast stay where the engine has them | medium |
| Ambient occlusion | at half size from distance and normals, only on land and models | high |
| Bloom | from full white faces, alpha sprites and glow above 32, not from bright sky | low |
| Fog | replaces "darker with distance" by a mix toward the sky's colour at the horizon. Also removes black silhouettes of far towers | none |
| Finer textures | tiles, sprites and land details from mods | memory |

Light and blending in the standard picture use raw screen values. The options calculate in linear light and convert back at the end, so they need no second set of textures.

For weak devices: a lower resolution of the world, land detail Low, no smoothed edges.

## 13. Mods

[mods.md](mods.md) says what mods can do and how. Their part of the picture is `own.ts`. It outlives a lost graphics card.

- **Files** (`hfx0-0`, `hspr0-0`, `bl320-X`, `disp0-X` and all others) come from `files.read`, mods first. They are read when a mission starts.
- **Tiles** of the models in full colour lie over those of the landscape, before finer ones are made of them.
- **Shades** are functions from node to node: `land`, `models`, `sorted`, `sky`, and `world` for the finished picture. They run in the order of the mods. Without one the shaders are the same as before, to the letter. With one for `world` the picture takes the way through a target of its own, as with a filter.
- **Layers** draw things of their own in the world. `View.smooth` gives them a depth that fits between the buckets of the original.
- **Models** are changed in the game's memory, after the engine has loaded them and before we read them.
- Not there: more than 256 tiles, larger tiles for one model, pictures of people in full colour, lights, and hooks on places instead of colours.

## 14. File formats

In drawing.md with the corrections of chapter 2. In short [T]:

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
| `vconfig0.dat` | 50 x 94 bytes, five for each of ten resolutions: normal, one that is not used, high, near, toward the globe. We use those of 640, 800, 1024 and 1280 |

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

CPU per picture for people, measured in Node while other work ran [T]: 500 people 0.05 ms, 5,000 people 0.4 ms, 20,000 people 1.4 ms.

The pixel work is small: two texture reads for land, one for models and for people. So the resolution decides, not the number of people. If a laptop is too slow, lower the world's resolution first.

**Thousands of people.** `?crowd=4000` shows them in a battle, and the speed test has scenes with 1,000, 2,000 and 4,000 more, and in 2D-HD with 8,000 and 14,000. A person is one entry of the sorted list, with his shadow and clothes, see `finished.ts`, or is placed by the card, see below. The time grows in a straight line with the people in view. While they fight, 2D-HD at 120 pictures a second and 2560 x 1440 takes an M5 so many ms of the processor for a picture, and misses none:

| More people | All pictures | The middle one | With a turn | Slowest |
| ---: | ---: | ---: | ---: | ---: |
| 0 | 1.9 | 1.8 | 2.5 | 3.6 |
| 4,000 | 3.0 | 2.9 | 3.9 | 6.8 |
| 8,000 | 3.8 | 3.7 | 5.3 | 9.9 |
| 14,000 | 4.5 | 4.5 | 6.6 | 9.4 |

**On a slow computer,** a processor slowed down five times (the developer tools of Chromium) and a screen with 60 pictures a second at 1920 x 1080, a battle with 4,000 more people takes 14 ms for a picture in the original's look, and 75 of 239 pictures take longer than they may. 2D-HD on its highest level takes 17 ms with 2,000 more, 11 of them without the crowd, so it does not keep up.

**What a crowd must not do in each picture:**

- **The card places the plain people** (`walkers.ts`) when the crowd is whole. It gets where each of them is and where he goes, and works out place, size and depth between two turns by itself. So in most pictures the processor only looks whether all are still plain. After a tick they get the pictures of their next step, and only after a turn, or when somebody was selected, or the camera turned, zoomed or came to another cell, is the list made and sorted anew. They write their depth, so what is painted later stays behind them. Where one stands before a tree or a sail, the edge of his outline can show the land in place of that, one pixel wide: about a thousandth of all pixels. **In a whole crowd the things around the camera are only gathered after a turn or in another cell,** not after each tick. While the engine is a turn ahead, which lasts up to two ticks, people are seen as they were, who is gone is nothing, and who is new comes with the turn. Only what a click makes between two turns, such as a plan, is there at once. So the list is made once in a turn, and not in the picture that has the turn of the engine in it. Who asks for `Things.frame`, such as the pointer, has the places worked out for him then. `tests/walkers.test.ts` compares all with the sorted list. Exact pictures, a held key for life bars, and smaller crowds use the sorted list.
- **Most people are only their picture,** without lights, marks or a selection. `plain.ts` remembers the place of that in `Finished` for as long as they wear the same, and looks up each step of their walk. So between two ticks only their places are new. `tests/plain.test.ts` compares this with the long way, number by number.
- **Cells where only footprints are new** wait in a line of their own (`Painter.tread`): 1,200 in a second, in a crowd 300, and in 2D-HD no more than a twentieth of the time. Of a known cell only the rows with new marks are looked at, and more than four marks on a texel look the same. In 2D-HD the materials of a cell are only made anew when a quarter of its footprints is new (`Footprints.wears`): a path wears slowly.
- **Three times in a turn** is enough for the dots of the small map, and with more than 800 people around the camera for the trails in the grass (`Things.beat`). In a whole crowd it is once. With 60 pictures a second or more that never falls on the one after a turn. While the camera moves, the card shifts the dots.

**Turns in parts.** With a crowd a turn is not played in one picture: a tick plays the first part, and each picture until the next tick another (`Game.goOn`). A crowd is shown a tick later than all else, so there is always time for that. And `Things.beat` comes early in the shown turn, because the engine works on the next one from its middle on.

**Turns.** With 4,000 more people of one tribe in mission 25 a turn takes about 2 ms on an M5, and the dearest 3.5. With 14,000 who fight it takes 5.5. Most of it is people looking for enemies around them. Braves who have come to rest together do not all look for work in the same turn (`find_idle_work`, see `engine/README.md`). Who looks for a place to rest asks first who rests in a cell already, and only then how the ground is there, which is much cheaper.

**Nearly all fight.** In the original 800 orders, 2,000 objects and the search for a place limit a battle. A crowd has 6,552 more orders, and who sees enemies from the same cell shares one. Each fight, shot and body is an object, so there is room for 24,575. Of 14,000 people on the field of mission 16 about 10,300 are in a fight or meet somebody after two seconds (77 %), and most others shoot or go there. Without others half of them have fallen after ten seconds, as in the speed test. With `?crowd` others come for them (`Battle` in `crowd.ts`), each where the other tribe stands, or the armies would drift apart. So about 12,300 are there all the time, and 70 % fight. Who has fallen leaves the field after two seconds, and only one of seven has a soul that rises. Whom somebody attacks is chosen without sorting all whom he sees (`select_combat_target`), and in a crowd he looks from the middle outward and stops after 20. There full cells are remembered for a turn too, and only some of those who go after an enemy by themselves get a new route in each turn.

**What people lose in a crowd** (`Things.crowd`: it begins with 800 people around the camera, is whole from 1,200 on, and comes and goes within a second):

- The dark spot under the feet fades away. The shadows that the sun of 2D-HD throws stay.
- Trails and the dots of the map come once in a turn.
- Three of four puffs of dust are left out (`DUST` in `objects.ts`). Nearly all are from fights, and they were a third of the sorted list. That of falling buildings, earthquakes and fire gets thinner too.
- Weak people have no light around them, so the card places them too. It goes at once, when the crowd is whole. Who has fallen always goes that way.
- All 65,536 footprints would be used up in ten turns. So when they would last less than 60 turns, only some of the steps leave any (`Footprints.thin`). Up to about 270 steps in a turn nothing changes.

### The performance display

F3, `&performance` in the address, or a tap with three fingers shows and hides it (`app/developer/performance.ts`). The browser remembers it. "Copy" gives everything as text, also from the small state. On a small window the long state scrolls and takes the fingers there. Nothing is ever sent.

- **While it is off nothing is measured.** Switching it on puts clocks around the methods of the parts, of the picture's layers and of the renderer (`clocks.ts`), and switching it off takes them out. So no part knows of it. A new layer in `NAMED` of `picture.ts` shows up by itself.
- **The graph** shows the time from each picture to the next, so a long bar belongs to the work of its own picture. Blue had a tick, orange a turn.
- **The screen's rhythm** cannot be seen while the game draws, because a slow game keeps an even rhythm of its own. So the display leaves about 17 pictures empty when it is switched on, a quarter of a second at 60 per second, and measures those (`rhythm.ts`). It does so again when the game keeps for some seconds to another rhythm than the screen's, because a phone may have changed its screen to save its battery. It asks once for each such rhythm until the screen really changes, so a slow game that goes to and fro between 30 and 20 is stopped twice at most. These pauses count nowhere. Without an even answer, as in a browser that waits for no screen, it says "not known" and counts no missed pictures.
- **The rate just now** counts a picture that takes long before it is over.
- **The processor's time** is the game's own work. What the browser does afterwards, such as putting other elements of the page over the canvas, cannot be measured in the page. It only shows as missed pictures.
- **The card's time** comes from Three.js (`GPUTimer`): `timestamp-query` with WebGPU, `EXT_disjoint_timer_query_webgl2` with WebGL 2. Chromium cuts it to 0.1 ms. Some browsers offer neither.
- **Cut clocks:** Chromium counts in steps of 0.1 ms, others in whole milliseconds. Averages over many pictures are still right, single worst values are not.

### The speed test

The button "Speed test", or `?speedtest` in the address, loads the page anew and plays the same scenes on every machine, about five minutes (`speedtest.ts`). `?speedtest=HD day,HD night` plays only these, and `?speedtest=2D-HD` those of one look. All scenes are in `stations.ts`:

| Look | Scenes |
| --- | --- |
| Original | Mission 25 with the largest army and towns, 408 people and 857 objects at the start: the town, the coast, a flight, a battle of 320 more people, nine large spells, the high view, and the same place without more people and with crowds of 1,000, 2,000 and 4,000 |
| Ultra | the town once more |
| 2D-HD | a day in mission 10 on High, Medium and Low; the same in flight, close up, as a planet, and with the zoom going all the way; a meadow; low sun over water; desert, storm, snow with unseen land, a sea of lava and night in lands of their own; in mission 25 the town, the battle at sunset, the same crowds and two of 8,000 and 14,000, and the spells at night |

- **Each scene begins with a fresh mission,** and with the state of the engine as it was before the first scene. So it is the same whatever was played before it: the engine takes something over from one mission to the next, and a battle after another battle would go another way. The first six seconds of the mission pass unseen, because mission 25 fills the world with 600 effects then, and there would be no room for the battle. The look, the hour and the weather are set by the scene, all other settings of the picture have their standard. The player's own are not touched.
- **All pixels:** the world resolution is 100 % and there is no frame limit, so reports of any two versions can be compared. Four scenes, "HD auto day" and so on, are played once more with the resolution "Auto": what players get. The table says the resolution of each.
- **It counts ticks, not time:** 60 to settle down, then 160 that are measured. It stands in the place of the player's hands, so mouse and keys change nothing. A slow machine plays the same game, only longer. So the checksum at the end of a scene is the same everywhere with the same version; another one means that something besides the engine has changed the game. It is the one of the recordings (`checksum` in recording.ts) and covers all of `game_state`.
- **Then the world stands still** for about two seconds, and the same picture is drawn in groups that keep the card busy. A card that has little to do slows down, so only these times can be compared. The first picture of a group counts for nothing, because it wakes the card up, and only the quicker half of the groups counts, because other programs only add time.
- **"Without":** in turns with the whole picture, one thing in the world is hidden, such as the land, the models, the sorted list or the grass. Meshes with a `name` take part.
- **Each pass has its own time.** A card with tiles begins a pass before the last one has ended, so a pass counts from the end of all before it (`clocks.ts`). The names come from the files of 2D-HD (`Hd.drawers`) and from the textures that are drawn into. Beside it stands what the processor needs to hand the pass over.
- **The clock of the card is checked:** a card cannot work longer than from one picture to the next. Chrome with WebGL on Apple's cards says it does, about 30 times too long, because it counts the whole picture anew for each pass. Then the report leaves out all times of the card and says so.
- **Without a graphics card** the still part has one picture of each kind, and the page says that no time means anything.

"Could" is an estimate: 1000 divided by the time of the processor or of the card, whichever is longer. It leaves out the browser's own work.

On an Apple M5 at 3600 x 1956 two runs of the same version differ by about 1 % for the card. The times agree with `tests/page/price.ts`, and with the plain time that 60 pictures without a pause take.

**The report.** "Save the report" gives a zip file (`speedreport.ts`). Nothing is ever sent.

| File | Holds |
| --- | --- |
| `report.md` | for reading: how to read it, all scenes in one table, the card in 2D-HD by who draws, and for each scene its passes, what each thing costs, the sections of the processor and the slowest pictures |
| `report.json` | the same and more, not rounded |
| `pictures.csv` | every live picture with the time of each section |
| `scenes/` | what each scene looked like |

    node tools/speed-compare.ts before.zip after.zip

puts two reports of the same machine and window side by side, and shows what has changed by more than the noise. `tests/page/price.ts` does more for one change: it draws old and new code in turn, and finds pixels that differ.

The first form of the test, with six scenes in the original's look one after the other, measured in Chrome with WebGPU:

| Machine | Pixels | Pictures per second | Processor, ms | Card, ms |
| --- | --- | --- | --- | --- |
| MacBook, M1 Pro, 120 Hz | 3600 x 1956 | 120 at all stations | 1.5 to 2.8 | 5.8 to 7.9 |
| Phone, Mali-G615, 90 Hz | 2271 x 744 | 79 to 90 | 4.7 to 6.2 | 7.0 to 10.2 |
| Colab, Tesla T4, slow processor, 60 Hz | 2560 x 1440 | 45 to 60 | 5.4 to 16.9 | 1.8 to 6.0 |

In the screenshot from the T4 the world is black, and only the interface shows. The test now reads back what the card has drawn, so the next run will tell if only the screenshot is wrong.

`node tools/speed.ts <address> speed.json` plays it in Chromium without a window and saves the numbers and the report. `--only="HD day,HD night"` picks scenes. With `--free` it does not wait for a screen, so pictures come in bursts, and only the pictures per second count; `&free` in the address then keeps the page from asking for the screen's rhythm. `tools/speed.ipynb` does that in Google Colab on a Tesla T4. At the end it reads back a picture of the world from the card, from the page's canvas and from a screenshot, and counts the colours. If the card has drawn an empty picture it fails.

## 16. Tests

**Reference:** `tests/original/picture.py` lets the original draw a scene in the emulator, and saves the picture, the list of draw calls and the memory at the start of drawing. Our picture is made from **the same memory**, so nothing needs to be equal by luck.

Six comparisons:

1. **The pointer,** in Node: `python tests/original/pointed.py`, then `node tests/original/pointed.ts`. 77,200 places in 196 scenes, on the ground and in the world view: person, thing, ground, cell, exact point and target of a click are the original's in 77,061 [T]. 107 times the original hit one of its lines at the horizon, and 32 times we have land where it draws none.
2. **Marks,** in Node: `python tests/original/marks.py`, then `node tests/original/marks.ts`. Every triangle of a place, plan, box or beam has the original's tile and light, its bucket or the next one, and lies within a pixel; brackets show in the same scenes: 856 triangles in the 10 reference scenes with marks [T]. In any box thin parts at the border of a cell can differ (chapter 7, Marks): of 13 scenes with a box 7 agree in full, in the others 3 to 13 triangles are missing or too many, of 44 to 662.
3. **Numbers,** in Node, no browser, `node tests/original/people.ts` and `node tests/original/models.ts`: our list of sprite rectangles (place, size, order) and the group numbers must be equal; projected model corners within 0.4 pixels, with the same light and tile, and models, people and land painted in the same order wherever they overlap; land corners within 1/16.
4. **Steps,** `python tests/original/drawn.py`: splashes, dust, morphs and the wobble after a blast, which the original makes while it draws. The state of the game after it must be the same byte by byte.
5. **All around a model,** `python tests/original/turning.py`, then `node tests/original/turning.ts`: the camera turns around every kind of model, also on slopes and while it sinks. The triangles must be the original's, and at each pixel the same thing must be in front. It also finds holes, in the original and in ours as the player sees it. `tests/page/turning-page.ts` checks that the card shows the same, in any window.
6. **Pixels,** in Chromium, exact mode, 540 x 480 beside the control panel.

**Land, water and sky alone** [T]: the original drew 37 scenes without objects and interface, and sky and water in full colours. These are the starts of all 25 missions, the near and high views, four pictures while the view changes, another angle, and four villages.

| Area | Now | Limit |
| --- | --- | --- |
| Land, from 7 rows below the horizon: average difference | 0.4 to 1.4 | 2.0 |
| Land: pixels off by more than 32 | 0 to 0.09 % | 0.5 % |
| Sky, to 38 rows above the horizon: average | 0.1 to 1.4 | 2.0 |
| WebGPU against WebGL2 | at most 1 of 255 in any pixel, in 15 scenes | 0.1 % off by more than 32 |

What is left are single pixels on the edges of triangles, and the fine places of texture, which the original's card takes from corners cut to 1/16 pixel.

**With models, people and effects** [T]: `tests/original/look.ts` on the 42 scenes of spells, fights, falling buildings and the open Vault, on both backends, with the shadows of `shadows.ts`. All are within the limits, and WebGPU and WebGL2 give the same numbers. The largest are:

| Area | Average difference | Off by more than 32 |
| --- | ---: | ---: |
| Land, from the horizon down | 1.14, `spell-firestorm` | 0.17 %, `spell-earthquake-late` |
| 45 rows above the horizon | 1.63, `spell-ghosts` | 0.77 %, `spell-volcano-lava` |
| Sky above them | 1.01, `fight-big-near` | 0.32 %, the same |

`look.ts` gives the address `&part=`: how far the original was on the way to its last turn, `turnPartOf` in `tests/original/scene.ts`. Without it walking people stand elsewhere. What is left are single pixels at edges, and the outlines of people in near views.

Chromium needs `--enable-features=Vulkan --use-vulkan=swiftshader --use-webgpu-adapter=swiftshader` for WebGPU without a graphics card. Without them everything WebGPU draws stays black.

**Without the original:** wide windows show no sky below land (paint it magenta and count: none at 1920 x 1080 and 3440 x 1440 in missions 1 and 10, in views 0, 2, 3 and 4 at two angles each [T]); 40, 60, 144 and uneven pictures give the same places for the same time; a mission loaded ten times keeps its memory.

The pictures of the original are game art and do not belong into the repository. So the comparison runs where the game is installed, and `pnpm run check` stays without it.

## 17. Not checked

- Speed in Safari, Firefox, on tablets and on ordinary Windows PCs.
- Drawn, but nothing in the game makes one: linked objects (draw type 27). Not drawn, for the same reason: walls (draw type 33, building 10).
- View 4 as a picture of the original. Views 2 and 3 and four moments of a change (two to near, two to high) were compared for land and sky.
- A second output for distance next to our paint depth, shadow maps, and all other options.
- Whether real cards of 1998 drew land edges with clamping or with the inset.
- Mode 3, 22 and 32 faces and the glow of building lights in a picture.
