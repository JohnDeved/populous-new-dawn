import { Clock, LONGEST, SHOW_TURN } from '../game/clock.ts'
import { Game, type Program } from '../game/game.ts'
import { readImage } from '../game/image.ts'
import { NO_PANEL } from '../game/input.ts'
import { CameraMan } from './controls/camera.ts'
import { createControls } from './controls/controls.ts'
import { createNumbers } from './controls/numbers.ts'
import { createSaveList } from './developer/saves.ts'
import { createMissions } from './developer/missions.ts'
import { createPerformance, showPerformance } from './developer/performance.ts'
import { createRecorder } from './developer/record.ts'
import { showScenes } from './developer/scenes.tsx'
import { SPEED_MISSION, SpeedTest } from './developer/speedtest.ts'
import { createState } from './developer/state.ts'
import { createFiles } from './files/files.ts'
import { createInterface } from './interface/interface.tsx'
import type { Moment, Part } from './parts.ts'
import { createPicture } from './picture/picture.ts'
import { screenOf } from './screen.ts'
import { saveByItself } from './saves/auto.ts'
import { createSaves, Folder } from './saves/saves.ts'
import { openStore } from './saves/store.ts'
import { createSound } from './sound/sound.ts'

/** `draw_mode`: the world view. */
const GLOBE = 2
/** Bit of `level_flags_2`: fine land. The original switches it on at its first start on a fast computer. */
const FINE_LAND = 0x80000000
/** What the screens besides a mission need, by `interface_state`: menus, star map, credits. */
const SCREENS: Record<number, string[]> = { 7: ['menu'], 10: ['menu', 'star map'], 12: ['menu'] }

const address = new URLSearchParams(location.search)
if (address.has('speedtest')) address.set('mission', String(SPEED_MISSION))
const root = document.getElementById('interface')!

