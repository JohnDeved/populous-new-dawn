/**
 * Plays missions in the page and in Node side by side, one after the other without a reload, with
 * the same random player (player.ts). After each mission the memory must be the same, and the page
 * must not have grown.
 *
 *     node judge/page.ts [mission|again ...] [--seconds 20] [--rates 60,144] [--seed 1] [--webgl] [--draw]
 *                        [--battle] [--profile NAME]
 *
 * `again` is Restart Level of the mission before it. Without missions it plays 1, that again, 5 and 1. All but the first begin
 * while the menu over the game is open. The page gets its time from here, so it plays as fast as
 * it can: a second at each of the rates in turn, with a hitch in between. The graphics card does
 * nothing unless --draw is given, but everything before it runs. --battle adds 400 people who fight
 * where the camera is. --profile writes NAME.cpuprofile and NAME.heapprofile, which Chrome's
 * developer tools open. PAGE is the address of a running page; without it
 * this starts its own.
 */
import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import type { Page } from 'playwright-core'
import { createServer } from 'vite'
import { CameraMan } from '../app/controls/camera.ts'
import { createFiles, type PackIndex } from '../app/files/files.ts'
import { placeButtons } from '../app/interface/messages/box.ts'
import { stepFade } from '../app/interface/game-menu/game-menu.ts'
import { runTooltip } from '../app/interface/messages/tooltip.ts'
import { readPicturesFrom } from '../app/interface/pictures.ts'
import { stepCursor } from '../app/interface/world/cursor.ts'
import { stepPanels } from '../app/interface/world/info-panels.ts'
import { addSettings } from '../app/own-settings.ts'
import type { Controls, Picture, Sound } from '../app/parts.ts'
import { graphicsSettings } from '../app/picture/settings.ts'
import { createSettings } from '../app/settings.ts'
import { readPack, readProgram } from '../game/built.ts'
import { Game, type Pointed } from '../game/game.ts'
import { MENU_OPEN } from '../game/situation.ts'
import { openBrowser } from '../tools/browser.ts'
import { createBattle, createPlayer } from './player.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    seconds: { type: 'string', default: '20' },
    rates: { type: 'string', default: '60,144' },
    seed: { type: 'string', default: '1' },
    webgl: { type: 'boolean', default: false },
    draw: { type: 'boolean', default: false },
    battle: { type: 'boolean', default: false },
    profile: { type: 'string' },
  },
})
interface Start {
  mission: number
  how: 'single' | 'again'
}
let running = 1
const starts = (positionals.length ? positionals : ['1', 'again', '5', '1']).map((word): Start => {
  if (word === 'again') return { mission: running, how: 'again' }
  return { mission: (running = Number(word)), how: 'single' }
})
const seconds = Number(values.seconds)
const rates = values.rates.split(',').map(Number)
/** All data of the original, the state among it. */
const [DATA, DATA_END] = [0x580000, 0xd0d000]
/** Pictures that come late, in milliseconds: one is caught up with, the other is not. */
const HITCHES = [180, 700]

/** Steps of a mission in the page, see `prepare`. Any other is the number of a place of the pointer. */
const [TURN, END] = [-2, -3]

/** What a mission was in the page. */
interface Played {
  /** -1 or TURN when a tick begins, END when it is over, and where the pointer was in between. */
  steps: number[]
  places: Pointed[]
  /** Bytes from DATA to DATA_END. */
  memory: string
}
interface Probe {
  /** The next picture, so many milliseconds after the last. */
  picture(milliseconds: number): void
  play(start: Start, seed: number, battle: boolean): Promise<void>
  played(from: number, to: number): Played
  /** Textures and buffers of the graphics card that exist now. */
  alive: { textures: number; buffers: number }
}
interface InPage {
  probe: Probe
  game: Game
  play(mission: number): Promise<void>
  restart(): Promise<void>
}

