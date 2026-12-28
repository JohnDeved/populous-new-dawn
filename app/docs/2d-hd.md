# The look "2D-HD"

Pixel people in a small, lit world, as in the HD-2D games. **The pixels stay hard, the light becomes modern.** Everything here is a choice of the player. It reads the state of the game and never changes it.

## Decided by the owner

- **Colours:** those of the original. The first form with bold, cinematic moods did not work: sand was no longer sand. Light, shadows and glow are new, the colours of land, people and sky stay those of each landscape. The owner chose the plainest of three trials.
- **Day and night:** the sky and its light are our own in all missions, not those of the original: the owner found them better. Each mission only keeps the time of day that its sky was painted for, such as the evening of Mission 2, and the time goes on from there. A day is 10 minutes of play, six and a half of them for the sun. Nights are dark, and one can still play. A setting stops the time.
- **Blur:** that of a real lens. In the normal view the far land and the sky are soft, close up it gets stronger, for the look of a model world, and high up there is none. What is near the camera stays nearly sharp. Lights out of focus are discs. A slider changes it.
- **Weather:** snow in cold landscapes, mist over swamps, rain and passing clouds elsewhere. It comes and goes, each time a little different.
- **Real clouds over the world.** The sky has none of its own. They are bodies in the world, puffy and billowing, at three heights: small ones low over the land, large ones high above. They stand still in the world and only drift. What one plays on lies behind a light veil at most. They cast plain shadows on land, water, houses and people. No star of beams around the sun, and no disc that sticks to the view: the sun stands where its light comes from.
- **Soft shadows on buildings:** no hard edges at their corners or across their walls, or the small painted models look worse than in the original.
- **Relief for all textures:** normals made from the textures of ground and models, so thatch, wood and stone have depth, and buildings too.
- **Water with waves at the shore:** they roll in, break, leave foam and wet sand, and draw back.
- **Materials:** sand that glitters toward the light, grass that has real depth and moves in the wind, stone, rock, wet ground and lava that each take the light in their own way. They may look real and need not be pixels.
- **Free zoom, down to a small planet.** The view goes smoothly from close up to far away, not in steps. Far out the land curves into a small round world with its hills, buildings and the sky around it. People and things become icons there, as on the round map. It belongs to 2D-HD, without a setting of its own. In the other looks the steps and the world view of the original stay.
- **Speed comes first.**

## Rules

1. **Hard pixels for people, buildings, the ground and the pictures of the original:** they are drawn as clean squares (`crisp.ts`). The ground has one colour and one normal for each painted texel. Light, shadow edges, haze and blur are soft. New particles are small squares of whole texels, in colours that go with the palette.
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

`?set=2D-HD` in the address, or the preset of that name in the settings. With `&cheats`, such as `?mission=10&set=2D-HD&cheats`, a small window beside the game changes the time of the day and the weather ([settings.md](settings.md), chapter 5). The code is in `app/picture/hd/`, a file of its own that the browser only loads for this look.

| File | Holds |
| --- | --- |
| `moods.ts` | the light of the world as one row of numbers, and its uniforms |
| `daytime.ts` | the light and the sky of each hour, and the hour at which a mission begins |
| `region.ts` | the circle of land that is seen, and where the ball of the world ends in the picture |
| `sun.ts` | the two maps of shadows, a sharp and a soft one |
| `corners.ts`, `reliefs.ts` | worked out once for each mission, in the thread of `finer-worker.ts`: normals and openness of each corner of the models, and the relief of their tiles |
| `depth.ts` | both on the card, and how a shader asks for them |
| `effects.ts` | the kinds of lights, and which pictures of the original shine. All looks load it: it is a table |
| `lamps.ts` | the map of lights; sparkles close to each other are one steady light |
| `hues.ts` | what colours a sky has, and for which time of the day that of the original is painted |
| `clouds.ts` | the clouds as a field in space, and their shadows |
| `sight.ts` | the way of a look through that field |
| `flock.ts` | the clouds in the picture, before or behind what stands there |
| `heaven.ts` | the sky: colours, stars, sun |
| `rays.ts` | light in the air |
| `ground.ts` | what the ground is made of, its relief, and how each kind takes the light |
| `details.ts` | the small repeating pictures of it: ripples, soil, crust and glitter |
| `patches.ts` | the soft noise that moves a border between two kinds of ground |
| `grass.ts` | tufts that stand on it |
| `trails.ts` | where people have just been, for the grass |
| `forces.ts` | blasts, shots and storms that bend grass and leaves |
| `shore.ts` | how far each corner of the map is from the shore |
| `water.ts` | the sea and the waves at the shore |
| `wakes.ts` | foam behind boats, rings around swimmers and splashes |
| `weather.ts` | the weather as a few numbers that change softly |
| `mist.ts`, `unseen.ts` | the mist on land that nobody has seen, and how it opens. Only in missions 9 and 18 |
| `falls.ts` | rain, snow, ash and dust |
| `wet.ts` | wet ground, puddles and fresh snow |
| `film.ts` | soft distance, discs of light, hot air, glow, and from light to the colours of the screen |
| `hd.ts` | puts it together: the light on land, models, people and water, haze, the three levels |

**One picture:** shadows of the sun and their blur (2), lights, sky, world, soft distance (2 passes, close up 3) and its discs of light (5), glow (7), window.

