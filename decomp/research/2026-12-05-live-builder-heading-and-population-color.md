# Two scoped observations of existing behavior

Source main `a4bbd8c931137fd42cd125001920648c6762cb24`; app tree `10b23e61544182e89aac4a92eb4014325f4c8259`. These are evidence-only assessments.

## `004324c0`: wrapped direction for an assigned builder approach

The original reduces each coordinate difference to a signed 16-bit shortest delta, breaking the half-map tie toward -32768. It negates the native Y delta before invoking the separate octant primitive `00586074` and returns the low 11 direction bits. The ordinary task-1 builder call at `004957c6` occurs after the destination is set and before the heading setter at `004957d0`. The rated scope is this coordinate/angle wrapper for assigned timber-carrying builders, not the octant table itself, choosing the target, applying the visible angle, or other callers.

Nineteen controlled actual `processBuilderWork` calls through `stepBuildingApproach` exercise the saved internal heading with a selected outside-door coordinate. Controls cover coincident, cardinal, diagonal and four oblique targets, plus both axes at 32767/32768/32769. This uses exact production code against supplied worker phases, not a natural scheduling or browser witness. An independent reviewer checked original caller/half-map semantics and reran the seam controls.

## `004525d0`: opaque original population fill color

At `004a0b76` and `004a0bc7`, the native population HUD supplies a palette index to the leaf and then submits a rectangle using the returned color. The maintained oracle observes this leaf and checks the packed color at the rectangle sink without replacing the leaf. The 256 tracked CSS RGB values match the original PAL0-C fixture (SHA-256 `6c61cd586fc96ef5f777c71966a9ac1875491a4a521342ba06d108df5e92bf53`).

The live population component's server-rendered under-capacity fill is opaque #2fab63; its full fallback is #ff2500. The real HUD frame updater drives both colors across four supplied frames through the shell's CSS property. Two tests passed, including an independent rerun. This gives credit for fixed PAL0-C population fill color resolution only, not bar geometry, blink timing, native ABI, mutable palettes, HFX, or final browser pixels.
