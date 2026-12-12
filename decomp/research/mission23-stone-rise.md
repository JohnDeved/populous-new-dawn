# Mission 23 successor Stone Head

## Player route

Commit `3bd1ef4051e0374df781e1b9bb423cb4c11875ef`, shipped All missions selector, headless Chromium 1440×1000, QA camera focus and fixed 1/12-second turns. Player orders used mouse clicks. No actors, positions, mana, terrain or worship progress were supplied. Exit 0, no input turn drift, trace SHA-256 `007188eee9377cd6d028206f78d6568584de26ccda9c1e42ba50fb0f15e0504b`.

1. Turn 160, Ctrl + right-click Land Bridge, select the Shaman and move near (50, 102).
2. Turn 4220, select the Shaman and cast the first charge near (61, 102), picked (61.039, 101.878).
3. Turn 4420, select Brave 214 and click the Totem Pole near (59, 103).
4. Work 191 on 5487. Use completes on 5488 and successor 303 appears near (53, 79). Model 45 holds scene y = 0.6484375 (83/128) from the first frame through 5730.

Direct prayer without the bridge stalled with a no-land-route message in a separate model run.

A Firestorm stone (trigger 226, scenery 228) shares this spot at ground height, so measure transforms by ID. In the [trigger analysis](mission23-gifts.md), Mission 23 slot 305 links 306 class 5/model 9 and 303 class 6/model 6 (zero-based DAT names).

## Measured transitions

|Phase|Turn|State|Sub|h|Offset|
|---|---|---|---|---|---|
|alloc|5488|11|0|-467|-550|
|copy|5488|11|0|-467|0|
|first|5488|11|1|-464|-547|
|mid|5580|11|1|-188|-271|
|last|5671|10|0|83|0|

Variant 0, wait 0, ground 83, first intercepted sound call on visit 32. Every visit met h = ground + offset, with no mismatch or missing dispatch. 004a8860 ran once.

## Reproduction with D3D

In the [native environment](../../engineering/native-setup.md), run `python -B scripts/check-native-mission23-stone-rise.py "$GAME_ROOT/d3dpoptb.exe"`. On macOS, the probe checks that the cache line size is available before importing Unicorn. Original D3D SHA256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`, authored DAT SHA256 `12f4a91df64f18cdc154d9d0e39780d52d2e4e1e4efd708fd7a35dd9c3b344dc`. It supplies stock terrain and maps, an isolated turn 0 startup template, the turn 5488 second allocation and +2e counter 1..184. It runs native alloc 004ed8a0, copy 004ede10, dispatcher 004ed700 via 004a6480 to 004a8950, initial motion 004a8860 and true terrain sampler 0044e940.

Model test `node --test tests/mission23-stone-head-rise.test.mjs` saves midrise on 5578, reloads and expects offset -277 and surface on 5671. It first failed on 5488 with offset 0 (archive calculation present, no caller). The trial passed with the caller present. A separate restore checks the stored checkpoint and rejects six malformed variants without writing back. The temporary start turn is removed on surfacing.

## Positional sound requests

In a variant 0 state 11 trace, `scripts/check-native-mission23-stone-rise.py` supplies the stock map and advances counter `+0x2e` each step. The hook at `0048a050` intercepted exactly five calls. All had return address `004a89a2` with the newly allocated scenery 306 pointer, cue `0x9f` and flags zero. They hit visits 32, 64, 96, 128 and 160 on turns 5519, 5551, 5583, 5615 and 5647. Surface visit 184 produced no call. This trace stops at the audio request and cannot establish audible output.

The browser game requests positional sound at linked shrine 303. It has no numeric live voice owner because those track units, buildings and effects only. The store test `tests/mission23-stone-head-rise.test.mjs` compares exact turn and position, and checks that three requests remain on resume after a save at turn 5578. The original mix and sample selection remain unverified.

## Scope and limitations

- Hooked sound, secondary contacts 004a9030, camera, cleanup, texture, redraw, walk mask and route bookkeeping.
- No proof of original mission timing, pixels, morph, audio playback or state 12.
- The order of allocation, copy and first visit in 004fb270 comes from a separate probe. This check calls those stages in sequence.
- The [stock browser observations](https://github.com/JohnDeved/populous-new-dawn/issues/21#issuecomment-7661388666) establish reachability and baseline only.
