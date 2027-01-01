/**
 * Presses every button of the control panel in the page with the real mouse, left and right, in
 * all three tabs. The same press given straight to our engine, as tests/original/input.py does it, must
 * leave the same memory behind.
 *
 *     node tests/page/buttons.ts [scene] [width height] [--wide | --old] [--card] [--tab=38]
 *
 * `--wide` is the wide control panel, `--old` the 4:3 picture with black bars, as in the settings.
 * With `--card` the graphics card draws, so that three of them can run at once, each with one tab.
 * `pnpm run dev` has to run, or PAGE is the address of the page.
 */
import { openBrowser } from '../../tools/browser.ts'
import type { Picture, Settings } from '../../app/parts.ts'
import type { Game } from '../../bridge/game.ts'
import { MOUSE } from '../../bridge/input.ts'

/** What main.tsx puts into the page, and what `prepare` adds. */
declare const game: Game
declare const picture: Picture
declare const settings: Settings
declare const probe: {
  buttons(): { id: number; x: number; y: number }[]
  /** Open a tab. The memory is then what `back` brings back. */
  open(tab: number): Promise<void>
  back(): void
  /** So many ticks. With `press` the engine gets a button of the mouse in the first one. */
  ticks(
    count: number,
    press?: { x: number; y: number; button: number; down: boolean }
  ): Promise<void>
  /** Compare from now on with what is there now. */
  keep(): void
  differences(): string[]
}

const wanted = process.argv.slice(2)
const [scene = 'm10', ...size] = wanted.filter(word => !word.startsWith('--'))
const [wide, old] = ['--wide', '--old'].map(word => wanted.includes(word))
const [width, height] = [Number(size[0] ?? 1280), Number(size[1] ?? 720)]
const scale = Math.min(width / 640, height / 480)
/** Units of the panel, and the black bars. */
const across = wide ? width / 640 : scale
const [left, top] = old ? [(width - 640 * scale) / 2, (height - 480 * scale) / 2] : [0, 0]
/** Ids of the tabs. */
const TABS = [39, 38, 40].filter(
  (id, _, all) =>
    !all.some(one => wanted.includes(`--tab=${one}`)) || wanted.includes(`--tab=${id}`)
)

const browser = await openBrowser(wanted.includes('--card'))
const page = await browser.newPage({ viewport: { width, height } })
let bad = 0
page.on('pageerror', error => {
  bad++
  console.log('error', error.message)
})
await page.goto(`${process.env.PAGE ?? 'http://localhost:5173/'}?scene=${scene}&run&webgl`)
await page.waitForFunction(() => 'drawn' in globalThis)
await page.evaluate(
  ([widened, shaped]) => {
    settings.set('enhanced scaling', !widened)
    settings.set('old screen', shaped)
  },
  [wide, old]
)
await page.evaluate(async () => {
  const buttons = '/app/interface/panel/buttons.ts'
  const { eachButton, clickBoxOf } = await import(/* @vite-ignore */ buttons)
  /** All data of the original. */
  const [from, to] = [0x580000, 0xd0d000]
  const real = game.tick
  type Given = NonNullable<Parameters<Game['tick']>[0]>
  let waiting: ((given: Given) => void)[] = []
  // What the last picture shows behind the panel is not the concern of this judge
  picture.pick = (x, y) => ({ screen: { x, y } })
  // The page's own loop asks for ticks. It gets only those that we want
  game.tick = given => waiting.shift()?.(given!)
  const memory = () => game.engine.bytes.slice(from, to)
  let start = memory()
  let kept = start
  /** The pointer, random numbers for the eye, and when the way to the world view began. */
  const skipped = new Set<number>()
  for (const [address, bytes] of [
    [game.globals.mouse_pointer, 8],
    [game.engine.address('cosmetic_random'), 4],
    [0x5fe438, 4],
  ] as const)
    for (let i = 0; i < bytes; i++) skipped.add(address + i)
  const names = Object.entries(game.engine.description.globals).map(
    ([name, [at]]) => [at, name] as const
  )
  names.sort((a, b) => a[0] - b[0])

  Object.assign(globalThis, {
    probe: {
      buttons() {
        const found: { id: number; x: number; y: number }[] = []
        eachButton(game, (button: { id: number; visible: number }) => {
          if (!button.visible) return
          const box = clickBoxOf(game, button)
          found.push({ id: button.id, x: box.x + (box.width >> 1), y: box.y + (box.height >> 1) })
        })
        return found
      },
      back() {
        game.engine.bytes.set(start, from)
      },
      ticks: (count, press) =>
        new Promise(done => {
          for (let i = 0; i < count; i++)
            waiting.push(given => {
              const controls = () => {
                given.controls?.()
                if (!press || i) return
                game.point({ screen: { x: press.x, y: press.y } })
                game.mouse(press.button, press.down)
              }
              real.call(game, { ...given, turn: i % 3 === 0, controls })
              if (i === count - 1) done()
            })
        }),
      async open(tab) {
        game.pressButton(tab)
        await probe.ticks(12)
        start = memory()
      },
      keep() {
        kept = memory()
      },
      differences() {
        const now = memory()
        const found = new Set<string>()
        for (let i = 0; i < now.length; i++) {
          if (now[i] === kept[i] || skipped.has(from + i)) continue
          const at = from + i
          const name = names.findLast(([address]) => address <= at)
          found.add(
            `${name?.[1]} + ${(at - (name?.[0] ?? 0)).toString(16)}: ${kept[i]} -> ${now[i]}`
          )
        }
        return [...found]
      },
    } satisfies typeof probe,
  })
})

let good = 0
for (const tab of TABS) {
  await page.mouse.move(400 * scale, 100 * scale)
  await page.evaluate(id => probe.open(id), tab)
  for (const { id, x, y } of await page.evaluate(() => probe.buttons())) {
    for (const button of [MOUSE.left, MOUSE.right]) {
      const name = button === MOUSE.left ? 'left' : 'right'
      await page.mouse.move(left + (x + 0.5) * across, top + (y + 0.5) * scale)
      await page.evaluate(
        async press => {
          probe.back()
          await probe.ticks(3)
          await probe.ticks(3, { ...press, down: true })
          await probe.ticks(9, { ...press, down: false })
          probe.keep()
          probe.back()
          await probe.ticks(3)
        },
        { x, y, button }
      )
      await page.mouse.down({ button: name })
      await page.evaluate(() => probe.ticks(3))
      await page.mouse.up({ button: name })
      const found = await page.evaluate(async () => {
        await probe.ticks(9)
        return probe.differences()
      })
      if (found.length) {
        bad++
        console.log(
          `tab ${tab}, button ${id}, ${name}: ${found.length} differences`,
          found.slice(0, 5)
        )
      } else good++
    }
  }
}
console.log(`${good} presses leave the same behind, ${bad} do not`)
await browser.close()
process.exitCode = bad ? 1 : 0
