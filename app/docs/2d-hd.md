# The look "2D-HD"

Pixel people in a small, lit world, as in the HD-2D games. **The pixels stay hard, the light becomes modern.** Everything here is a choice of the player. It reads the state of the game and never changes it.

## Decided by the owner

- **Colours:** those of the original. The first form with bold, cinematic moods did not work: sand was no longer sand. Light, shadows and glow are new, the colours of land, people and sky stay those of each landscape. The owner chose the plainest of three trials.
- **Day and night:** a mission begins in the mood of its landscape in the original, such as the purple evening of Mission 2. Then the time moves on, about 20 minutes for a day. Nights are bright enough to play. A setting stops the time.
- **Blur:** in the normal view only the far horizon is soft. Close up it gets stronger, for the look of a model world. A slider changes it.
- **Weather:** snow in cold landscapes, mist over swamps, rain and passing clouds elsewhere. It comes and goes, each time a little different.
- **A new sky with real clouds.** The first one, painted as pixel pictures, did not work and goes. Clouds have a body in space, are lit by the sun, drift, and cast shadows on the land. Where the light falls right, rays come through their gaps. The colours of the sky behind them come from the original's sky of each landscape.
- **Soft shadows on buildings:** no hard edges at their corners or across their walls, or the small painted models look worse than in the original.
- **Relief for all textures:** normals made from the textures of ground and models, so thatch, wood and stone have depth, and buildings too.
- **Water with waves at the shore:** they roll in, break, leave foam and wet sand, and draw back.
- **Materials:** sand that glitters toward the light, grass that has real depth and moves in the wind, stone, rock, wet ground and lava that each take the light in their own way.
- **Free zoom, down to a small planet.** The view goes smoothly from close up to far away, not in steps. Far out the land curves into a small round world with its hills, buildings and the sky around it. People and things become icons there, as on the round map. It is a setting of its own: on in 2D-HD, possible in every look. Without it the steps and the world view of the original stay.
- **Speed comes first.**

## Rules

1. **Hard pixels:** textures and sprites are drawn as clean squares (`crisp.ts`). Light, shadow edges, haze and blur are soft. New particles are small squares of whole texels, in colours that go with the palette.
2. **One picture:** sprites get the same light, shadow and haze as the ground they stand on. Without that they look cut out.
3. **Light in linear colours, with room above white.** The last step only holds back what is very bright: no tint, no other contrast. Flat ground in the sun has exactly the colour of the original.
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
| 4 | **Free zoom and planet:** one number for the distance, one for the curve of the land; the whole map from far away with fewer details; icons; turn it by dragging, click to fly there; wheel toward the pointer, two fingers | 3 |
| 5 | **Water and materials:** reflections, foam, lava, wet ground, stone, trees in the wind | 1 |
| 6 | **Day and night:** the way of the sun and moon, colours of the sky, stars, lit windows, fireflies | 1, 2, 3 |
| 7 | **Weather:** rain, snow, mist, dark clouds that gather, dust and embers | 1, 3 |

After each step: pictures, the price, and the owner looks.

## What step 0 has built

`?set=2D-HD` in the address, or the preset of that name in the settings. The code is in `app/picture/hd/`, a file of its own that the browser only loads for this look.

| File | Holds |
| --- | --- |
| `moods.ts` | the light of the world as one row of numbers, and its uniforms |
| `region.ts` | the circle of land that is seen, and the horizon in the picture |
| `sun.ts` | the map of shadows |
| `effects.ts` | the kinds of lights, and which pictures of the original shine. All looks load it: it is a table |
| `lamps.ts` | the map of lights |
| `heaven.ts`, `clouds.ts` | the sky, and its pictures of clouds, made by code |
| `film.ts` | soft distance, glow, and from light to the colours of the screen |
| `hd.ts` | puts it together: the light on land, models, people and water, haze, the three levels |

**One picture:** shadows of the sun, lights, sky, world, soft distance (2 passes), glow (7), window.

