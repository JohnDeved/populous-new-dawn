/**
 * Breaks one thing after the other in the running page. The game must go on, or say what is wrong and
 * come back with a key or a button, and the console must not fill.
 *
 *     node tests/page/errors.ts
 *
 * `pnpm run dev` has to run, or PAGE is the address of the page. Pictures go to work/errors/.
 */
import { mkdirSync } from 'node:fs'
import type { Flow } from '../../app/flow.ts'
import type { Interface, Picture, Saves, Sound } from '../../app/parts.ts'
import type { Stage } from '../../app/picture/stage.ts'
import type { Game } from '../../bridge/game.ts'
import { openBrowser } from '../../tools/browser.ts'

/** What main.tsx puts into the page. */
declare const game: Game
declare const flow: Flow
declare const saves: Saves
declare const sound: Sound
declare const picture: Picture
declare const interfaces: Interface

const FOLDER = 'work/errors'
mkdirSync(FOLDER, { recursive: true })
const browser = await openBrowser()
const page = await browser.newPage({ viewport: { width: 640, height: 480 } })
let lines = 0
page.on('console', message => message.type() === 'error' && lines++)
page.on('pageerror', () => lines++)
await page.goto(`${process.env.PAGE ?? 'http://localhost:5173/'}?mission=1`)
const runs = (from: number) =>
  page.waitForFunction(
    last => 'flow' in globalThis && flow.ready && game.globals.frame_counter > last,
    from,
    {
      timeout: 60_000,
    }
  )
await runs(20)

const now = () =>
  page.evaluate(() => ({
    ready: flow.ready,
    works: picture.works,
    ticks: game.globals.frame_counter,
    turn: game.state.turn,
    says: document.getElementById('message')!.textContent,
  }))
let bad = 0
const check = (good: boolean, what: string) => {
  if (!good) bad++
  console.log(`${good ? '    ' : 'BAD '}${what}`)
}

/** Something throws in every picture and tick. The game goes on, and it stops when that is over. */
const parts: Record<string, () => () => void> = {
  'a layer of the picture': () => {
    const { sky } = picture.inside()!.layers
    const { draw } = sky!
    sky!.draw = () => {
      throw new Error('sky')
    }
    return () => void (sky!.draw = draw!)
  },
  'the interface': () => {
    const { over } = interfaces
    interfaces.over = () => {
      throw new Error('over')
    }
    return () => void (interfaces.over = over)
  },
  'the sound': () => {
    const { tick } = sound
    sound.tick = sound.draw = () => {
      throw new Error('sound')
    }
    return () => void (sound.tick = tick!)
  },
}
for (const [name, deed] of Object.entries(parts)) {
  lines = 0
  const undo = await page.evaluateHandle(`(${deed})()`)
  const { ticks } = await now()
  await runs(ticks + 60)
  const { says } = await now()
  await page.screenshot({ path: `${FOLDER}/${name.replaceAll(' ', '-')}.png` })
  await page.evaluate(end => (end as () => void)(), undo)
  check(!says && lines > 0 && lines <= 20, `${name}: the game goes on, ${lines} lines ${says}`)
}

// No card for ten seconds
lines = 0
await page.evaluate(() => {
  const { renderer } = picture.inside()!
  const get = HTMLCanvasElement.prototype.getContext
  const { gpu } = navigator
  const ask = gpu.requestAdapter.bind(gpu)
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof get
  gpu.requestAdapter = async () => null
  ;(renderer.backend as unknown as { device: GPUDevice }).device.destroy()
  renderer.onDeviceLost({ api: 'WebGPU', message: 'lost', reason: 'unknown', originalEvent: {} })
  setTimeout(() => {
    HTMLCanvasElement.prototype.getContext = get
    gpu.requestAdapter = ask
  }, 10_000)
})
await page.waitForTimeout(4000)
const lost = await now()
await page.screenshot({ path: `${FOLDER}/no-card.png` })
await page.waitForTimeout(2000)
const later = await now()
const saved = await page.evaluate(() => saves.newest()?.slot)
check(
  !lost.works && Boolean(lost.says) && lost.ticks === later.ticks && saved === 10,
  `no card: the game waits, place ${saved}, "${lost.says}"`
)
await runs(later.ticks + 40)
const again = await now()
await page.screenshot({ path: `${FOLDER}/card-again.png` })
check(again.works && !again.says && lines < 40, `the card is back, ${lines} lines ${again.says}`)