/** Runs in the page before anything else. */
function prepare(draws: boolean) {
  let now = 0
  let number = 0
  const waiting = new Map<number, FrameRequestCallback>()
  performance.now = () => now
  globalThis.requestAnimationFrame = callback => {
    waiting.set(++number, callback)
    return number
  }
  globalThis.cancelAnimationFrame = id => void waiting.delete(id)

  const alive = { textures: 0, buffers: 0 }
  // oxlint-disable-next-line typescript/no-explicit-any, unicorn/consistent-function-scoping -- any method of the browser, and all of this runs in the page
  const around = (type: any, method: string, after: () => void) => {
    const own = type?.prototype[method]
    if (!own) return
    type.prototype[method] = function (...given: unknown[]) {
      after()
      return own.apply(this, given)
    }
  }
  around(globalThis.GPUDevice, 'createTexture', () => alive.textures++)
  around(globalThis.GPUTexture, 'destroy', () => alive.textures--)
  around(globalThis.GPUDevice, 'createBuffer', () => alive.buffers++)
  around(globalThis.GPUBuffer, 'destroy', () => alive.buffers--)
  around(WebGL2RenderingContext, 'createTexture', () => alive.textures++)
  around(WebGL2RenderingContext, 'deleteTexture', () => alive.textures--)
  around(WebGL2RenderingContext, 'createBuffer', () => alive.buffers++)
  around(WebGL2RenderingContext, 'deleteBuffer', () => alive.buffers--)
  if (!draws) {
    if (globalThis.GPUQueue) GPUQueue.prototype.submit = () => undefined
    const gl = WebGL2RenderingContext.prototype
    gl.drawArrays = gl.drawElements = gl.drawArraysInstanced = gl.drawElementsInstanced = () => {}
  }

  const page = globalThis as unknown as InPage
  let steps: number[] = []
  let places: string[] = []
  let act: (() => void) | undefined
  function listen() {
    const { game } = page
    const [tick, point] = [game.tick.bind(game), game.point.bind(game)]
    game.tick = (given = {}) => {
      steps.push(given.turn ? -2 : -1)
      tick({
        ...given,
        controls() {
          given.controls?.()
          act!()
        },
      })
      steps.push(-3)
    }
    game.point = place => {
      const text = JSON.stringify(place)
      if (text !== places.at(-1)) places.push(text)
      steps.push(places.length - 1)
      point(place)
    }
  }
  page.probe = {
    alive,
    picture(milliseconds) {
      now += milliseconds
      const due = [...waiting.values()]
      waiting.clear()
      for (const callback of due) callback(now)
    },
    async play({ mission, how }, seed, battle) {
      if (act) page.game.rules.call('open_pause_menu')
      else listen()
      const player = await import('/judge/player.ts' as string)
      act = player.createPlayer(page.game, seed)
      steps = []
      places = []
      await (how === 'again' ? page.restart() : page.play(mission))
      if (battle) player.createBattle(page.game)
    },
    played: (from, to) => ({
      steps,
      places: places.map(text => JSON.parse(text) as Pointed),
      memory: (
        page.game.rules.bytes.subarray(from, to) as unknown as { toBase64(): string }
      ).toBase64(),
    }),
  }
}

/** Milliseconds between the pictures. */
function* pictures(): Generator<number> {
  for (let second = 0; second < seconds; second++) {
    const rate = rates[second % rates.length]!
    for (let i = 0; i < rate; i++) yield 1000 / rate
    if ((second + 1) % rates.length === 0) yield HITCHES[second & 1]!
  }
}

/** Megabytes that the page may grow by from one mission to the next ones. Compiled code and shaders stay. */
const GROWTH = 8
const { packs } = JSON.parse(readPack('index.json').toString()) as PackIndex
/** What the page has asked for. */
const asked = new Set<string>()
/** Megabytes of the game files that the page has fetched. They stay in memory. */
function sizeOfFiles(): number {
  const names = new Set([...asked].map(url => url.split('/').at(-1)!))
  const sizes = Object.values(packs)
    .filter(({ file }) => names.has(file))
    .flatMap(pack => Object.values(pack.files).map(([, size]) => size))
  return sizes.reduce((sum, size) => sum + size, 0) / 2 ** 20
}

const files = createFiles(async name => new Response(readPack(name)))
const game = new Game(readProgram(), { readFile: files.read })
const camera = new CameraMan(game)
// The page gives the rules what a new player has chosen
Object.assign(globalThis, { matchMedia: () => ({ matches: false }), document: {} })
const settings = createSettings()
for (const setting of graphicsSettings({} as Picture, game)) settings.add(setting)
const nobody = { controls: {} as Controls, sound: {} as Sound, size() {}, measure() {} }
addSettings({ game, settings, ...nobody })
// What else it does to the memory: the place of a message box
readPicturesFrom(files.read)
game.answers.lay_out_message_box = () => placeButtons(game)
let booted = false

/** The same game without a page. Gives the addresses of the bytes that differ. */
async function replay(
  { mission, how }: Start,
  seed: number,
  { steps: played, places, memory }: Played
) {
  await files.load('core', `mission ${mission}`)
  if (booted) game.rules.call('open_pause_menu')
  else {
    game.boot()
  }
  booted = true
  if (how === 'again') game.restart()
  else game.start(mission, how)
  if (game.globals.level_flags_1 & MENU_OPEN) report(true, 'the menu stays open')
  camera.mission()
  if (values.battle) createBattle(game)
  const act = createPlayer(game, seed)
  const point = (step: number) => game.point(places[step]!)
  for (let i = 0; i < played.length; i++) {
    if (played[i]! >= 0) {
      point(played[i]!)
      continue
    }
    const inside = played.slice(i + 1, (i = played.indexOf(END, i)))
    const turn = played[i - inside.length - 1] === TURN
    camera.before()
    game.tick({
      turn,
      controls() {
        inside.forEach(point)
        act()
      },
    })
    camera.after()
    // The interface steps these after each tick
    runTooltip(game)
    stepCursor(game)
    stepPanels(game)
    stepFade(game)
  }
  const theirs = Buffer.from(memory, 'base64')
  const ours = game.rules.bytes.subarray(DATA, DATA_END)
  const wrong: number[] = []
  ours.forEach((byte, i) => byte !== theirs[i] && wrong.push(DATA + i))
  return wrong
}