/** A file next to the page. Only names with a hash stay the same for good. */
async function fetched(path: string): Promise<Response> {
  const cache = path.endsWith('.pack') ? 'default' : 'no-cache'
  let problem: unknown
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}${path}`, { cache })
    if (response.ok) return response
    problem = response.status
  } catch (error) {
    problem = error
  }
  throw new Error(`${path} could not be loaded: ${problem}`)
}

async function loadProgram(): Promise<Program> {
  const [module, description] = await Promise.all([
    // Compiling while it comes would need a host that knows its type
    fetched('rules/rules.wasm').then(async file => WebAssembly.compile(await file.arrayBuffer())),
    fetched('rules/rules.json').then(file => file.json()),
  ])
  return { module, description }
}

/** A moment of the original, saved by judge/picture.py. For work on single things. */
async function loadScene(name: string) {
  const { body } = await fetched(`reference/${name}.memory`)
  const unpacked = body!.pipeThrough(new DecompressionStream('gzip'))
  return readImage(new Uint8Array(await new Response(unpacked).arrayBuffer()))
}

const message = document.getElementById('message')!

/** Says why nothing goes on. */
function fail(error: unknown): void {
  message.textContent = error instanceof Error ? error.message : String(error)
  console.error(error)
}

async function start() {
  const files = createFiles(name => fetched(`packs/${name}`))
  const scene = address.get('scene')
  /** The mission to begin with. Without a number there is the list of them. */
  const first = Number(address.get('mission') ?? (address.has('missions') ? 0 : 1))
  // All at once. An error comes up where the files are needed
  if (first && !scene) files.load('core', `mission ${first}`).catch(() => {})

  const folder = new Folder()
  const game = new Game(await loadProgram(), {
    readFile: path => folder.files.get(path) ?? files.read(path),
    writeFile: folder.write,
  })
  // For comparing with the original, see app/docs/picture.md
  const look = { exact: address.has('exact'), webgl: address.has('webgl') }
  const picture = await createPicture(game, files, document.querySelector('canvas')!, look).catch(
    (error: unknown) => {
      if (document.createElement('canvas').getContext('webgl2')) throw error
      throw new Error('This browser has neither WebGPU nor WebGL 2, or they are switched off')
    }
  )
  const interfaces = createInterface(game, files, root, picture)
  const camera = new CameraMan(game)
  const test = address.has('speedtest') ? new SpeedTest(game, camera) : undefined
  const controls = test ?? createControls(game, picture, interfaces, camera)
  const sound = createSound(game, files, picture)
  const parts: Part[] = [picture, interfaces, controls, sound]
  if (address.has('state')) parts.push(createState(game))
  if (address.has('numbers')) parts.push(createNumbers())

  if (address.has('record') && !scene) parts.push(createRecorder(game))
  const watch = createPerformance(game, { picture, interface: interfaces, controls, sound })
  parts.push(watch)
  if (test) test.begin(watch)
  else showPerformance(watch)

  /** A scene stands still, unless `&run` is in the address. */
  let standing = scene !== null && !address.has('run')
  let clock = new Clock()
  /** A mission or a scene stands in memory, and all parts know it. */
  let ready = false
  let booted = false
  /** Counts the wishes for a mission: only the newest one is carried out. */
  let wishes = 0
  let busy = Promise.resolve()

  async function enter() {
    if (address.get('tile') === '16') game.globals.level_flags_2 &= ~FINE_LAND
    await Promise.all(parts.map(part => part.mission?.()))
    game.events.tell('mission')
    clock = new Clock()
  }

  /** Lets a mission begin in place of what is there now. */
  function begin(setUp: () => void | Promise<void>): Promise<void> {
    const wish = ++wishes
    ready = false
    message.textContent = ''
    missions.show(address.has('missions'))
    // One after the other, because the parts need time to take a mission over
    busy = busy.then(async () => {
      if (wish !== wishes) return
      await setUp()
      await enter()
      ready = wish === wishes
    })
    // An older wish does not matter any more
    busy = busy.catch(error => void (wish === wishes && fail(error)))
    return busy
  }

  async function boot() {
    await files.load('core')
    if (booted) return
    game.boot()
    game.globals.level_flags_2 |= FINE_LAND
    booted = true
  }

  /** Starts a mission. */
  const play = (mission: number, how: 'campaign' | 'single' = 'single') =>
    begin(async () => {
      await files.load(`mission ${mission}`)
      await boot()
      standing = false
      game.start(mission, how)
      test?.open()
    })

  /** Restart Level, for the mission that runs. While none does there is nothing to restart. */
  const restart = () => (ready ? begin(() => game.restart()) : busy)
  game.events.on('restart_level', () => void restart())
  const missions = createMissions(play)
  const saves = createSaves({
    game,
    files,
    folder,
    store: openStore(),
    change: setUp =>
      begin(async () => {
        await boot()
        standing = false
        await setUp()
      }),
    ready: () => ready,
  })
  if (!scene && !test) parts.push(saveByItself(game, saves))
  if (address.has('missions') || address.has('saves')) createSaveList(saves)
  missions.show(address.has('missions') || (!scene && !first))

  /** `&part=0.4` shows people that far on the way of the last turn, as in the original's picture. */
  const still = { tickPart: 1, turnPart: Number(address.get('part') ?? 1) }

  async function show(name: string) {
    const { image, milliseconds } = await loadScene(name)
    game.restore(image)
    game.milliseconds = milliseconds
    // The original takes the next step of the globe, or of splashes and wobble, while it draws
    const screens = SCREENS[game.read('interface_state')]
    if (game.read('draw_mode') === GLOBE) game.rules.call('draw_globe')
    else if (!screens) game.rules.call('draw_land')
    await files.load('core', ...(screens ?? [`mission ${game.read('level_number')}`]))
    await enter()
    ready = true
  }

  function run(time: number) {
    for (const due of clock.advance(time, () => game.tickLength)) {
      if (due === SHOW_TURN) {
        for (const part of parts) part.turn?.()
        continue
      }
      camera.before()
      controls.aim()
      game.tick({ turn: due.turn, controls: () => controls.deliver() })
      camera.after()
      for (const part of parts) part.tick?.(due)
      // Somebody has asked for another mission on the way
      if (!ready) return
      if (game.left) {
        // Until there are menus
        ready = false
        missions.show(true)
        return
      }
    }
  }

  let last = performance.now()
  /** Of the game, in milliseconds. It stands still while another window is in front. */
  let time = 0
  function draw(now: number) {
    if (watch.begin(now)) return
    const dt = controls.away ? 0 : Math.min(Math.max(now - last, 0), LONGEST) / 1000
    last = now
    time += dt * 1000
    if (ready) {
      controls.move(dt)
      if (!standing) run(time)
    }
    if (ready) {
      const screen = screenOf(
        { width: innerWidth, height: innerHeight, ratio: devicePixelRatio },
        game.globals.session_flags & NO_PANEL ? { panel: 0 } : {}
      )
      const { tickPart, turnPart } = standing ? still : clock
      const shown = camera.at(tickPart, turnPart)
      const moment: Moment = { dt, tickPart, turnPart, camera: shown, screen }
      for (const part of parts) part.draw?.(moment)
      Reflect.set(globalThis, 'drawn', true)
    }
  }
  function loop(now: number) {
    requestAnimationFrame(loop)
    try {
      draw(now)
    } catch (error) {
      // What stands in memory may be broken, so this mission does not go on
      ready = false
      fail(error)
    }
  }

  // For the console, and for the browser runs of the judge
  Object.assign(globalThis, { game, picture, camera, play, restart, saves })
  if (scene) await show(scene)
  else if (first) await play(first)
  requestAnimationFrame(loop)
}

if (address.has('viewer')) showScenes()
else start().catch(fail)
