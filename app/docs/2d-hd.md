# The look "2D-HD"

Pixel people in a small, lit world, as in the HD-2D games. **The pixels stay hard, the light becomes modern.** Everything here is a choice of the player. It reads the state of the game and never changes it.

## Decided by the owner

- **Colours:** bold and cinematic. Strong moods, deep shadows, golden evenings. The colours of the tribes and small things in a fight must still be easy to tell apart.
- **Day and night:** a mission begins in the mood of its landscape in the original, such as the purple evening of Mission 2. Then the time moves on, about 20 minutes for a day. Nights are bright enough to play. A setting stops the time.
- **Blur:** in the normal view only the far horizon is soft. Close up it gets stronger, for the look of a model world. A slider changes it.
- **Weather:** snow in cold landscapes, mist over swamps, rain and passing clouds elsewhere. It comes and goes, each time a little different.
- **A new sky with clouds of its own.** Clouds in the style of pixel pictures, lit by the sun, with bright edges and dark undersides, drifting in layers. Sun, moon and stars. The clouds that one sees are the ones whose shadows pass over the land.
- **Free zoom, down to a small planet.** The view goes smoothly from close up to far away, not in steps. Far out the land curves into a small round world with its hills, buildings and the sky around it. People and things become icons there, as on the round map. It is a setting of its own: on in 2D-HD, possible in every look. Without it the steps and the world view of the original stay.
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
| 4 | **Free zoom and planet:** one number for the distance, one for the curve of the land; the whole map from far away with fewer details; icons; turn it by dragging, click to fly there; wheel toward the pointer, two fingers | 3 |
| 5 | **Water and materials:** reflections, foam, lava, wet ground, stone, trees in the wind | 1 |
| 6 | **Day and night:** the way of the sun and moon, colours of the sky, stars, lit windows, fireflies | 1, 2, 3 |
| 7 | **Weather:** rain, snow, mist, dark clouds that gather, dust and embers | 1, 3 |

After each step: pictures, the price, and the owner looks.