// There is a card, but no picture can be drawn
lines = 0
await page.evaluate(() => {
  const { renderer } = picture.inside()!
  let owner = Object.getPrototypeOf(renderer) as typeof renderer
  while (!Object.hasOwn(owner, 'render')) owner = Object.getPrototypeOf(owner) as typeof renderer
  const { render } = owner
  owner.render = () => {
    throw new Error('render')
  }
  Reflect.set(globalThis, 'heal', () => (owner.render = render))
})
await page.waitForFunction(() => !picture.works)
await page.waitForTimeout(5000)
const blind = await now()
await page.waitForTimeout(5000)
const still = await now()
check(
  !still.works && Boolean(blind.says) && blind.ticks === still.ticks && lines <= 20,
  `no picture: the game waits, ${lines} lines, "${blind.says}"`
)
await page.evaluate(() => Reflect.get(globalThis, 'heal')())
await page.keyboard.press('Space')
await runs(still.ticks + 40)
const healed = await now()
check(healed.works && !healed.says, `the picture is back ${healed.says}`)

// The engine breaks
const { turn } = await now()
await page.evaluate(() => {
  const { tick } = game
  game.tick = () => {
    game.tick = tick
    game.engine.bytes.fill(255, game.state.address, game.state.address + 5000)
    throw new Error('unreachable')
  }
})
await page.waitForFunction(() => !flow.ready)
await page.waitForSelector('.pop-window h1')
const said = await page.textContent('.pop-window')
await page.screenshot({ path: `${FOLDER}/engine.png` })
// What is pressed there is not for the game
await page.keyboard.press('Space')
const early = await now()
await page.click('text=Go on from the last save')
await runs(0)
const back = await now()
check(!early.ready && Boolean(said?.includes('unreachable')), `the engine breaks: "${said}"`)
const isOpen = await page.isVisible('.pop-window')
check(back.turn <= turn && back.turn > 0 && !isOpen, `the last save brings back turn ${back.turn}`)

// An error comes again after that save, so only the menu is left
await page.evaluate(() => {
  const { tick } = game
  game.tick = () => {
    game.tick = tick
    throw new Error('again')
  }
})
await page.waitForSelector('.pop-window h1')
const ways = await page.textContent('.pop-window footer')
await page.click('text=Menu >> visible=true')
await page.waitForFunction(() => flow.ready && game.globals.interface_state === 7)
check(!ways?.includes('last save'), `an error again: "${ways}"`)

// The threads that paint for 2D-HD break, or never answer. Then the page does it
const broken = "throw new Error('broken')"
for (const [which, how, body] of [
  ['rows', 'break', broken],
  ['rows', 'never answer', ''],
  ['pictures', 'break', broken],
] as const) {
  const other = await browser.newPage({ viewport: { width: 640, height: 480 } })
  await other.route(new RegExp(`${which}-worker`), route =>
    route.fulfill({ contentType: 'text/javascript', body })
  )
  await other.goto(`${process.env.PAGE ?? 'http://localhost:5173/'}?mission=1&set=2D-HD&nowelcome`)
  await other.waitForFunction(() => 'drawn' in globalThis && flow.ready && picture.isSettled)
  const [cells, waves] = await other.evaluate(() => {
    const { hd } = picture.inside()!.stage as Pick<Stage, 'hd'>
    const { mean } = hd!.materials.making
    const painted = mean.filter((part, i) => i % 3 === 1 && part).length
    return [painted, new Set(hd!.water.waves.image.data as Uint8Array).size] as const
  })
  const isThere = cells > 10_000 && waves > 100
  check(isThere, `the threads for ${which} ${how}: ${cells} cells and the waves are painted`)
  await other.close()
}
await browser.close()
console.log(bad ? `BAD ${bad} times` : 'All went on')
process.exitCode = bad ? 1 : 0