- **The world** is drawn in linear light into two pictures at once: colour, and beside it the distance from the eye and how much a pixel shines. No effect needs the normal yet, so it is not kept. The depth buffer still holds the paint order. The light takes 4 bytes a pixel (`rg11b10ufloat`), or 8 on a card that cannot draw into that.
- **An hour of the day** (`daytime.ts`, `Picture.sky`): each hour has a row of numbers for light, sky and clouds, and between them all runs smoothly. At 9 the sun, and at 22:33 the moon, stands where the light of a mission comes from. Sun and moon change places at 5:36 and 20:00, while neither gives light and no cloud casts a shadow. The light on the land is never flatter than 16 degrees, only the disc sinks to the horizon.
- **The running day:** the setting "Day and night". It is the standard. A mission begins at 9, at 17:48 if its sky in the original is one of the evening (missions 2, 3, 10 and 21 to 24), or at 22:33 if it is one of the night (5, 7, 11 and 25), see `paintedFor`. The time goes with the play: it stands still in a pause, and a faster game has no faster day. A saved game gets its hour back from its number of turns. Each picture has the light of its own moment, so nothing moves in steps. While the camera stands only every second one has a new light, because the map of shadows rests in the others.
- **Shadows while the sun moves:** the sides of the map are two fixed directions on the land. A place in it is where the ray of light through a point meets the ground at height 0. So a texel is always the same piece of land, and only the shadows move over the grid. For the light of a mission this is the map that lies along the light. With a low sun some high land far away lies beside the map and is in the sun.
- **The light** is one row of numbers, nearly white. The sun stands where the light comes from that the original has painted into its land. The sky and the haze have the colours of the landscape's own sky.
- **Shadows** know only the flat world (`View.worldPoint`). The map lies along the light and on whole texels of the land, so it stands still while the camera moves and turns. Leaves and fences cast with their holes. People are cards that face the sun, with their own pictures as the shape.
- **Soft shadows:** beside the sharp map lies a small one, half as wide. It holds the height of what the sun meets and its square, both blurred, so one read gives wide soft edges (a variance shadow map). Heights in place of depths, because flat land then has one value everywhere, and nothing has to be moved off its own surface to stay free of stripes. Models only read the soft map. A thin sharp line cut their small pictures to pieces. The ground reads the soft one too, and the sharp one only inside a shadow whose thing is less than 260 units high: so a shadow is clear at the feet and soft at the head. A person reads the soft map once for his whole card. Both maps lie on whole texels of the soft one. In the sharp map the land lies 600 units farther from the sun than it is. So only buildings, trees and people cast a sharp shadow on land that is near them, and a hill casts through the soft map.
- **Light on models:** strong, with a clearly lit side and a shaded one that is about half as bright on the screen, and never black. The owner has approved this light. The light runs softly around the body and does not show its few faces. The sun is stronger on them than on the ground, so a side in the sun is as bright as in the original. The relief only makes places on a side lighter and darker, never the whole side: the form comes first.
- **Rounded normals:** faces with a common edge that bend less than about 70 degrees are one round form, and all that meet at a corner of it have one normal there. So are the four walls of a tower or a post, but not a board, whose sides are much narrower than its front. At other edges a little of the other side is mixed in: they stay, but are not hard. So is the edge where a roof of straw lies on a wall. More than half of all faces of the models are in the sorted list, because their tile has holes. They get the same normals: the list says which triangle it is and how it is turned, in the number for its kind of light (`faceOf`).
- **No shadow of a form on itself:** where a side turns away from the sun, the map of shadows would draw the corners of the mesh. There only the smooth light counts. The map counts where the side meets the sun, and wherever the thing that casts is well above, such as eaves or a tower.
- **Openness:** each corner looks in 14 directions, up to 190 units of its model far, for the ground and the other faces. Under a roof, in a corner and at the foot of a wall there is less light of the sky.
- **Relief:** the height of a texel is its brightness beside that of the texels around it. Groups count more than single texels, and a texel in quite another colour than its tile counts as painted on: signs of a tribe stay flat. It follows the picture: there is one normal for each square that is drawn, made on the same finer grid and read without mixing neighbours, and the rounded normal of the form is also taken once in the middle of each square (`Skin.once`). So light and colour change at the same edges. Nothing is added that is not painted there. Straw, plaster and wood are a third steeper than carved stone, which has stronger lines of its own. It has smaller copies, so far away it is flat. It is read through the number of the tile that shows, so flames and the like have their own. Green texels are leaves, and let light through.
- **Trees in the wind** (`wind.ts`): only the corners of leaves move, their picture stays still on them, and trunk and branches stand. The time of the slow waves belongs to the whole tree, so a crown sways as one body and what hangs swings as one piece. A gust lies where both waves of the wind in the grass come together: a tree bends in about two seconds and comes back in four. Blasts, shots and storms push the leaves as they push the grass, a crown by at most 5 % of the height of its tree and its hanging ends by twice that. Burning and falling trees do not sway. The processor places the leaves, and the shader of the shadows does the same.
- **Smoke of buildings** (`smoke.ts`): over full huts, damaged and burnt ones, one card with a plume in place of each of the original's pictures. Nine round puffs rise, grow, lean with the gust and fall apart, each with a bright side toward the sun, in whole texels and five shades. The game says where the smoke is, when it begins and ends, and how old a puff is. It costs up to 9 reads for each pixel of a card. The dust over single flames is still the original's picture.
- **The foot of buildings and trees:** the ground beside them is up to half darker, by the shade that the game itself keeps for each corner of the map.
- **Fire** has the colours of its picture. Only the glow around it is strong. Its light runs over the relief of walls and roofs as that of the sun does.
- **Tried and left out:** people that are rounded from the outline of their picture: hardly seen beside the edge of light that they have already. Stones, straw and joints at different depths (parallax occlusion mapping): the look did not fit the game.
- **The painted light:** cells are baked without the shadows of buildings (`Painter.isFlat`). The light of slopes stays: in the original it also changes the hue, so a bright side is another colour and not only a brighter one. The sun changes such a side less, or its light would count twice. Lava keeps all of its darkness: that is how it cools down.
- **Calm ground:** the original rounds each shade of the ground to its 256 colours, so rows beside each other jump in hue. Strong light shows that as confetti. 2D-HD takes the mean of nine shades, and keeps the light and dark grain. Sand keeps most of the original's speckles, because they are its grains, and each texel is a little lighter or darker. The opacity of a baked pixel says what it is: 0 water, more is land, see `kindOf`.
- **What the ground is made of** (`Materials`): grains, plants, rock and wet, 0 to 1 each, 8 x 8 texels for a cell, blended. The colours of the landscape decide (`madeOf`), so it works for all of them: bright and pale is sand or snow, green has grass, strong brown has some dry tufts, dull grey is stone. In the deserts (`DESERTS`) all dry ground is sand. Steep land and cliffs are rock, swamps are wet. Where people have walked less grows. A second picture of that size holds the mean colour, for the grass.
- **Beaches:** 1.85 cells of sand on every gentle shore. The owner does not want them any narrower. Sand lies low: the steeper the land, the less high it climbs (`CLIMBS`), so there is none on cliffs, none behind them, and a flat strip at their foot is all sand. It ends in bays and tongues that fray into small patches, with sandy earth beside them. Beside the sea no ground has the colour of water. With the finest land the shader works the same beach out in squares half as large (`Relief.coast`).
- **Paths** are only painted, as in the original, and on pale sand they are darker than the sand. They have no relief: the opacity says how much brighter footprints made a texel, and the relief divides that out.
- **The wide relief:** one picture of 256 x 256 texels for each landscape, made from the detail that the original paints the land with (`disp0`). So its bumps lie where the painted ones are. It holds the slope and the height. On sand it is weaker, or it looks like folds of cloth.
- **The painted relief:** earth and rock get the normal of each texel from the painted picture: what is light stands out, joints are low and a little darker.
- **On walls** the squares lie along the face and not on the map from above, or they would be long stripes (`faceOf`).
- **The fine relief** (`details.ts`): pictures of 256 x 256 texels for 8 x 8 cells, painted once by code in a thread of their own: ripples of sand, soil, plates with cracks. Each texel holds the slope, the height and one number for the colour. They have smaller copies, so far away they are flat and nothing flickers. The wide relief lies in the same texture: a shader may read 16, and the finest land needs all of them. One more and the card draws no land at all.
- **Sand** has ripples that wander, split and end, where it is flat and dry and nothing else is painted. Near the sea it is smooth and darker.
- **Grains** of sand glint where the ground itself, with its ripples, mirrors the sun into the eye: thin bands of single golden texels, most faint and one in twenty bright. The sides of ripples that lie toward the sun also have a few in every other view, on pale beaches more than in deserts. None are in the shade or in rain, and hardly any at night. **Snow** sparkles everywhere in the sun, white and a little coloured. Both change when the camera moves or turns.
- **Rock** is what the original paints on steep land and cliffs, with a dull shine.
- **Swamp** is dark mud with pools between it. The sky and the sun lie on them.
- **Lava** is a crust of dark plates with light from the cracks. Where it is hot in the original's painting there is little crust, where it is cooler more. Many squares of it beside each other throw no more light than one.
- **Grass:** 36 tufts of 7 blades in a full cell on High. A blade is a column of whole texels in the colour of its ground, darker at the foot and lighter at the tip, and against the sun light comes through the tip. It bends as its upper half moves aside. The processor only lists cells in the picture that have plants, with a number for how dense they are, and never a tuft. The shader gives each tuft its place and size by chance numbers, always the same. All of it stands up to 7 cells behind the middle and none after 18, counted as the haze is. So in the normal view it comes and goes within the haze. When the camera is farther out the haze begins later, and some of it grows in clear air. Each tuft there grows slowly while the camera comes nearer, the ones with the lowest numbers first, and it begins in the colour of the ground. The normal view has all of it in every window, and on the way out it leaves until things are 0.42 as large (`densityOf`, `leavesAt`). A picture with very much grass makes all of it thinner. Gusts are two waves that run over the map. New land has none while it is wet.
- **Grass and people** (`trails.ts`): a map of the whole world, 8 texels for a cell. In each picture people draw the way that they have gone since the last one into it, where they are drawn and not where their turn ends. So blades part as smoothly as people walk, 0.3 cells to each side, and swing back in under two seconds. Boulders and vehicles do it while they move. Marks, clicks, orders and plans do not (`treads`). Grass lies 40 units of depth before its ground and people 300, so it never hides them. Nothing grows under buildings, plans and the place of a building in hand.
- **Forces** (`forces.ts`): blasts, shots, Lightning, Tornado, Swarm, Earthquake, the steps of the Angel of Death, a Shaman who comes down and low balloons bend grass and leaves. Only what is named there does. At most 32 are drawn into a small map around the camera, a lean for each texel, so grass reads it once. A thing that is hit swings back past where it stood, and rests after a second and a half. Both maps run with the clock of the game and stand still in a pause.
- **Lights** are not looped over. They are drawn from above into a small map of the land: the sum of their colours, and the mean way to them. A pixel reads one texel, and a second one where a lamp shines, however many lights there are. A burning building is one light, and so are 16 cells of lava. If there are too many, those that matter least go (strength over distance), and they are faded before. Where many lights meet their sum is limited. The map also holds the shadows of the clouds.
- **The entries of the sorted list** say where they stand and how light falls on them (`Sorted.light`): as they are, for marks and bars; upright; a face of a model; or shining. A person has one light for his whole card, worked out for its corners and not for its pixels. The edge toward the sun is light of its own, so it is also seen on black hair.
- **Finished pictures** (`finished.ts`): people and effects are read from a texture of 2048 x 2048 that holds them in their own colours, painted by the processor when they are first seen. All layers of a person (body, clothes, tribe) are one picture there, so each pixel of him is drawn once and takes one blended read in place of four pairs. Only his outline has the edge of light, not that of his clothes. Who is seen through keeps his layers. When the texture is full, what is missing is drawn from the bytes of the original for one picture, and the next one begins with an empty texture. With round outlines or people of one size it is not used.
- **Colours of the sky:** the backdrop of the original (`dsky0-Xb`), row by row, as one sees it there: under a veil of its two layers of clouds, by their mean colour and opacity. The land hides its lowest fifth, where the colours are strongest, so it is left out. The glow at its foot goes half around the horizon. The clouds have the bright, the middle and the dark colours of the original's two cloud pictures.
- **The sky** is painted into a small picture of the directions around the camera and shown soft behind the world. So it costs the same in every window, and the land's edge stays sharp. While the camera stands it is painted only every second picture. The sun is 38 degrees high, and so in no picture of today's views.
- **Stars** (`stars.ts`) are where the sky is dark, and fade in the bright air low down: few bright ones, some of middle size, and more that one only finds when looking for them. Each is worked out for the pixel, from cells on a cube around the camera, so it is one or two pixels wide in every window. They twinkle, each in its own time. They stand still around the ball of the land, so a star stays over its place there: whoever goes over the land sees them come up before him and go down behind him. The whole sky of them also turns once in 20 minutes, or as fast as the moon when the day runs.
- **Sun and moon** (`disc.ts`) stand the same way around as light and shadows, so each shadow points away from the disc. They are far away: they stay where they are while the camera turns or goes over the land, or the owner saw them wander. The camera looks down on a small ball, and sees the edge of the land far below level. So the disc is as high over that edge as the sun is over flat ground, for who looks toward it. From 36 degrees up it stands exactly where the light comes from, which is out of the picture in the normal view. It fades in and out in the last three degrees, because sun and moon change places there.
- **The clouds** are one field over the map. A picture of 512 x 512 goes once around the world and says how high the heaps rise at each place, with a number for each of the three levels: each cloud is a dozen domes that stand in each other. One of 64 x 64 x 64, read in two sizes, takes billows away from them. Code makes both once. Each level has its own wind, so they move against each other. What goes away on one side of the map comes back on the other.
- **Where they fly:** the undersides are 1700, 2750 and 4400 camera units high, a cloud up to 200 more or less. No land is higher than 1024. This never changes with the camera, or clouds would shoot up when one comes near. The camera looks down, so in the normal view low clouds come into the picture 11,300 units away and high ones 19,000 units away. Nearer ones are above the upper edge.
- **What one plays on is free:** up to half zoomed out no cloud is before the land in the middle of the picture. They begin beyond 60 % of the way to its edges, softly. Up to 3200 units there is nothing, up to 7200 a veil of 8 %, and from 8500 on a cloud is full. A veil is all light, or it would look like smoke.
- **Sails and ropes before them:** each pixel knows one distance, and how much of it is sky or how much it mirrors. One sees through a sail, so its pixel is a mixture. Before the sky the mixture says how much of the sky is seen, and clouds cover only that much. Such a pixel is as sharp as the sail, not as soft as the sky. Before the land and the water a sail writes its own distance and nothing else. Else a part of what the water mirrors would be left, and the sail would mirror or show clouds as if it were sky. Where the water ends is taken as one height for all directions, though its waves differ. So a few rows of a sail right at the horizon can still be soft.
- **Drawing them:** the layer is a ball around the ball of the land, so one square root says where a line of sight meets it, going in and coming out. First each block of 8 x 8 pixels (not far out, where the picture is finer) sends one look, a cone as wide as the block, and finds from where to where there are clouds at all (`Sight.reach`). Then each pixel goes only there, in large steps where nothing is near and in small ones in a cloud. How far it is to the next cloud follows from the shape of the heaps: `room` in `LEVELS`. In a cloud it looks a few times toward the sun, but not in a veil and not where a step hardly shows. This is done on a third of the size each way, with the distance of what is seen. The last step compares that with the distance of each pixel of the world, so towers and hills before a cloud have sharp edges. While the camera stands each picture draws a quarter of it, but lightning always all. The water mirrors the same picture.
- **Shadows of clouds** come from the same field, on the map of lights. They fall steeper than the sun, a third of the way that its light would take (`ASIDE`), and get longer with a low sun as all shadows do. So one can still match them with their clouds, and see how high those are. They are a little smaller than the clouds. About a third of the land lies in one. They take 80 % of the sun and a third of the light of the sky. Where the original has one closed layer, long soft streaks are in place of all clouds.
- **Zooming out** goes up through all three levels. The clouds near the eye are veils then, so nothing turns white. Farther up they are full again, and lower, with their shadows on the land below.
- **Rays of the sun** (`rays.ts`): with a low sun shafts of light come through gaps of the clouds, and soft shade lies between them. From twelve places in the air behind each pixel one looks toward the disc, through all three levels of the clouds, on a quarter of the size each way. The light runs in parallel lines, so one picture of at most 512 x 320 texels, taken from the disc, says for all these places how much comes through each level. So they fan out from the sun that one sees, and point the same way as all shadows. Only what is brighter or darker than the air around it is drawn, or the whole sky would get paler. They are only in the sky and over far land and sea, never before what one plays on. They are strongest from 7 to 17 degrees of sun and while a storm opens. Below that they fade, until about 6:30 and from 18:50 on, because they would point up from the edge of the land. There are none from 49 degrees on, under a closed cover, far out, and on Low.
- **Water:** see its own chapter below.
- **Haze** counts cells of land from the point that the camera looks at, the same in all views. No building loses more than 60 % of its colour.
- **Soft distance:** each colour counts as much as it is soft, so nothing of a sharp person runs into the background behind him. Each place gathers others on its disc: 7 or 21, so that they lie one or two pixels apart. Larger discs read smaller copies of the picture, and a third pass fills what is between their places. So there are no rings, and nothing flickers. Water with its mirror and the clouds are drawn into the small picture first, and are soft with all else. The passes only draw the rows down to where something is soft, and nothing under the control panel.
- **Discs of light:** what shines is far too bright and small for that. The picture is cut into small tiles. Each adds up its light, moves toward the light of the tiles beside it, so that one flame becomes one disc, and draws one disc there with the size of its softness and its light divided by its area. The middle is the mean of the light, so a disc moves as its flame does. The glow then comes from the discs. Stars are too small for a disc and stay points, as on photos.
- **Hot air** moves the place that the last step reads by one or two pixels: far away in blazing sun, and over fire and lava, which the glow below a pixel tells.
- **Bright colours keep their hue** in the last step: the curve runs over the brightest of the three, and the others follow it. Else all fire would be white.
- **Shaders** are built before the first picture. If the player chooses 2D-HD or another level in the middle of a mission, the last picture stays until they are there.
- **The star map and the menus** are drawn as in the other looks.

