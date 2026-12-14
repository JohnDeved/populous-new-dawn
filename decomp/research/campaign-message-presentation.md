# Campaign message presentation

Issue #59 implementation evidence, refreshed from main
`f859a2cf43b886f7d8c09f578bd521d7a8aedbe7`. This note consolidates retained
message evidence; no new native sweep was run for this slice. The verified executable
used by the existing message probes has SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.

## Existing state and producer evidence

`app/messages.ts` already matches the retained allocation and motion evidence from
`00430bd0`, `00430e40`, `00431a80` and `00431c40`. Existing
`scripts/check-native-messages.py` compares native slot allocation/eviction, one shared
message RNG draw, text binding, Mission 2 message commands, and nine complete
oldest-first motion/collision/rebound profiles. This repair does not replace those
rules.

Mission 2 retained authored evidence remains:

- [`mission2-message-103.md`](mission2-message-103.md): message 103 -> string 642,
  type 3, flags `0x2d1`, cue `0xe3`, one shared RNG draw; source
  `levels/cpscr074.dat` SHA-256
  `03931ad1bc69860177c0a0d7d850db46b268683bf95b274926e18fe1f8a5d9db`.
- [`mission2-positioned-message.md`](mission2-positioned-message.md): opcode 1177
  stores target cell `0x60cc`, payload 308, lifetime 3000 and flags `0x36f1`.
  Payload 308 remains neutrally named because its downstream camera meaning is not
  recovered.

The browser game clock calls `stepMessages` at the existing 24 Hz presentation
interval. Native `004314c0` gates age/lifetime work on changes to
`game_state.offset_counter_2`; the complete native scheduling relationship is still
open. Consequently lifetimes such as **3000 are presentation update counts, not a
wall-clock duration**. This repair does not change `app/game-clock.ts`,
`app/world-turn.ts`, campaign commands or RNG.

## Pending auto-open: exact retained flag lifecycle

`decomp/generated/004314c0.c` runs message motion before popup consumption. In its
oldest-first message list it selects at most one record per presentation visit:

1. require pending bit `0x20000`;
2. require an existing motion collision/settled bit, `(flags & 0xc0000) != 0`;
3. clear `0x20000`;
4. for ordinary message records with bit `0x10`, invoke the popup consumer;
5. set transient message flag bit `0x2`.

The `uVar4 == 0xffffffff` guard makes this max-one behavior explicit.
`0049f9c0` subsequently tests bit `0x2` as a presentation/draw condition and clears
it (`flags &= ~2`) while rendering the message record. Therefore `0x2` is **not a
durable browser-open flag**. The browser maps it to a one-shot request to open the
uncontrolled `<details>` element, then clears the transient bit after the element has
received that open request. User open/close state remains DOM-owned; a consumed
message cannot be forced open again merely by a React rerender or checkpoint reload.

This also corrects the old browser binding, which rendered `open` directly from
`0x20000` before motion had reached the native gate and never consumed the pending
bit.

## Exact screen parameterization and browser composition mapping

The retained native coordinate converters are:

- `0044a1f0 parameterize_by_screen_width(value)`:
  `product = screenWidth * value`; return
  `(product + ((product >> 31) & 0xffff)) >> 16`.
- `0044a210 parameterize_by_screen_height(value)`:
  `product = trunc(screenHeight / 2) + screenHeight * value`; return
  `(product + ((product >> 31) & 0xffff)) >> 16`.

`004314c0` initializes the message strip with normalized X `0x2800` and normalized
width `0x0ccc`. It first parameterizes `0x0ccc`; if that pixel width is odd it adds
`0x66` to the normalized width, then parameterizes the corrected value. Each message
record's normalized `position` and `height` are independently passed through the
height converter.

The native HUD evidence supplies the missing composition relationship:
`scripts/check-native-hud.py` records the HUD right edge from logical X 100 using the
same width converter. `100 * 65536 / 640 == 0x2800` exactly, so in the original
composition the campaign-message strip begins at the native HUD/world seam. The
retained fixture records that shared native coordinate as 100 px at 640x480, 225 px
at 1440x1000, and 537 px at 3440x1440.

The browser HUD is a deliberate modern adaptation: `--side` is the actual rendered
sidebar width after a uniformly capped/user-selectable HUD scale, and
`.world-viewport` starts at that same seam. It therefore does **not** generally equal
the native independently parameterized X (for example auto HUD is 200 px at
1440x1000 and 250 px at 3440x1440). Applying native `screenX(0x2800)` as an absolute
browser X while leaving the adapted HUD unchanged separated the messages from their
browser world seam.

The browser mapping now therefore:

- anchors the message parent X to the actual rendered browser HUD/world seam
  (`var(--side)` / `.world-viewport.left`);
