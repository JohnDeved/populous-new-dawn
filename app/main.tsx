import { Clock, LONGEST, SHOW_TURN } from '../game/clock.ts'
import { Game, type Program } from '../game/game.ts'
import { readImage } from '../game/image.ts'
import { CameraMan } from './controls/camera.ts'
import { createControls } from './controls/controls.ts'
import { createNumbers } from './controls/numbers.ts'
import { createPerformance, showPerformance } from './developer/performance.ts'
import { showScenes } from './developer/scenes.tsx'
import { SPEED_MISSION, SpeedTest } from './developer/speedtest.ts'
import { createState } from './developer/state.ts'
import { createFiles } from './files/files.ts'
import { createInterface } from './interface/interface.tsx'
import type { Moment, Part } from './parts.ts'
import { createPicture } from './picture/picture.ts'
import { screenOf } from './screen.ts'
import { createSound } from './sound/sound.ts'

/** Bit of `session_flags`: the control panel is gone. */
const NO_PANEL = 4
/** What the screens besides a mission need, by `interface_state`: menus, star map, credits. */
const SCREENS: Record<number, string[]> = { 7: ['menu'], 10: ['menu', 'star map'], 12: ['menu'] }

const address = new URLSearchParams(location.search)
if (address.has('speedtest')) address.set('mission', String(SPEED_MISSION))
const canvas = document.querySelector('canvas')!
const root = document.getElementById('interface')!

async function fetched(path: string): Promise<Response> {
  const response = await fetch(`${import.meta.env.BASE_URL}${path}`)
  if (!response.ok) throw new Error(`${path}: ${response.status}`)
  return response
}

async function loadProgram(): Promise<Program> {
  const [module, description] = await Promise.all([
    WebAssembly.compileStreaming(fetched('rules/rules.wasm')),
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

async function start() {
  const files = createFiles(name => fetched(`packs/${name}`))
  const game = new Game(await loadProgram(), { readFile: files.read })
  // For comparing with the original, see app/docs/picture.md
  const look = { exact: address.has('exact'), webgl: address.has('webgl') }
  const picture = await createPicture(game, files, canvas, look)
  const interfaces = createInterface(game, files, root, picture.project)
  const camera = new CameraMan(game)
  const test = address.has('speedtest') ? new SpeedTest(game, camera) : undefined
  const controls = test ?? createControls(game, picture, interfaces, camera)
  const sound = createSound(game, files, picture)
  const parts: Part[] = [picture, interfaces, controls, sound]
  if (address.has('state')) parts.push(createState(game))
  if (address.has('numbers')) parts.push(createNumbers())
  const watch = createPerformance(game, { picture, interface: interfaces, controls, sound })
  parts.push(watch)
  if (test) test.begin(watch)
  else showPerformance(watch)
  // For the console, and for the browser runs of the judge
  Object.assign(globalThis, { game, picture, camera })

  const scene = address.get('scene')
  if (scene) {
    const { image, milliseconds } = await loadScene(scene)
    game.restore(image)
    game.milliseconds = milliseconds
    const packs = SCREENS[game.read('interface_state')] ?? [`mission ${game.read('level_number')}`]
    await files.load('core', ...packs)
  } else {
    const mission = Number(address.get('mission') ?? 1)
    await files.load('core', `mission ${mission}`)
    game.boot()
    game.start(mission, 'single')
    test?.open()
  }
  await Promise.all(parts.map(part => part.mission?.()))
  /**
   * A scene stands still, unless `&run` is in the address. `&part=0.4` shows people that far on
   * the way of the last turn, where the original had them in its picture.
   */
  const standing = scene !== null && !address.has('run')
  const still = { tickPart: 1, turnPart: Number(address.get('part') ?? 1) }

  const clock = new Clock()
  let last = performance.now()
  const draw = (now: number) => {
    requestAnimationFrame(draw)
    if (watch.begin(now)) return
    const dt = Math.min(now - last, LONGEST) / 1000
    last = now
    controls.move(dt)
    if (!standing) {
      for (const due of clock.advance(now, () => game.tickLength)) {
        if (due === SHOW_TURN) {
          for (const part of parts) part.turn?.()
          continue
        }
        camera.before()
        game.tick({ turn: due.turn, controls: () => controls.deliver() })
        camera.after()
        for (const part of parts) part.tick?.(due)
      }
    }
    const screen = screenOf(
      { width: innerWidth, height: innerHeight, ratio: devicePixelRatio },
      game.globals.session_flags & NO_PANEL ? { panel: 0 } : {}
    )
    const { tickPart, turnPart } = standing ? still : clock
    const moment: Moment = { dt, tickPart, turnPart, camera: camera.at(tickPart, turnPart), screen }
    for (const part of parts) part.draw?.(moment)
    Reflect.set(globalThis, 'drawn', true)
  }
  requestAnimationFrame(draw)
}

if (address.has('viewer')) {
  showScenes()
} else {
  start().catch((error: unknown) => {
    root.textContent = String(error)
    throw error
  })
}