- **The world** is drawn in linear light into two pictures at once: colour, and beside it the distance from the eye and how much a pixel shines. No effect needs the normal yet, so it is not kept. The depth buffer still holds the paint order. The light takes 4 bytes a pixel (`rg11b10ufloat`), or 8 on a card that cannot draw into that.
- **The light** is one row of numbers, nearly white. The sun stands where the light comes from that the original has painted into its land. The sky and the haze have the colours of the landscape's own sky.
- **Shadows** know only the flat world (`View.worldPoint`). The map lies along the light and on whole texels of the land, so it stands still while the camera moves and turns. Leaves and fences cast with their holes. People are cards that face the sun, with their own pictures as the shape.
- **The painted light is left out:** cells are baked for flat ground (`Painter.isFlat`), so the slopes and the shadows of buildings come from the sun. Only lava keeps its darkness: that is how it cools down.
- **Calm ground:** the original rounds each shade of the ground to its 256 colours, so rows beside each other jump in hue. Strong light shows that as confetti. 2D-HD takes the mean of nine shades, and keeps the light and dark grain. The opacity of a baked pixel says what it is: 0 water, a half land, up to 1 hot lava.
- **Lights** are not looped over. They are drawn from above into a small map of the land: the sum of their colours, and the mean way to them. A pixel reads two texels, however many lights there are. A burning building is one light, and so are 16 cells of lava. If there are too many, those that matter least go (strength over distance), and they are faded before. Where many lights meet their sum is limited. The map also holds the shadows of the high clouds.
- **The entries of the sorted list** say where they stand and how light falls on them (`Sorted.light`): as they are, for marks and bars; upright; a face of a model; or shining. A person has one light for his whole card, worked out for its corners and not for its pixels. The edge toward the sun is light of its own, so it is also seen on black hair.
- **The sky** is a picture of 1024 x 256 texels around the camera's direction, painted anew each time and shown with crisp edges. A texel belongs to a direction of the world. The lowest row lies on the horizon, which is a formula: `rise - fall * sqrt(1 + s * s)`. The high clouds are the ones whose shadows pass over the land. The heaps at the horizon are too far away to throw one. Each mission has heaps of its own, and at first the sun stands free beside one.
- **Water:** the sky in it only on the open sea. Pools and the shore stay dark. The sparks are short dashes on the way to the sun.
- **Haze** counts cells of land from the point that the camera looks at, the same in all views. No building loses more than 60 % of its colour.
- **Soft distance:** each colour counts as much as it is soft, so nothing of a sharp person runs into the background behind him. In the normal view only the last seventh of the way to the horizon is soft, and the two passes only draw the rows down to there.
- **Bright colours keep their hue** in the last step: the curve runs over the brightest of the three, and the others follow it. Else all fire would be white.
- **Shaders** are built before the first picture. If the player chooses 2D-HD or another level in the middle of a mission, the last picture stays until they are there.
- **The world view, the star map and the menus** are drawn as in the other looks.

**Price of High at 3600 x 1956** (7 million pixels). Counted and calculated, not measured. The time still has to be taken on real cards.

| Effect | Passes | Size | Reads | Memory |
| --- | ---: | --- | --- | ---: |
| World in light, with distance and shine | 0 more | full | 4 for the shadow and 2 for the lights on each pixel of land and models. People and effects read them per corner | 84 MB, and 338 MB for 4 samples. Cards that draw in tiles (Apple, phones) can keep the samples out of memory |
| Shadows of the sun | 1 | 2048 x 2048 | 1 per texel that is covered | 12 MB |
| Lights and shadows of clouds | 1 | 256 x 256 | 1 | 1 MB |
| Sky | 1 | 1024 x 256 | 9, and 1 on the screen | 3.3 MB |
| Soft distance | 2 | quarter each way | 8 and 17, so 1.6 for each pixel of the screen, and about 0.7 in the normal view | 7 MB |
| Glow | 7 | quarter down to a 32nd | 8, then 5 each: 1 for each pixel of the screen | 2.3 MB |
| Last step | 0 more, it is drawn with the interface | full | 4 | |

**The processor** has more to do: 14 calls of `render` in place of 2, each with some work and garbage of Three.js, 16 bytes more for each entry of the sorted list, and up to 48 lights. The cells are searched for lava once per turn of the game. Our own code makes nearly no garbage. Buffers go to the card once per picture.

**Medium:** one read for the shadow in place of four, the map of shadows only every second picture while the camera stands still, 32 lights, glow in three sizes. **Low:** also a map of shadows of half the size, 16 lights, no soft distance, glow in two sizes (3 passes), no samples, and a world of at most 2.4 million pixels.

**Not yet:** the level does not choose itself; it is High until the player changes it. There are no materials, no weather, and the time does not move.
