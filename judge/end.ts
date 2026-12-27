/**
 * Wins and loses missions in the page, and goes on with the real keyboard: the line, the numbers,
 * and the screen after them. judge/sequence.py compares each tick of the same way with the original;
 * here the loop of the page, its files and its pictures are what counts.
 *
 *     node judge/end.ts ['defeat in the campaign' ...]
 *
 * judge/campaign.ts wins the whole campaign this way.
 * `pnpm run dev` has to run, or PAGE is the address of the page. Pictures go to work/end-*.png.
 */
import type { Game } from '../game/game.ts'
import {
  BOX_OPEN,
  LOST as IS_LOST,
  MENUS,
  PLAYING,
  STAR_MAP,
  STATISTICS_OPEN,
  WON as IS_WON,
} from '../game/situation.ts'
import { openBrowser } from '../tools/browser.ts'

/** What main.tsx puts into the page. */
declare const game: Game
declare const flow: { readonly ready: boolean }
declare const play: (mission: number, how: 'campaign' | 'single') => Promise<void>

/** What a script says to end a mission, in `tribe.flags`, and the bit of `session_flags` after it. */
const [WON, LOST] = [
  [0x40000, IS_WON],
  [0x20000, IS_LOST],
] as const
/** What the record of the campaign says of a mission that can be played and is not won. */
const OPEN = 4

interface End {
  mission: number
  how: 'campaign' | 'single'
  ends: readonly [number, number]
  /** The screen afterwards. */
  screen: number
  /** The film before it. */
  film?: string
}
const ENDS: Record<string, End> = {
  victory: { mission: 1, how: 'single', ends: WON, screen: MENUS },
  defeat: { mission: 2, how: 'single', ends: LOST, screen: MENUS },
  'defeat in the campaign': {
    mission: 1,
    how: 'campaign',
    ends: LOST,
    screen: STAR_MAP,
    film: 'FMV\\pop3mask.tgq',
  },
}

const browser = await openBrowser()
let bad = 0
for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(ENDS)) {
  const { mission, how, ends, screen, film } = ENDS[name]!
  const page = await browser.newPage({ viewport: { width: 640, height: 480 } })
  const problems: string[] = []
  page.on('pageerror', error => problems.push(error.message))
  const picture = (what: string) =>
    page.screenshot({ path: `work/end-${name.replaceAll(' ', '-')}-${what}.png` })
  try {
    await page.goto(`${process.env.PAGE ?? 'http://localhost:5173/'}?mission=${mission}&webgl`)
    await page.waitForFunction(() => 'drawn' in globalThis, undefined, { timeout: 60000 })
    const wait = { timeout: 90000 }
    const until = (number: number) =>
      page.waitForFunction(
        wanted => {
          const { interface_state, interface_state_3 } = game.globals
          return flow.ready && interface_state === wanted && interface_state_3 === 3
        },
        number,
        wait
      )
    if (how === 'campaign') {
      // A film comes before the star map, and any key ends it
      await page.evaluate(() => void game.rules.call('start_campaign'))
      await page.waitForTimeout(1500)
      await page.keyboard.press('Space')
      await until(STAR_MAP)
      await page.evaluate(number => play(number, 'campaign'), mission)
      await until(PLAYING)
    }
    // Through the tour and the first messages: a mission stands still while a box is open
    for (let quiet = 0; quiet < 8;) {
      const waits = await page.evaluate(open => {
        const { message_box_state, input_lock_owners, world_view_step, draw_mode } = game.globals
        if (!flow.ready || message_box_state === open) return 'Enter'
        return input_lock_owners || message_box_state || world_view_step || draw_mode ? ' ' : ''
      }, BOX_OPEN)
      quiet = waits ? 0 : quiet + 1
      if (waits) await page.keyboard.press(waits)
      await page.waitForTimeout(250)
    }
    await page.evaluate(([flag]) => {
      game.events.on('play_video', at => {
        const text = game.rules.bytes.subarray(at)
        Reflect.set(globalThis, 'film', String.fromCharCode(...text.subarray(0, text.indexOf(0))))
      })
      game.player.flags |= flag
    }, ends)
    await page.waitForFunction(bit => game.globals.session_flags & bit, ends[1], wait)
    await page.waitForFunction(() => !game.globals.input_lock_owners, undefined, wait)
    await page.waitForTimeout(500)
    await picture('line')
    await page.keyboard.press('Space')
    await page.waitForFunction(bit => game.globals.level_flags_1 & bit, STATISTICS_OPEN, wait)
    await page.waitForTimeout(500)
    await picture('statistics')
    await page.keyboard.press('Space')
    await page.waitForFunction(was => game.globals.interface_state !== was, PLAYING, wait)
    await page.waitForTimeout(1000)
    const asked = await page.evaluate(() => Reflect.get(globalThis, 'film') as string | undefined)
    if (asked !== film) problems.push(`film ${asked} in place of ${film}`)
    if (film) await page.keyboard.press('Space')
    await page.waitForTimeout(3000)
    await picture('next')
    const now = await page.evaluate(() => {
      const { interface_state, campaign_record } = game.globals
      return [interface_state, ...game.rules.bytes.subarray(campaign_record + 0x60).slice(0, 1)]
    })
    if (now[0] !== screen) problems.push(`screen ${now[0]} in place of ${screen}`)
    if (how === 'campaign' && now[1] !== OPEN) problems.push(`the campaign says ${now[1]}`)
  } catch (error) {
    problems.push(String(error))
  }
  if (problems.length) bad++
  console.log(`${name}: ${problems.join('\n  ') || 'good'}`)
  await page.close()
}
await browser.close()
process.exitCode = bad ? 1 : 0
