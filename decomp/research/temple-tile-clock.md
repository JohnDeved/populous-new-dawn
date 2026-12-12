# Shared Temple tile timing

## The delayed draw in Mission 5

On 7046a568c2884931a662608df22a4a3a87fff68d, All missions → Mission 5
gave Blue a completed Temple (building 61). After dismissing the opening
notices, the browser probe focuses the camera there and supplies timestamps to
the live Scene. Two draws 100 ms apart moved its shared counter from 8 to 3
(tile 108 to 95). The mesh uniform followed both values. Four controller
visits ran before the second draw. This reproduced with the simulation
paused too. No buildings or animation states were supplied.

## Original frame owner

The timing probe executes these D3D fragments on the pinned executable
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
It supplies the original 500-byte ANIBL table
`e243a4fc4f336d5f3879f0906c750acad8370fc2796c948054107b74162933b9`
and opaque handles as in [Temple top research](temple-top-vfx.md).

1. 0044fc40 initializes the bank. Record 1 begins at counter zero.
2. 004a45a1 up to 004a45db samples GetTickCount and computes two deadlines
   relative to this iteration's start. 0049cfe0 selects 60, 24, 20 or 14
   from the pre-draw bits. The normal rate comes from 0089ce62, whose
   [documented default](worship-grant-presentation.md) is 40.
3. 004a4732 calls 0044fbd0 and dispatches to the gameplay draw call at
   004a4755. Each visit increments the counter once, wraps at nine and
   selects the next bank entry in 92, 93, 94, 95, 100, 101, 102, 103, 108.
4. 004a4792 up to 004a47cc tests the post-draw limiter at 0096ead4. With
   any bit active it waits on 0098e7cc. Otherwise it waits on 0098e7e0.
   A sample one millisecond early needs another read. A sample 100 ms
   after the start exits immediately. The next iteration calculates a
   fresh deadline. There is no replay of skipped material updates.

Run `python -B scripts/check-native-temple-clock.py EXE GAME/data/anibl0-0.dat`
in the documented oracle environment. The 42 draws cover three normal
rates, seven limiter cases including setting and clearing bit 4, and both
on-time and delayed returns. Input, frame eligibility, time reads, changing
limiter bits and the draw body are supplied or bypassed. The probe checks
the actual selection and waits. It does not execute the platform loop,
simulation, GPU, asset loader or the acquisition controller.

## Browser ownership

`GameScene.animate` calls `advanceGame` once before reading the shared
snapshot for both material consumers. The visible presentation clock
accumulates elapsed time as before. Controller visits retain every nominal
deadline. The separate material deadline belongs to the current Scene.
It uses integer milliseconds and the limiter before and after the call.
Even a delayed draw changes the tile at most once. Space pause allows
updates, hidden draws suppress them and the modal return path bypasses
the clock. The selection still lives outside checkpoints. The existing
[resource rules](temple-acquisition-integration.md) for restart, load and
stale Scenes remain in effect. This supersedes the earlier catch-up policy
only for the shared tile.

Run `node --test tests/shared-anibl-store.test.mjs tests/temple-scene-lifecycle.test.mjs`
for controller counts, limiters, pause, hidden and 12/30/60/144 Hz schedules.
Run `POPULOUS_URL=http://127.0.0.1:4359 node scripts/check-browser-temple-clock.mjs OUTPUT`
on a local rendered server. Check all nine material offsets, a repeated
draw, the 24/25 ms boundary, late frames and Space pause. Initial phase
varies with startup. The audit covers the eligible draw and selected period.
Achieved refresh rate, original launch phase, missed simulation events,
original framebuffer pixels and whole acquisition timing remain unverified.