- retains the native full-screen width parameterization for the message strip width;
- retains exact full-height parameterization for each message top/height;
- allows the X anchor to move with the modern HUD-size preference because that
  preference changes the actual browser seam; this is an explicit browser composition
  adaptation, not a claim about an original user HUD-size option;
- keeps the browser-only `top .2s linear` transition removed. The follow-up user
  report that motion now appears laggy remains a separate unresolved cadence issue;
  no easing or clock change is inferred from the position repair.

At the 640x480 reference viewport the browser seam and native X both remain 100 px.
At modern viewports the browser deliberately preserves the original **HUD-edge
relationship** rather than simultaneously claiming that its capped HUD and the
native independently scaled HUD occupy the same pixels.

## Interaction preserved

- A user opening a positioned message still focuses the proven target from
  `messageViewPoint`; auto-open itself does not invent camera movement.
- Direct dismissal remains `removeMessage`, corresponding to retained `00430fe0`
  type-3 removal ownership.
- Popup body typography/frame and exact native popup positioning remain a browser
  adapter. Existing durable research explicitly leaves native font rasterization,
  popup positioning and broader click-state flags open. This slice does not guess a
  replacement.

## Height at allocation

[00430bd0](../generated/00430bd0.c) normalizes the type 1 or 3
descriptor height (24) against 480 to get 3276. It then asks
[0044a210](../generated/0044a210.c) for the corresponding pixel height
using the current screen. An odd answer adds exactly 0x88 to the
normalized height. The adjustment happens once when the slot is filled.
A resize changes the conversion of existing heights and positions into
pixels. New messages see the new dimensions.

| Screen height | First conversion | Stored height | Settled top | Drawn height |
| ---: | ---: | ---: | ---: | ---: |
| 480 | 23 | 3412 | 455 | 24 |
| 576 | 28 | 3276 | 547 | 28 |
| 768 | 38 | 3276 | 729 | 38 |
| 900 | 44 | 3276 | 855 | 44 |
| 1000 | 49 | 3412 | 947 | 52 |
| 1080 | 53 | 3412 | 1023 | 56 |

The starting height is the CSS viewport height already used by Home
for the strip. A store passes a reader to each world before the opening
script can run, including Mission 15 and Mission 22. Its association
with a message pool lives outside the serialized state. Loading a current
checkpoint binds the reader to the restored pool and preserves all stored
slots. Explicit diagnostic heights still take precedence. Worlds without
a reader retain the 480 reference.

Run `python -B scripts/check-native-messages.py GAME/d3dpoptb.exe GAME/levels/cpscr010.dat`
with Python 3.13.14 and Unicorn 2.1.4. The executable SHA-256 is
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
The height comparison supplies the screen word, ages for queue ordering,
an empty initial pool and deterministic seeds. It follows 0048ea80 and
0048eae0 into allocation at 18 heights. Each case changes size between
additions. It then visits 00431a80 and 00431c40 with a further change
at visit seven. The comparison covers 108 allocations and 4,320 visits
to three-message stacks. It checks the snapshots, RNG, normalized
motion and rebound cues. Sound playback is intercepted. Browser tests
exercise the producers and pause behavior separately.

In the local render harness, `scripts/local-render/message-viewport.mjs`
opens Mission 2 at 1024×768 with DPR 2 and waits for message 641.
After it settles, the tab starts at 729 and spans 38 pixels. Resize to
1440×1000 and the same slot starts at 950 with height 49. Return to
1024×768 with DPR 1 and save. Load at 1440×1000 and observe the same
950 and 49. Restart at that size to get 947 and 52. This separates slot
creation from current rendering. It does not settle the cadence of the
original presentation loop.

## Validation boundary

The Mission 2 campaign replay can raise the reincarnation message during
the Tornado sequence. At this point the camera flight still owns input
mask 64. The browser has paused for a message, so Escape alone cannot
release the camera. The check observes the open box, acknowledges it with
Enter, and verifies that the mask clears before attempting another order.
The [fixed-turn replay](../../scripts/local-render/campaign-fixed-turn.mjs)
uses gameplay ticks with camera assistance. Its timing does not measure
the original game. It still requires victory and Continue into Mission 3.

The [two-launch checkpoint scenario](../../scripts/local-render/checkpoint-restart.mjs)
uses the local harness's opening-message handler. Mission 1 can show its
first message behind the camera lock. The test must acknowledge that message
before waiting for the Shaman and opening Save Game. Both launches still
use a shared disposable browser profile and check the committed save and
the replacement world independently.

Focused portable tests own pending/settle/max-one consumption, pause, and existing
refresh-schedule invariance. The dedicated browser acceptance uses ordinary Mission 2
startup/route for authored strings 641, 644 and 642, while any artificially rapid
message stack is labeled as a supporting presentation fixture. Task-relevant
screenshots are limited to those authored message states. Final aggregate repository
check/build remains integration-owner work.
