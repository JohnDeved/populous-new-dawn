# Idle followers near the Shaman

## Admission and campaign safety

[Issue #1551](https://github.com/JohnDeved/populous-new-dawn/issues/1551)
follows the [function audit](../../engineering/function-audit-p57.md).
The live game still lacks this admission. The existing substate 9 controller
in `app/person-idle.ts` already handles the pose once admitted.

[004d32b0](../generated/004d32b0.c) calls [004e0270](../generated/004e0270.c)
after physics with a limit of one. A model 7 Shaman whose local counter is
divisible by eight checks the eight neighboring cells in clockwise order
from the negative X, positive Y corner, then the center. Each cell uses
its retained head and next links. The first other class 1 person of the
same tribe in state 19, substate 5, 7 or 8, enters substate 9. The original
sets the entry flag, releases the route, sets flags2 bits 0x1080 and
faces the Shaman using wrapped deltas.

## Reproduce the observation

On `78ba1d22441ef881aa96f606f33ae4080560161c`, serve the game with local
assets. Use All missions → Mission 1, close the opening notices and leave
the Blue followers idle. With that server in POPULOUS_URL, run this from
the repository root. The camera and presentation clock are controlled.
The units, selection, orders, timing counters and random state are untouched.

```sh
node --input-type=module <<'JS'
import { chromium } from '@playwright/test'
import { openGame, settleOpeningMessages } from './scripts/browser-game.mjs'
const browser = await chromium.launch()
try {
  const { page, errors } = await openGame(browser, 1)
  await settleOpeningMessages(page)
  console.log(await page.evaluate(() => {
    const s = window.testScene, w = s.world, rows = []
    const shaman = w.units.find(u => u.id === 30)
    cancelAnimationFrame(s.frame)
    s.focus(shaman)
    s.onChange()
    s.animate(s.previous)
    cancelAnimationFrame(s.frame)
    for (let i = 0; i < 64; i++) {
      const turn = w.turn
      s.animate(s.previous + 1000 / 24)
      cancelAnimationFrame(s.frame)
      if (turn === w.turn || (shaman.native.counter & 7)) continue
      rows.push([w.turn, shaman.native.counter, ...[18, 16, 14, 17, 15, 13]
        .map(id => w.objectCells.objects.get(id).substate)])
    }
    return rows
  }), errors)
} finally {
  await browser.close()
}
JS
```

The first turn can vary. In the [recorded run](https://github.com/JohnDeved/populous-new-dawn/issues/1551#issuecomment-7651030941),
turns 106, 114, 122 and 130 had counters 112, 120, 128 and 136. All six
Braves remained in substate 5. A separate Game menu Save checkpoint and
Load checkpoint matched through 16 turns from 113 to 129, including the
positions, timers, flags, facing targets and gameplay RNG.

Run `python -B scripts/check-native-shaman-idle.py EXE` with D3D SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
The probe supplies the observed positions and cell membership, normalizes
irrelevant fields and starts each visit independently. It intercepts no
calls. The four eligible scans each selected Brave 18 at angle 768 with
flags2 0x40021080. Making 18 hostile selected 16 instead. The probe checks
33 independent visits, 70 controls and 12 first-follower substates. It does
not execute an original campaign, nonempty routes or multiple people in one cell.

## Integration blocker

[004d73e0](../generated/004d73e0.c) consumes two gameplay random draws at
multiples of 32 in substate 5. Substate 9 consumes neither. The probe
checks 110 steady-state visits with a supplied timer and the entry flag
cleared. It measures the gameplay RNG separately from pose randomness.

An isolated trial called the scan after live movement and physics and on
the command 18 opening visit in `app/level-start-runtime.ts`. Omitting the
opening owner delayed the first Mission 1 response from turn 18 to 58.
Including it produced Brave 18, object 64, timer 31 and angle 768 on turn
18, then Brave 16 on turn 26. The first gameplay RNG divergence was turn
32 on Missions 1, 3, 6 and 13. Eleven of 40 targeted tests failed. Mission
3 missed its defense dispatch by turn 6032 and the Vault closing shifted
from 1060 to 1134. Mission 6 earned Convert on 559 instead of 566.

Before integrating, establish the original ordering of opening Shaman and
follower visits through the counter boundary and recheck the full campaign
journeys. Keeping extra random draws to preserve the old timings would
contradict the original resting controller.