## Free zoom and planet

**One number,** `z` in `app/controls/zoom.ts`: how many octaves farther away the eye is than in the normal view. -1 is close up, twice as large, 1 is high up, and about 2.7 is the whole world. The lens stays the same, so most of the way is distance and not turning.

- **The tilt** changes little and evenly, as in strategy games of today: 17 degrees close up, 23 in the normal view, 40 high up, 90 over the planet. So the sky stays in the picture up to a little beyond the normal view. `TILTS` also has a steeper row, with `?steep` in the address. The original's three tilts only count for the rules.
- **The player tilts it too:** the middle or the right button held turns the view, and tilts it with up and down, 12 to 65 degrees. That stays until he goes far out.
- **The camera looks at the land** and not at the sea below it, at the mean height of the hills around, and follows that softly. So nothing sinks or rises while the view tilts. Where a hill would come before the eye it looks down more steeply.
- **What is under the pointer** stays there to the pixel, except far out on the way away.
- **Keys and the edge of the screen** move the camera at every zoom and while it changes: the land that the wheel holds goes with them. They cross the same part of the picture in a second everywhere, over the whole world a little less, and start and stop softly (`WIDE`, `SOFT` in `hands.ts`).
- **The land is a ball** (`app/picture/ball.ts`), in the zoom and in all views of 2D-HD. A place keeps its direction and its way over the ground from the point that the camera looks at. Near the ground the ball has a radius of 44.5 cells, as the original bends its land in the normal view, and far out 34. So the map is flat for the rules, the light and the shadows, and only the last step lays it around the ball. `View.toward` turns the look of the eye back into the flat map, for all light that depends on it.
- **Distances** in the shaders are 1 where the camera looks (`View.back`), whatever the zoom.
- **The rules** never get free numbers. Once the zoom has rested for 0.3 seconds they get the nearest of their three views, and nobody sees it. Far out they stay in the high one and do not go into their own world view, because that stops the music, turns the view to the north and lets go of what is in hand. Only the tutorial waits for it, so there they do. If the rules change the view, by a script, the opening or the button of the panel, the zoom follows them.
- **Enter** goes out to the whole world and back to where one was.
- **On the planet** (z over 1.7) nobody gets an order. Dragging holds the land, the middle button turns it, a click flies down to that place.
- **Marks** (`app/picture/planet.ts`): the original's marks of its world view lie on the ball. Each building that one may see has its picture over the roof from z = 1.3 on, always of the same size, with an edge in the colour of its tribe. Where several would lie on each other they move aside, or the most important one stays. People are marks from z = 1.4 on. What is seen of enemies and in the fog follows the same rules. Where all people are marks their pictures are not drawn.
- **Around it** is space with the same stars, and a thin light of the air over its edge. The ball has a side toward the sun and one in the shade.
- **The levels of the clouds** come down to a sixth of their height while the eye goes far out, so that they lie flat on the ball. From above one does not see that: each cloud keeps its size, its outline and its billows all the way. It got smaller once, and the owner saw other clouds at each zoom. In place of that a third of the land shines through far out (`SHEER`), and much more in the middle of the world, where one looks (`CENTRE`). Only their finest billows go, because they would be crumbs there, and their picture gets finer.
- **Sounds** of the land fade between z = 1 and 1.7.

