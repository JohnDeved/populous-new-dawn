/**
 * Reads the encyclopaedia in the page with the real mouse alone: asks for help about a button, a
 * person, a building and the ground, opens every topic by its links, scrolls to its end with the
 * wheel and back with the handle, tries Back, Forward and Home, and closes the book.
 *
 *     node tests/page/reader.ts [width height]
 *
 * `pnpm run dev` has to run, or PAGE is the address of the page.
 */
import type { Picture } from '../../app/parts.ts'
import type { Game } from '../../bridge/game.ts'
import { ENCYCLOPAEDIA, PAUSED } from '../../bridge/situation.ts'
import { openBrowser } from '../../tools/browser.ts'

/** What main.tsx puts into the page, and what `prepare` adds. */
declare const game: Game
declare const picture: Omit<Picture, 'draw'> & { draw?: () => void }
declare const book: {
  /** Links that can be seen, the middle of their words in CSS pixels, and if they look like links. */
  links(): { topic: number; contents: boolean; x: number; y: number; green: boolean }[]
  /** Something of this class that the pointer can hit, and its topic. */
  thing(kind: number): { x: number; y: number; topic: number } | undefined
}

const [width = 1280, height = 720] = process.argv.slice(2).map(Number)
const scale = Math.min(width / 640, height / 480)
/** From the original's picture to the one in the middle of the window. */
const [aside, down] = [width / scale - 640, height / scale - 480].map(room =>
  Math.trunc(Math.floor(room) / 2)
) as [number, number]
/** Text number that links count from. This one is the list on the left. */
const CONTENTS = 983
const [HOME, UNKNOWN] = [984, 1057]
/** No link and no button leads there, also in the original. */
const UNREACHABLE = [1048]
const BUTTONS = { back: 75, forward: 110, home: 145, close: 180 }

const browser = await openBrowser()
const page = await browser.newPage({ viewport: { width, height } })
let bad = 0
const complain = (problem: string) => {
  bad++
  console.log(problem)
}
page.on('pageerror', error => complain(`error ${error.message}`))
await page.goto(`${process.env.PAGE ?? 'http://localhost:5173/'}?scene=m1&run&webgl`)
await page.waitForFunction(() => 'drawn' in globalThis, undefined, { timeout: 60_000 })
await page.evaluate(async app => {
  const { allLayouts } = await import(/* @vite-ignore */ `${app}interface/layouts.ts`)
  const { pointedInBook } = await import(
    /* @vite-ignore */ `${app}interface/encyclopaedia/encyclopaedia.ts`
  )
  const { screenOf } = await import(/* @vite-ignore */ `${app}screen.ts`)
  const text = allLayouts().get('encyclopaedia.text')
  Object.assign(globalThis, {
    book: {
      links() {
        const window = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio }
        const screen = screenOf(window)
        const found = []
        for (const item of text(game, screen)) {
          const [x, y] = [item.x + item.width / 2, item.y + 5]
          const { link } = pointedInBook(game, screen, x, y)
          const green = item.font === 'f00t10-0'
          if (link) found.push({ ...link, x: x * screen.scale, y: y * screen.scale, green })
        }
        return found
      },
      thing(kind) {
        const table = kind === 1 ? 'help_topics_of_people' : 'help_topics_of_buildings'
        const topics = game.engine.address(table)
        const unit = Math.min(innerWidth / 640, innerHeight / 480)
        for (let id = 1; id < 2000; id++) {
          const one = game.object(id)
          // Nobody who walks away from the pointer
          if (one?.class !== kind || one.velocity_x || one.velocity_y) continue
          const topic = game.engine.data.getInt32(topics + 4 * one.model, true)
          if (topic < 0) continue
          for (let up = 50; up < 500; up += 50) {
            const at = picture.project(one.x, one.y, one.height + up)
            if (!at || at.x < 110 || at.y > innerHeight / unit) continue
            const hit = picture.pick(at.x, at.y)
            if ((hit.person ?? hit.thing) === id) return { x: at.x * unit, y: at.y * unit, topic }
          }
        }
        return undefined
      },
    } satisfies typeof book,
  })
}, '/app/')

const state = () =>
  page.evaluate(
    ([window, pauses]) => ({
      open: game.engine.call('window_is_open', window) !== 0,
      paused: (game.globals.session_flags & pauses) !== 0,
      topic: game.globals.help_topic,
      scroll: game.globals.help_scroll,
      end: game.globals.help_scroll_end,
    }),
    [ENCYCLOPAEDIA, PAUSED] as const
  )
/** Let the game read what the hand did. */
const ticks = (count = 3) =>
  page.evaluate(async more => {
    const until = game.globals.frame_counter + more
    while (game.globals.frame_counter < until) await new Promise(requestAnimationFrame)
  }, count)

async function click(x: number, y: number): Promise<void> {
  await page.mouse.move(x, y)
  await ticks()
  await page.mouse.down()
  await ticks()
  await page.mouse.up()
  await ticks()
}
const press = (button: keyof typeof BUTTONS) =>
  click((328 + aside) * scale, (BUTTONS[button] + down) * scale)
/** In the middle of the text. */
const overText = () => page.mouse.move((500 + aside) * scale, (300 + down) * scale)

