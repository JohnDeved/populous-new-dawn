# Browser fullscreen adaptation

Fullscreen is a desktop browser control. It appears at the lower right in
frontend, loading and pause screens. In the world selector the same control
uses the vacant upper left corner. It keeps its accessible Fullscreen or
Exit fullscreen name and uses the selector lettering when available. With a
missing title sheet the visible text remains readable.

During play without an open dialog, `placeFullscreenHost` detaches the control.
The fullscreen session continues to listen for browser changes and Escape.
When the button held focus at detachment, focus returns to the battlefield.
Opening a menu restores the same portal in the topmost dialog.
On entry, the existing modal is closed and immediately shown
modally again to re-promote it above the newly fullscreen documentElement. Its
panel DOM and focused control are retained; the application has no dialog close
handlers, so this cannot invoke its Back/Quit actions. Exit does not reopen dialogs.

Click the button, or Tab to it and press Enter/Space. There is deliberately no new
global key binding: existing F/gameplay keys and browser shortcuts remain owned by
their current handlers. Fullscreen is requested on documentElement only during
that activation. There is no automatic entry, saved fullscreen preference, new
permission, keyboard lock, pointer lock, or F 11 assumption. Browser denial and
unsupported API environments show a status suggesting the browser's View menu.
The label follows fullscreenchange, including browser-native exit.

Escape is still the browser's native exit action (not preventDefault). During
fullscreen and its 250ms exit-event handoff, application Escape and dialog cancel
handlers are isolated so the same key cannot also cancel a spell, skip a flyby,
resume a paused game, or activate a quit flow. Held Escape remains isolated until
keyup/blur; after the handoff, ordinary application Escape is unchanged. Other
keys are untouched. Enter/Space on the control do not propagate to gameplay.

Sizing remains with the existing owners: page window-resize measurement handles
HUD size, frontend/selector use their existing viewport sizing, and the scene's
ResizeObserver updates the renderer/camera when its container changes. No extra
render loop, synthetic resize, or drawing-buffer owner is added.

## Verification boundary

`node --test tests/fullscreen-control.test.mjs` tests activation, pending/repeated
requests, fullscreenchange/error, rejection/unsupported availability, Escape
handoff/repeats, disposal/late promises, portal target/focus transfer, and shipped
entry/resize ownership. These are source and DOM-contract tests, not rendered
browser evidence. Hosted real-browser verification must cover frontend and
playing entry/exit, native Escape with a pause/options dialog, repeated activation,
resize/picking, modal switches, and keyboard activation on desktop Chrome
(including Mac Chrome when available). The selector replay described
below covers only that route.

## Contextual placement regression

The first lower-right overlay overlapped Start at 800×600 and the compact
F 8 WORLD PAUSED/Click to resume control at 640×480. The selector now positions
its portal relative to the current modal ancestor. During play the button leaves
the document so the Resume control is unobstructed.

`tests/fullscreen-placement.test.mjs` checks selector bounds at common screen
sizes and retains a geometry check for the old four-action HUD dock. That
geometry alone cannot establish that a fourth action is mounted.
`tests/fullscreen-control.test.mjs` exercises the current portal targets, focus
transfer and detachment. `scripts/local-render/world-selector-titles.mjs` tests
real selector controls at eight viewport settings, including a fullscreen
round trip at 320px width and a launch with both title sheets unavailable.
The hosted Start, compact Resume and fullscreen interaction checks still apply.