| Number | Where | What it does |
| --- | --- | --- |
| `WHEEL`, `HELD`, `PRESSED`, `SOFT` | `zoom.ts` | how fast wheel and keys are, and how soft |
| `FILLS` | `zoom.ts` | how large the whole world is in the picture |
| `SIZES` | `zoom.ts` | how round the land is, from close up to far out |
| `TILTS`, `LOWER` | `zoom.ts` | how the view tilts, and how far below the middle the point is that it looks at |
| `PEOPLE`, `BUILDINGS` | `planet.ts` | when marks come, in octaves farther than in the normal view |
| `WHOLE`, `SHADY` | `hd.ts` | when the shade of the ball comes, and how dark it is |
| `MIRRORS` | `hd.ts` | when the water stops to mirror |
| `OUT`, `GLOW` | `heaven.ts` | when the sky turns into space, and how thick the air is |

## Weather

The setting Weather has: Changing, Clear, Blazing sun, Rain, Storm, Snow, Off. In the address it is for example `?set=2d-hd:high,2d-hd weather:storm`. It is only for the eye: the rules and the recordings know nothing of it. It counts with the turns of the mission, so it stands still in a pause and a saved game goes on in the same weather.

- **One state** (`weather.ts`): a row of numbers for each kind, such as the light of the sun and of the sky, width of the clouds, haze, rain, snow, wind and flashes. Between two kinds all of them glide, 25 to 55 seconds long, or 5 if the player chooses. The ground gets wet in 35 seconds and dries in 110.
- **Changing** is the standard. Each mission of the campaign begins with the weather that fits its sky in the original, its land and its name (`OPENS`): rain in missions 4 and 17, clouds in 6, 19 and 20, mist in 7 and 8, a storm in 11 and 25, snow in 12, 15 and 18, a blazing sun in 13 and 16, ash in 21 and 23, dust in 22, and a clear sky in all others. Then 6 to 9 minutes are fair and 2 to 4 are not, in turns. Each mission has its own row, always the same. The landscape decides what comes: `CLIMATES` and `COMES`. A desert has dust, a cold land snow, and lava ash with embers in place of rain.
- **Light:** in rain the sun is a quarter as strong and the sky half brighter, so shadows are weak and flat ground keeps more than half its light. A test holds that limit, so nobody gets lost. At night bad weather is no darker than the darker of the two (`FLOOR`).
- **What falls** (`falls.ts`) is placed by the card alone, from the number of each shape, in three boxes that repeat over the world. So it keeps its place while the camera moves. It is drawn over the finished picture, and each pixel of it reads the distance of the world once. Over the middle of the picture and near the eye there is less of it. Gusts of the wind in the grass drive it in sheets.
- **Rain** is thin lines along its way, with splashes on the ground and rings on the water. These lie in three boxes in each other that grow with the free zoom, so they reach the edges of the picture in every view. **Flakes** and ash are single squares, near ones are larger and soft.
- **Wet ground** (`wet.ts`) is darker and richer in colour, with a wide weak sheen toward the sun. It mirrors nothing, no sky and no clouds: that was too strong for the owner. Few small puddles stand on level ground. They are only darker, with a dark rim. Fresh snow lies first where the ground is high and level, never near a fire. It is thin after 90 seconds and white after 5 minutes.
- **The cover of clouds** in rain, snow and storm is one layer of soft streaks behind the lower heaps. Larger heaps side by side drew a net of bright edges over the sky. On the way out to the planet it opens, and rain and flakes fade.
- **Veils** (mist, dust, driven snow, sheets of a storm) are a few large soft cards near the ground that drift with the wind. They end softly before what stands in them and are thin over the middle of the picture.
- **Lightning** is only far away: twice a soft light in a part of the sky, in the clouds and on the land. There is no bolt, so nobody takes it for the spell.

