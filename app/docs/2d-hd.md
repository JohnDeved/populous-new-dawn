# The look "2D-HD"

Pixel people in a small, lit world, as in the HD-2D games. **The pixels stay hard, the light becomes modern.** Everything here is a choice of the player. It reads the state of the game and never changes it.

## Decided by the owner

- **Colours:** bold and cinematic. Strong moods, deep shadows, golden evenings. The colours of the tribes and small things in a fight must still be easy to tell apart.
- **Day and night:** a mission begins in the mood of its landscape in the original, such as the purple evening of Mission 2. Then the time moves on, about 20 minutes for a day. Nights are bright enough to play. A setting stops the time.
- **Blur:** in the normal view only the far horizon is soft. Close up it gets stronger, for the look of a model world. A slider changes it.
- **Weather:** snow in cold landscapes, mist over swamps, rain and passing clouds elsewhere. It comes and goes, each time a little different.
- **A new sky with clouds of its own.** Clouds in the style of pixel pictures, lit by the sun, with bright edges and dark undersides, drifting in layers. Sun, moon and stars. The clouds that one sees are the ones whose shadows pass over the land.
- **Speed comes first.**

## Rules

1. **Hard pixels:** textures and sprites are drawn as clean squares (`crisp.ts`). Light, shadow edges, haze and blur are soft. New particles are small squares of whole texels, in colours that go with the palette.
2. **One picture:** sprites get the same light, shadow and haze as the ground they stand on. Without that they look cut out.
3. **Light in linear colours, with room above white,** and one place at the end that brings it to the screen: exposure, colour mood, glow.
4. **A price for everything.** Each effect has a number in the table below, measured on real cards with the speed test. All together: at most 3 ms per picture on an Apple M1 Pro at 3600 x 1956, and 144 pictures per second at 1440p on a mid-range PC.
5. **Three levels:** High, Medium and Low, chosen by themselves from the time of the card and changed slowly, never in the middle of a movement. Low has light, one shadow map and glow.
6. **Half or quarter size** for glow, blur, rays and haze. No method that needs several old pictures: people jump from pose to pose and would leave trails. No ray tracing.
7. **Nothing for the others:** the looks Original, Ultra and Pixel art build none of these shaders and buffers.

## Steps

| Step | What | Needs |
| --- | --- | --- |
| 0 | **One test scene:** a village in the evening, Firewarriors fight, under the new sky. Light, shadows, glow, haze and blur in a first form, with pictures before and after. The owner decides on the direction | |
| 1 | **Light:** the world in linear colours, distance and normal beside it; the sun; one shadow map; people cast their own shape; light at the edge of sprites; colour moods for each landscape | 0 |
| 2 | **Glowing things:** a list of lights from the state of the game (shots, Lightning, Firestorm, lava, burning houses and trees, torches), glow | 1 |
| 3 | **Sky and depth:** sky, clouds and their shadows, haze, blur, rays of the sun | 1 |
| 4 | **Water and materials:** reflections, foam, lava, wet ground, stone, trees in the wind | 1 |
| 5 | **Day and night:** the way of the sun and moon, colours of the sky, stars, lit windows, fireflies | 1, 2, 3 |
| 6 | **Weather:** rain, snow, mist, dark clouds that gather, dust and embers | 1, 3 |

After each step: pictures, the price, and the owner looks.

## What step 0 has built

`?set=2D-HD` in the address, or the preset of that name in the settings. The code is in `app/picture/hd/`, a file of its own that the browser only loads for this look.

| File | Holds |
| --- | --- |
| `moods.ts` | each mood as one row of numbers, which landscape begins with which, and the uniforms of the mood that shows |
| `region.ts` | the circle of land that is seen, and the horizon in the picture |
| `sun.ts` | the map of shadows |
| `lamps.ts`, `effects.ts` | the map of lights, the kinds of lights, and which pictures of the original shine |
| `heaven.ts`, `clouds.ts` | the sky, and its pictures of clouds, made by code |
| `film.ts` | soft distance, glow, and from light to the colours of the screen |
| `hd.ts` | puts it together: the light on land, models, people and water, haze, the three levels |

**One picture:** shadows of the sun, lights, sky, world, soft distance (2 passes), glow (7), window.

- **The world** is drawn in linear light into two pictures at once: colour, and beside it the distance from the eye and how much a pixel shines. No effect needs the normal yet, so it is not kept. The depth buffer still holds the paint order.
- **Shadows** know only the flat world (`View.worldPoint`). The map lies along the light and on whole texels of the land, so it stands still while the camera moves and turns. Leaves and fences cast with their holes. People are cards that face the sun, with their own pictures as the shape.
- **The painted light is left out:** cells are baked for flat ground (`Painter.isFlat`), so the slopes and the shadows of buildings come from the sun. The opacity of a baked pixel says if it is land, water or lava.
- **Lights** are not looped over. They are drawn from above into a small map of the land: the sum of their colours, and the mean way to them. A pixel reads two texels, however many lights there are. The map also holds the shadows of the high clouds.
- **The entries of the sorted list** say where they stand and how light falls on them (`Sorted.light`): as they are, for marks and bars; upright; a face of a model; or shining.
- **The sky** is a picture of 1024 x 256 texels around the camera's direction, painted anew each time and shown with crisp edges. A texel belongs to a direction of the world. The lowest row lies on the horizon, which is a formula: `rise - fall * sqrt(1 + s * s)`. The high clouds are the ones whose shadows pass over the land. The heaps at the horizon are too far away to throw one.
- **Soft distance:** each colour counts as much as it is soft, so nothing of a sharp person runs into the background behind him.
- **The world view, the star map and the menus** are drawn as in the other looks.

**Price of High at 3600 x 1956** (7 million pixels). Counted, not measured. The time still has to be taken on real cards.

| Effect | Passes | Size | Reads | Memory |
| --- | ---: | --- | --- | ---: |
| World in light, with distance and shine | 0 more | full | 4 for the shadow, 2 for the lights, on every pixel but the sky | 113 MB, and 451 MB for 4 samples. Cards that draw in tiles (Apple, phones) can keep the samples out of memory |
| Shadows of the sun | 1 | 2048 x 2048 | 1 per texel that is covered | 12 MB |
| Lights and shadows of clouds | 1 | 256 x 256 | 1 | 1 MB |
| Sky | 1 | 1024 x 256 | 9, and 1 on the screen | 3.3 MB |
| Soft distance | 2 | half each way | 8 and 17, so 6.3 for each pixel of the screen | 28 MB |
| Glow | 7 | quarter down to a 32nd | 8, then 5 each: 1 for each pixel of the screen | 4.7 MB |
| Last step | 0 more, it is drawn with the interface | full | 4 | |

The processor has little more to do: 16 bytes more for each entry of the sorted list, up to 48 lights, and a look at the cells for lava, once per picture. Nothing is allocated per picture.

**Medium:** one read for the shadow in place of four, soft distance at a quarter of the size, 32 lights. **Low:** also a map of shadows of half the size, 16 lights and no soft distance.

**Not yet:** the level does not choose itself; it is High until the player changes it. Water only has the sky in it and sparks of the sun. There are no materials, no weather, and the time does not move.