/** Click a link to a topic, with the wheel if it is further down. */
async function follow(topic: number, contents: boolean): Promise<void> {
  for (let tries = 0; tries < 40; tries++) {
    const links = await page.evaluate(() => book.links())
    const link = links.find(one => one.topic === topic - CONTENTS && one.contents === contents)
    if (link) return click(link.x, link.y)
    await overText()
    await page.mouse.wheel(0, 100)
    await ticks()
  }
  complain(`no link to ${topic}`)
}

async function expect(topic: number, what: string): Promise<boolean> {
  const now = await state()
  if (now.open && now.topic === topic) return true
  complain(`${what}: ${now.open ? `topic ${now.topic}` : 'closed'}, not ${topic}`)
  return false
}

/** To the end with the wheel, and back to the top with the handle. */
async function scrollThrough(topic: number): Promise<void> {
  if (!(await state()).end) return
  await overText()
  for (let tries = 0; tries < 60; tries++) {
    await page.mouse.wheel(0, 200)
    const now = await state()
    if (now.scroll === now.end) break
  }
  const { scroll: reached, end } = await state()
  if (reached !== end) complain(`topic ${topic}: the wheel stops at ${reached} of ${end}`)
  // A quarter down the handle, behind its upper arrow
  const [x, y] = [(614 + aside) * scale, (54 + down + end + 20) * scale]
  await page.mouse.move(x, y)
  await ticks()
  await page.mouse.down()
  await ticks()
  await page.mouse.move(x, y - (end / 2) * scale)
  await ticks()
  const middle = (await state()).scroll
  if (Math.abs(middle - end / 2) > 2) complain(`topic ${topic}: dragged to ${middle} of ${end}`)
  // Over the control panel
  await page.mouse.move(50 * scale, y - (end / 2) * scale)
  await ticks()
  const beside = (await state()).scroll
  if (beside !== middle) complain(`topic ${topic}: ${beside} beside the book, not ${middle}`)
  // Beside the book, and far above it
  await page.mouse.move((120 + aside) * scale, 2)
  await ticks()
  await page.mouse.up()
  await ticks()
  if ((await state()).scroll) complain(`topic ${topic}: not back at the top`)
}

// Ask for help
await click(69 * scale, 119 * scale)
await click(48 * scale, 98 * scale)
await expect(1055, 'help about the tab of the spells')
// The next click beside the book asks again
await click(16 * scale, 98 * scale)
await expect(1054, 'help about the tab of the buildings')
await press('close')
// The pointer goes on asking, because it did so before the book opened
for (const [kind, name] of [
  [1, 'a person'],
  [2, 'a building'],
] as const) {
  const thing = await page.evaluate(wanted => book.thing(wanted), kind)
  if (!thing) complain(`${name} cannot be seen`)
  else {
    await click(thing.x, thing.y)
    await expect(thing.topic, `help about ${name}`)
    await press('close')
  }
}
// The pause comes and goes with a turn
await ticks(8)
await click((370 + aside) * scale, height * 0.8)
await ticks(8)
const opened = await state()
if (!opened.open || !opened.paused) complain('the help pointer does not open the book')
// The world is slow to draw here, and nobody needs it any more
await page.evaluate(() => (picture.draw = () => {}))
await press('home')
await expect(HOME, 'home')

const texts = await page.evaluate(
  first => Array.from({ length: 88 }, (_, i) => game.text(first + i)),
  CONTENTS
)
const linksOf = (topic: number) =>
  [...texts[topic - CONTENTS]!.matchAll(/<a (\d+)>/g)].map(match => CONTENTS + Number(match[1]))

// In the first mission the player knows neither all spells nor all buildings
const [SPELLS, TORNADO] = [CONTENTS + 22, 'Tornado']
const tornado = linksOf(SPELLS).find(topic => texts[topic - CONTENTS]!.includes(`<t>${TORNADO}`))!
await follow(SPELLS, true)
await expect(SPELLS, 'list of spells')
const green = await page.evaluate(() => book.links().filter(link => link.green))
if (green.some(link => link.topic === tornado - CONTENTS)) complain('a Tornado looks known')
await follow(tornado, false)
await expect(UNKNOWN, 'a spell that nobody knows')
await page.evaluate(() => {
  const profile = game.view('tribe_profile', game.state.profiles)
  profile.spells = profile.buildings = 0xffffffff
})
await ticks()

/** Read the pages behind the links of this one that nobody has read yet, and come back. */
const read = new Set([CONTENTS, HOME, UNKNOWN])
async function readFrom(topic: number, contents: boolean): Promise<void> {
  for (const next of linksOf(topic)) {
    if (read.has(next)) continue
    read.add(next)
    await follow(next, contents)
    if (!(await expect(next, `link in ${topic}`))) continue
    await scrollThrough(next)
    if (next === tornado) await page.screenshot({ path: `work/reader-${width}.png` })
    await readFrom(next, false)
    if (contents) continue
    await press('back')
    await expect(topic, 'back')
  }
}
await readFrom(CONTENTS, true)
const missing = texts.map((_, i) => CONTENTS + i).filter(topic => !read.has(topic))
if (`${missing}` !== `${UNREACHABLE}`) complain(`never opened: ${missing}`)

const { topic: last } = await state()
await press('home')
await expect(HOME, 'home')
await press('back')
await expect(last, 'back from home')
await press('forward')
await expect(HOME, 'forward')
await press('close')
await ticks(8)
const closed = await state()
if (closed.open || closed.paused) complain('the book does not close')
console.log(`${read.size - 1} topics opened at ${width} x ${height}, ${bad} problems`)
await browser.close()
process.exitCode = bad ? 1 : 0