**Price** on High at 3600 x 1956, counted and calculated: rain covers 4 million pixels with one read each, snow 1 million, veils up to 7 million with two reads. The wet ground has no read, about 60 steps of arithmetic for a pixel. All together about 0.45 ms on an Apple M1 Pro in a storm, 0.1 ms in snow, and nothing on a clear day but two comparisons for each pixel of the ground and the models. Medium has about half of the shapes, Low a quarter and no splashes and veils.

| Number | Where |
| --- | --- |
| Each kind of weather | `KINDS` in `weather.ts` |
| How long it lasts, how fast it changes, time between two flashes | `GOOD`, `BAD`, `CHANGES`, `EVERY` there |
| How many lines, flakes and splashes for each level | `LEVELS` in `falls.ts` |
| Size and length of them, how much is left in the middle | `LONG`, `WIDE`, `SMALL`, `LARGE`, `MIDDLE` there |
| How dark wet ground is, how it shines, how seldom puddles are | `DARK`, `SHEEN`, `SELDOM` in `wet.ts` |

## Fog of war

In missions 9 and 18 land that nobody has seen lies under a bank of mist, in place of the dark land of the original. The rules know nothing of it: people, buildings, trees and marks there are left out as before.

- **The map** (`unseen.ts`): for each cell how deep it lies in the mist, from its distance to the nearest seen cell. The rules show a cell at once. The map follows at 2.6 cells a second, so the mist opens from the known land into the new, in one to two seconds. A second number lets people and trees of a new cell come out of the mist, in 0.4 seconds.
- **The mist** (`mist.ts`) is a sheet with the shape of the land, drawn over it before all models. It goes 5 steps down through billows that drift against each other, and has the light, the shadows and the lamps of that place. About a fifth of the land shines through, so its form can still be seen. No more than 15 % lies on anything that has been seen.
- **The sea** mirrors and foams only where it has been seen. No grass stands in the mist.
- **Medium** has one step. **Low** has no mist, only dark land with a soft border.
- **Other missions** build none of it: no picture, no shader and no read.
- **Price:** at the most 24 reads and the light for a pixel in the mist in High, 6 and the light in Medium, 1 in Low, and 1 more for each pixel of a model or a person in these missions. The map takes about 3 ms in a turn that shows new cells.
- **Numbers to turn** are at the top of `mist.ts`: `HIGH`, `BRIGHT`, `THROUGH`, `WISP`, and `WHOLE` for the width of the border. How fast it opens is `OPENS` in `unseen.ts`.