const globals = Object.entries(game.rules.description.globals)
  .map(([name, [at]]) => ({ name, at }))
  .toSorted((a, b) => a.at - b.at)
/** The globals that hold these addresses, with the number of bytes. */
function named(addresses: number[]): string {
  const counts = new Map<string, number>()
  for (const address of addresses) {
    const { name } = globals.findLast(({ at }) => at <= address) ?? { name: '?' }
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  return [...counts].map(([name, count]) => `${name} ${count}`).join(', ')
}

const server = process.env.PAGE
  ? undefined
  : // Without watching, or a change of a file would load the page again
    await (
      await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' })
    ).listen()
const root = process.env.PAGE ?? server!.resolvedUrls!.local[0]!
const browser = await openBrowser()
let bad = 0
const report = (wrong: boolean, text: string) => {
  if (wrong) bad++
  console.log(`${wrong ? 'BAD ' : '    '}${text}`)
}

async function open(): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', error => report(true, `error: ${error.message}`))
  page.on('console', message => {
    if (message.type() === 'error') report(true, `error: ${message.text()}`)
  })
  page.on('request', request => {
    if (asked.has(request.url())) report(true, `loaded twice: ${request.url()}`)
    asked.add(request.url())
  })
  await page.addInitScript(prepare, values.draw)
  await page.goto(`${root}?missions${values.webgl ? '&webgl' : ''}`)
  await page.waitForFunction(() => 'play' in globalThis, undefined, { polling: 100 })
  // Without a key there is no sound
  await page.keyboard.press('ShiftLeft')
  return page
}

const page = await open()
const tools = await page.context().newCDPSession(page)
/** In the second half of the first mission, when the browser has compiled what runs often. */
async function startProfile() {
  await tools.send('Profiler.enable')
  await tools.send('Profiler.setSamplingInterval', { interval: 200 })
  await tools.send('Profiler.start')
  await tools.send('HeapProfiler.startSampling', {
    samplingInterval: 8192,
    includeObjectsCollectedByMajorGC: true,
    includeObjectsCollectedByMinorGC: true,
  })
}
const steps = [...pictures()]
let first: number | undefined
for (const [i, start] of starts.entries()) {
  const seed = Number(values.seed) + i
  const before = performance.now()
  await page.evaluate(
    ([one, two, three]) => (globalThis as unknown as InPage).probe.play(one, two, three),
    [start, seed, values.battle] as const
  )
  // Not too many at once, or nothing else gets a turn in the page
  for (let from = 0; from < steps.length; from += 100) {
    if (values.profile && !i && from === Math.floor(steps.length / 200) * 100) await startProfile()
    await page.evaluate(
      some => {
        for (const step of some) (globalThis as unknown as InPage).probe.picture(step)
      },
      steps.slice(from, from + 100)
    )
  }
  const took = (performance.now() - before) / 1000
  const played = await page.evaluate(
    ([from, to]) => (globalThis as unknown as InPage).probe.played(from, to),
    [DATA, DATA_END] as const
  )
  const wrong = await replay(start, seed, played)
  await tools.send('HeapProfiler.collectGarbage')
  const { usedSize, backingStorageSize = 0 } = await tools.send('Runtime.getHeapUsage')
  const loaded = sizeOfFiles()
  const megabytes = (usedSize + backingStorageSize) / 2 ** 20 - loaded
  first ??= megabytes
  const [message, alive, rules] = await page.evaluate(() => {
    const { probe, game: there } = globalThis as unknown as InPage
    return [
      document.getElementById('message')!.textContent,
      probe.alive,
      there.rules.memory.buffer.byteLength / 2 ** 20,
    ] as const
  })
  const { turn } = game.state
  report(
    wrong.length > 0 || message !== '' || megabytes > first + GROWTH,
    `mission ${start.mission}${start.how === 'again' ? ' again' : ''}: ${played.steps.filter(step => step === END).length} ticks, turn ${turn}, people ${people()}, ` +
      `${took.toFixed(1)} s; heap ${megabytes.toFixed(1)} MB and files ${loaded.toFixed(1)} MB, rules ${rules} MB, ` +
      `${alive.textures} textures, ${alive.buffers} buffers ${message}` +
      (wrong.length ? `\n     differs: ${named(wrong)}` : '')
  )
}
function people(): string {
  return Array.from(
    { length: game.state.tribe_count },
    (_, tribe) => game.tribe(tribe).people_count
  ).join(' ')
}
if (values.profile) {
  const { profile } = await tools.send('Profiler.stop')
  writeFileSync(`${values.profile}.cpuprofile`, JSON.stringify(profile))
  const { profile: heap } = await tools.send('HeapProfiler.stopSampling')
  writeFileSync(`${values.profile}.heapprofile`, JSON.stringify(heap))
}
await browser.close()
await server?.close()
console.log(bad ? `BAD ${bad} times` : 'All the same')
process.exitCode = bad ? 1 : 0
