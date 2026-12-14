# Shaman reincarnation notice (#457)

The Mission 2 combat route previously wrote “Your shaman will reincarnate.”
to the temporary star banner. The original creates a one-shot campaign
message with a single OK button. The opening mission message stays available.

## Original death and message path

Run `python -B scripts/check-native-shaman-notice.py GAME/d3dpoptb.exe`
with Python 3.13.14 and Unicorn 2.1.4. The checked PE SHA-256 is
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
The 16 cases follow [004d5cf0](native-tribe-controls/004d5cf0.retained.c)
through 00499d90 and the original message allocator. The probe observes
the request at entry and continues executing the dispatcher.

* With a local model 7, no delay and a site, the call passes category
  `0x1000` and language index 593. The death caller tests the game flag
  `0089d17c & 2` and site byte `tribe + 0x93f & 1`. The latter corresponds
  to `0x10000` in the flags word starting at offset `0x93d`. An enemy
  with no player attacker and a delayed local death make no such request.
* Land flags `0x06000008` (tested separately), playback `0098f746 & 16`
  and hint suppression `0089c66d & 8` prevent consumption. An eligible
  request sets the history bit at `0089b739`, retaining unrelated history.
  A repeat creates no additional slot, cue or random draw.
* With the supplied seed `0xabcdef01`, serial 7 and 640×480 display, the
  first slot has type 3, flags `0x202d1`, lifetime 48, height 3412, speed
  1268 and serial 7. The presentation RNG becomes 3288338684. Cue 227
  reaches the audio boundary once.
* With the timer forced eligible on each 004314c0 visit, mode 0 requests
  593 at visit 10. Calling 00431bb0 for slot 0 sets bit `0x8` and the slot
  disappears on visit 11. Without a closing call or modal freeze, the slot
  expires on visit 48. These counts apply to the supplied motion and clock.

The probe supplies the actor, player, globals, terrain and effect allocation.
It intercepts bookkeeping, audio, text and modal consumers, including
004af440 and 004af630. It does not measure native pixels, wall time,
audibility or full campaign execution. The ordinary browser path has no
native recording playback mode. Full queue replacement without an aged
standard slot retains the browser's safe refusal after recording history.

## Prison exception

The [Mission 15 Prison](mission15-prison.md) suppresses this hint.
Two cases supply the authored Prison and Shaman records 168 and 169
in the same cell. [00419880](../generated/00419880.c) follows the actual
[adjacent-building lookup](../generated/0040a3f0.c), enters state 42 and
sets tribe flag `0x10000`. Unit initialization and map reveal are intercepted.
Supply the Lightning handoff from state 42 to 3 with attacker 2. The
original death handler makes no hint request, slot, random draw or chime.
Clearing just the flag in the control restores 593 and cue 227. This
isolates the site condition without replaying the complete native mission.

The browser stores Prison occupancy on the unit. Its forced Lightning
handoff preserves previous state 42 when the unit leaves the building.
The death caller uses that transition for this hint only. The captive
death sound, kill credit, respawn bookkeeping and rescue logic stay
unchanged. Run `node --test tests/mission15-captive-death-cue.test.mjs`
for the authored timeout through turn 5422 and the following 20 turns.

## Live replay

`python3 -B scripts/import-messages.py GAME --shaman-hint` imports only 593
from the verified English bank, SHA-256
`e826c478746d666a3ea9ea36cb7804d1d226d5f83084230987b1de293066cf7d`.
`app/world-turn.ts` requests it for an eligible blue Shaman death.
`app/world-effects.ts` shares history and slot allocation with the Mana
reminder. It leaves the mission script's own message handle unchanged.
The [campaign modal](campaign-message-keyboard.md) owns the pause.
The web close path keeps the retirement bit but clears the browser's open
request, since the original uses that bit as a transient draw signal.

Run `node --test tests/shaman-notice.test.mjs tests/campaign-message-callbacks.test.mjs`.
For a rendered replay, use `scripts/local-render/harness.mjs` with
`--scenario scripts/local-render/shaman-notice.mjs --timeout 455000`.
The scenario opens Mission 2, focuses the Shaman, zooms out, uses the
minimap and Shift-clicks the visible Matak Shaman. It observes actual combat
without changing the world or advancing the clock. Enter dismisses the
panel. To test pointer dismissal, pass `clickOk: true` to the same scenario.
The public Save and Load route must preserve the turn, respawn timer,
history and message 641, then return the Shaman without repeating 593.

The Mission 1 scenario `scripts/check-browser-shaman-death-ground.mjs`
also checks that ordinary combat opens 593 once. It closes the visible
summary and follows 64 ground samples as play resumes. This scenario uses
controlled frame times and camera assistance. The two approach goals keep
their position tolerances and require the actual Land Bridge target to be
castable. On the first shore the Shaman can be within one unit of the
requested position a turn before the destination is in range.