## Water

**The original's picture of the sea leads everywhere**, with its place, its pattern and its wave table, which moves the corners. Far out the sea has exactly its colour. Everything is worked out for whole texels of the land, 32 to a cell.

- **The shore is where it is painted.** The ground becomes land at a certain row of its table, 125 to 145 in the 36 landscapes (`Painter.landRow`). The picture of the sea carries the detail of the land in its opacity, so the shader knows the way to the painted edge in texels, and foam lies exactly on it. The opacity of the baked ground says what is water and what is land. More than half a cell out it is always water, also where a tile is not painted yet.
- **Distance to the shore** (`shore.ts`): 128 x 128 corners with four numbers: row, distance in cells up to 8, beach or cliff, and how much of the 15 x 15 cells around is sea. When land changes, only the corners around it are worked out again. Far out the distance is smoothed, so that waves are long even curves. What the picture shows follows the numbers slowly, about 1.5 seconds, so no wave and no depth jumps.
- **Waves at a beach:** one comes every 66 turns, 5.5 seconds. Up to 7 cells out it is only a swell, a wide soft fold with a light and a dark side. Near the beach it rises, breaks into a net of foam, runs up to 10 texels up the sand and draws back. Three slow sines over the map give each stretch its own time. Pools and harbours have little sea around them, so they are calm. Cliffs have a thin restless line of foam.
- **Foam stands up a little.** Each texel has one normal, high in the middle of a fleck and low at its edge, from the same picture that says where foam is. Sun, fires and lightning light it.
- **The floor** (`through`) is only in the picture, the rules know none. Depth comes from the distance: a shelf of about two cells before a beach, then a fall, at a cliff at once, with broad banks and hollows. On it are ripples of the beach's own sand, weed, and a slow net of light where the sun reaches it. The look is bent once. Light loses first the colours that the sea of the landscape has least of. In dark seas it is lost two to five times as fast.
- **Mirror** (`mirror.ts`): the last step follows the light from the water into the finished picture, 12 steps and 5 finer ones, and takes the sky where it meets nothing. Small waves in two sizes move over the water and bend the look, so the image sways, more the farther away a thing stands, and six reads draw it out downward. The picture only has the front of things. Where a look goes behind one it takes the edge of that, so nothing is cut out of an image. Only water mirrors. Wet ground does not, the owner did not like it. It had blocks of large pixels before. The owner chose this one beside them.
- **Glitter:** short level dashes on the way to the sun, in fixed places of the map, and between them a few grains like those of the sand. **Foam and glitter are in the pixel style on purpose**, the owner chose it.
- **Land that comes out of the sea** (`floods.ts`): the rules make many corners land in one turn. The picture keeps water on them for 46 turns, which goes down into the cracks, with foam that begins at nothing. Then the ground is dark and wet and dries from the top down in 120 turns, and water runs down it in threads: low places of the painting, joined along the slope. Land that sinks foams for 40 turns. All of it is in a second part of the shore's picture, and is only read while something happens.
- **Seas of lava** (landscapes t and u, known by their colour) shine by themselves. They mirror nothing, and their foam is the hottest lava.
- **Boats** leave two arms of foam. People who go under and splashes make rings. Each has a light and a dark side. It is painted on the triangles of the water that it touches, on up to 768 cells for all of them, so whatever hides the water hides it too.
- All movement counts turns of the game, so it stands still in a pause.

