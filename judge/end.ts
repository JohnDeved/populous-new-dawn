/**
 * Wins and loses missions in the page, and goes on with the real keyboard: the line, the numbers,
 * and the screen after them. judge/sequence.py compares each tick of the same way with the original;
 * here the loop of the page, its files and its pictures are what counts.
 *
 *     node judge/end.ts ['victory in the campaign' ...]
 *
 * `pnpm run dev` has to run, or PAGE is the address of the page. Pictures go to work/end-*.png.
 */
import type { Game } from '../game/game.ts'
import { openBrowser } from '../tools/browser.ts'

/** What main.tsx puts into the page. */
declare const game: Game
declare const flow: { readonly ready: boolean }
declare const play: (mission: number, how: 'campaign' | 'single') => Promise<void>

/** What a script says to end a mission, in `tribe.flags`, and the bit of `session_flags` after it. */
const [WON, LOST] = [
  [0x40000, 0x2000000],
  [0x20000, 0x4000000],
] as const
const [MENUS, STAR_MAP, CREDITS] = [7, 10, 12]
/** `level_flags_1`, and what a record of the campaign says of its missions. */
const STATISTICS = 0x20
const [FINISHED, OPEN] = [1, 4]

interface End {
  mission: number
  how: 'campaign' | 'single'
  ends: readonly [number, number]
  /** The screen afterwards, and the last mission with something in its record. */
  screen: number
  record?: [mission: number, flags: number]
}
const ENDS: Record<string, End> = {
  victory: { mission: 1, how: 'single', ends: WON, screen: MENUS },
  defeat: { mission: 2, how: 'single', ends: LOST, screen: MENUS },
  'victory in the campaign': {
    mission: 1,
    how: 'campaign',
    ends: WON,
    screen: STAR_MAP,
    record: [2, OPEN],
  },
  'defeat in the campaign': {
    mission: 1,
    how: 'campaign',
    ends: LOST,
    screen: STAR_MAP,
    record: [1, OPEN],
  },
  'end of the campaign': {
    mission: 25,
    how: 'campaign',
    ends: WON,
    screen: CREDITS,
    record: [25, FINISHED],
  },
}

const browser = await openBrowser()
let bad = 0
for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(ENDS)) {
  const { mission, ends, screen, record } = ENDS[name]!
  const page = await browser.newPage({ viewport: { width: 640, height: 480 } })
  const problems: string[] = []
  page.on('pageerror', error => problems.push(error.message))
  const picture = (what: string) =>
    page.screenshot({ path: `work/end-${name.replaceAll(' ', '-')}-${what}.png` })
  try {
    await page.goto(`${process.env.PAGE ?? 'http://localhost:5173/'}?mission=${mission}&webgl`)
    await page.waitForFunction(() => 'drawn' in globalThis, undefined, { timeout: 60000 })
    await page.evaluate(async start => {
      if (start.how === 'campaign') game.rules.call('start_campaign')
      await play(start.mission, start.how)
    }, ENDS[name]!)
    // Through the tour and the first messages: a mission stands still while a box is open
    for (let quiet = 0; quiet < 8;) {
      const waits = await page.evaluate(() => {
        const { message_box_state, input_lock_owners, world_view_step, draw_mode } = game.globals
        if (!flow.ready || message_box_state === 2) return 'Enter'
        return input_lock_owners || message_box_state || world_view_step || draw_mode ? ' ' : ''
      })
      quiet = waits ? 0 : quiet + 1
      if (waits) await page.keyboard.press(waits)
      await page.waitForTimeout(250)
    }
    await page.evaluate(([flag]) => void (game.player.flags |= flag), ends)
    const wait = { timeout: 90000 }
    await page.waitForFunction(bit => game.globals.session_flags & bit, ends[1], wait)
    await page.waitForFunction(() => !game.globals.input_lock_owners, undefined, wait)
    await page.waitForTimeout(500)
    await picture('line')
    await page.keyboard.press('Space')
    await page.waitForFunction(bit => game.globals.level_flags_1 & bit, STATISTICS, wait)
    await page.waitForTimeout(500)
    await picture('statistics')
    await page.keyboard.press('Space')
    await page.waitForFunction(() => game.globals.interface_state !== 2 && flow.ready, null, wait)
    await page.waitForTimeout(3000)
    await picture('next')
    const now = await page.evaluate(() => {
      const { interface_state, campaign_record } = game.globals
      const flags = Array.from(
        { length: 25 },
        (_, i) => game.rules.bytes[campaign_record + 0x60 + 0xa4 * i]!
      )
      return { screen: interface_state, last: flags.findLastIndex(Boolean) + 1, flags }
    })
    if (now.screen !== screen) problems.push(`screen ${now.screen} in place of ${screen}`)
    const wrong = record && (now.last !== record[0] || !(now.flags[record[0] - 1]! & record[1]))
    if (wrong) problems.push(`the record of the campaign is ${now.flags.join(' ')}`)
  } catch (error) {
    problems.push(String(error))
  }
  if (problems.length) bad++
  console.log(`${name}: ${problems.join('\n  ') || 'good'}`)
  await page.close()
}
await browser.close()
process.exitCode = bad ? 1 : 0