**Medium** has one layer of small waves, the colours of depth without what lies on the floor, foam without relief, and only the sky in the mirror. **Low** has no waves that roll in, only the thin line of foam, no floor, no mirror, no glitter and no wakes.

**Price** of High, counted in the source and not measured. A pixel of land asks one number and is done, and beside the shore it is done after 2 reads (sea, shore) if no wave, foam or flood reaches it. A pixel of water has 4 reads (sea, two layers of small waves, shore), and one more toward the sun for the grains. Over the floor, up to about 6 cells out, 4 more: none where the water leaves no light of it, and one less where the net of light is not seen. Foam has 4 more and its own light. New land has 17 more, 16 of them only while it is wet. The mirror has 16 in the last step for a pixel that shows only the sky (small waves, 12 steps, the sky with its clouds). Where it meets a thing the steps end early, 5 finer ones and those that draw it out follow, and the sky is only read where it shows beside the thing. With half of 3600 x 1956 as water that is about 20 million reads for the water and 60 million for the mirror. This is more than the 0.4 ms that were planned for the water alone: with the mirror it may be near 1 ms on an Apple M1 Pro. The time has to be taken on a real one. There is no pass of its own. Memory: 270 KB for the shore and 87 KB for the small waves. The processor compares the corners once per turn, and goes through all of them once more while land changes.

**Price of High at 3600 x 1956** (7 million pixels), measured with `judge/price.ts` on an Apple M5 with 10 cores in milliseconds per picture, while the camera stands:

| Pass | Day | Storm | Water | Close up | World view | Snow | Desert | Night |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| World | 2.12 | 1.90 | 2.42 | 2.32 | 2.02 | 2.20 | 1.54 | 2.00 |
| Last step | 1.05 | 1.03 | 0.95 | 1.01 | 0.83 | 0.87 | 0.96 | 1.00 |
| Soft distance | 0.34 | 0.38 | 0.26 | 0.59 | | 0.33 | 0.33 | 0.29 |
| Clouds and their blocks | 0.33 | 0.38 | 0.18 | 0.26 | 0.72 | 0.05 | 0.46 | 0.40 |
| Glow | 0.21 | 0.22 | 0.21 | 0.23 | 0.19 | 0.24 | 0.22 | 0.21 |
| Discs of light | 0.15 | 0.16 | 0.15 | 0.16 | | 0.18 | 0.17 | 0.15 |
| Shadows of the sun | 0.14 | 0.09 | 0.16 | 0.14 | 0.21 | 0.09 | 0.09 | 0.09 |
| Rays of the sun | 0.08 | | 0.07 | 0.15 | | | | |
| **All** | **4.4** | **4.2** | **4.4** | **4.9** | **4.0** | **4.0** | **3.8** | **4.2** |

The exact look costs 0.35 there, and 0.5 with the globe. While the camera moves the clouds and the rays are drawn in each picture and cost twice as much. Two runs differ by about 2 %. In the world pass no part stands out: all of the ground is a third of it, and the four samples only 0.1 to 0.2. Reads at a flat angle (anisotropy) cost nothing that can be measured. Smoothing the edges in a pass of its own would be dearer than the samples.

**On an M1 Pro** High is too dear for its 120 Hz: a picture may take 8.3 ms. In mission 10 at 3600 x 1956, with the game running, it takes about 9 ms while the camera stands and 10.2 while it turns, so some pictures are shown twice as long. That is 110 and 98 pictures per second. Medium has an even 120, and so has High with 80 % of the pixels each way. The world resolution "Auto" gives 72 % there, as many pixels as 2560 x 1440. With 80 %, in 41 seconds of play with a moving camera none of 4,968 pictures came late, against 470 of 4,196 with all pixels. In the speed test with Auto the day, the flight, the fire and the battle of 320 more people at sunset have 120 per second: in the battle the card needs 6.5 ms in the still picture, and 9.4 with all pixels. Cards of PCs are not measured yet.

**Long shaders** are slow on such cards for every pixel, also for those that skip most of it. So land where no water can come to has a shader without water (`land.ts`), and the last step has three (`film.ts`): for the rows with far things, for those below, and over both for the pixels that mirror. Together that saves 0.5 ms of 8 on the M1 Pro. Each of the three comes in three lengths: without stars, hot air over the ground and rays, with rays, and with all. The processor knows what a picture can have, and takes the shortest that fits. With another world resolution than 100 % they paint a picture of their own, which is enlarged or shrunk after that.

**No picture much slower than the one before:** one that takes longer than 8.3 ms comes late, also if the next one is quick. So while the camera stands the clouds are not drawn whole in every second picture, but a quarter of them in each, from above to below, and the map of shadows and the rays of the sun take turns. While lightning flashes all of them are drawn.

The speed test has 17 scenes of 2D-HD, also those where the camera moves, people fight and spells burn: `?speedtest=2D-HD`. Its report names the same passes by the files that draw them, see "The speed test" in [picture.md](picture.md).

What each effect does for that, counted in the source:

| Effect | Passes | Size | Reads | Memory |
| --- | ---: | --- | --- | ---: |
| World in light, with distance and shine | 0 more | full | For the shadow 1 on models, 1 on land and 4 where a shadow begins at its thing. 1 for the relief of models. 1 for the lights, and 1 more where a lamp shines. People and effects read them per corner | 84 MB, and 338 MB for 4 samples. Cards that draw in tiles (Apple, phones) can keep the samples out of memory |
| Shadows of the sun | 1 | 1536 x 1536 | 1 per texel that is covered | 9 MB |
| Their blur | 2 | 768 x 768 | 4 | 4.7 MB |
| Finished pictures of people and effects | 0 | 2048 x 2048 | 1 for each pixel, and 2 more for people in the sun | 16 MB |
| Relief and corners of the models | 0 | 256 tiles of 64 x 64 | | 5.8 MB |
| Lights and shadows of clouds | 1 | 256 x 256 | 3 to 6 | 1 MB |
| Sky | 1 | 1024 x 288 | 1, and 1 on the screen | 2.4 MB |
| Clouds | 2, each picture a quarter of them while the camera stands | a third each way, in small windows finer far out, up to 800,000 pixels, and a 24th to know where they are | 22, far out 17 | 7.7 MB |
| Rays of the sun | 4, in the pictures between those of the map of shadows while the camera stands | a quarter each way, and 512 x 320 as the disc sees the clouds | 12, only where far air is seen | 5.6 MB |
| Soft distance | 2, close up 3 | half each way | 10 and 22, so about 8 for each soft pixel of the screen, and less than half of it in the normal view. Close up 10, up to 22, and 9 | 54 MB |
| Discs of light | 5 | tiles of 5 to 30 pixels, discs on half the size each way | 1 for four pixels of the small picture, 98 for each tile with light in 3 passes, 1 for each pixel of a disc. A tile without light costs 1 read for each of its 4 corners. No pass where nothing is soft enough for a disc | 11 MB |
| Ground | 0 more | full | nothing where all is water. For each pixel of land 2 and one for each thing it is made of, so mostly 3. Sand toward the sun 4, steep rock 4 or 5, and close up on High 3 more for each picture of rock. 200 to 300 steps of arithmetic | 18 MB |
| Grass | 0 more | full | held near 270,000 triangles in a meadow without end. 1 read for a corner of a blade that has no plants below it, 8 where none stands, else 12 to 20. None for a pixel. The map of trails fades each picture: 1 million texels | 4.5 MB |
| Glow | 7 | quarter down to a 32nd | 8, then 5 each: 1 for each pixel of the screen | 2.3 MB |
| Last step | 0 more, it is drawn with the interface | full | 6 where it is sharp, 7 where it is soft, 3 to 9 more in the sky, and 1 more while there are rays. None under the control panel | |

The reads of the clouds are the mean of all pixels, counted on the card in a small window at midday. Up to 260 are needed at the edge of a cloud. A large window needs a third less, because its blocks are narrower.

**The processor** has more to do: 16 calls of `render` in place of 2, each with some work and garbage of Three.js, 16 bytes more for each entry of the sorted list, and up to 48 lights. The list of cells with grass takes about 0.05 ms, and a changed cell about twice as long to paint as in the other looks. The cells are searched for lava once per turn of the game. Our own code makes nearly no garbage. Buffers go to the card once per picture.

**Medium:** half the grass, maps of shadows with 1024 and 512 texels a side, one read of the sharp one in place of three, no relief on models, because its read would cost more than all that Medium saves here, 32 lights, glow in three sizes. The sky has 768 x 216 texels. The clouds have a quarter of the size each way. **Low:** no grass, maps of 512 and 256 texels, only the soft one is read, 16 lights, no soft distance, glow in two sizes (3 passes), no samples, a sky of 512 x 144 texels and clouds on a sixth of the size each way, a quarter of them in each picture while the camera stands, and a world of at most 2.4 million pixels.

**Not yet:** the level does not choose itself; it is High until the player changes it.
