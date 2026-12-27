import { LONGEST } from '../game/clock.ts'
import { showsDemo } from '../game/demo.ts'
import { Game, type Program } from '../game/game.ts'
import { readImage } from '../game/image.ts'
import { FINE_LAND, GLOBE, inMission, PLAYING, STAR_MAP } from '../game/situation.ts'
import { CameraMan } from './controls/camera.ts'
import { createControls } from './controls/controls.ts'
import { createNumbers } from './controls/numbers.ts'
import { createSaveList } from './developer/saves.ts'
import { createMissions } from './developer/missions.ts'
import { createPerformance, showPerformance } from './developer/performance.ts'
import { createRecorder } from './developer/record.ts'
import { SPEED_MISSION, SpeedTest } from './developer/speedtest.ts'
import { createState } from './developer/state.ts'
import { loadRecording, Watch } from './developer/watch.ts'
import { createFiles } from './files/files.ts'
import { createFlow } from './flow.ts'
import { offer } from './full-screen.ts'
import { createFilms } from './interface/film/films.ts'
import { createInterface } from './interface/interface.ts'
import { createMods, dropMods } from './mods/mods.ts'
import { addSettings, takeOver } from './own-settings.ts'
import type { Controls, Moment, Part } from './parts.ts'
import { createPicture } from './picture/picture.ts'
import { graphicsSettings, PRESETS } from './picture/settings.ts'
import { readEdges, screenOf } from './screen.ts'
import { saveByItself } from './saves/auto.ts'
import { createSaves, Folder } from './saves/saves.ts'
import { openStore } from './saves/store.ts'
import { createSettings } from './settings.ts'
import { createSound } from './sound/first.ts'
import { askForMod } from './windows/mods/ask.ts'
import { createSettingsWindow } from './windows/settings/settings.ts'
import { createWindows } from './windows/windows.ts'

/** Cue of a button. */
const CLICK = 0x6a

const address = new URLSearchParams(location.search)
if (address.has('speedtest')) address.set('mission', String(SPEED_MISSION))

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

const say = (text: string) => void (message.textContent = text)
/** Says what does not work. Without an error all is well again. */
function fail(error?: unknown, mods: readonly string[] = []): void {
  const text = error instanceof Error ? error.message : String(error ?? '')
  say(mods.length && error ? `${text} (Mods: ${mods}. ?mods=off starts without them)` : text)
  if (error) console.error(error)
}

async function start() {
  const files = createFiles(name => fetched(`packs/${name}`))
  const scene = address.get('scene')
  const watched = address.get('watch')
  const recording = watched ? await loadRecording(watched) : undefined
  /** The mission to begin with. Without a number the program starts with its title page. */
  const first =
    recording?.mission ?? Number(address.get('mission') ?? (address.has('record') ? 1 : 0))
  // All at once. An error comes up where the files are needed
  if (!scene) files.load('core', first ? `mission ${first}` : 'menu').catch(() => {})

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
  const interfaces = createInterface(game, files, picture)
  if (address.has('world')) delete picture.over
  const camera = new CameraMan(game)
  const test = address.has('speedtest') ? new SpeedTest(game, camera) : undefined
  const player = recording && new Watch(game, camera, recording)
  // Before the controls, which keep the key F to themselves: it can be the first one of a visit
  const sound = createSound(game, files, picture)
  const controls: Controls = test ?? player ?? createControls(game, picture, interfaces, camera)
  const films = createFilms(game, async name => {
    const packs = new URL(`${import.meta.env.BASE_URL}packs/`, document.baseURI)
    return (await files.film(name)).map(file => new URL(file, packs).href)
  })
  const parts: Part[] = [picture, interfaces, controls, sound]
  if (address.has('state')) parts.push(createState(game))
  if (address.has('numbers')) parts.push(createNumbers())

  if (address.has('record') && !scene) parts.push(createRecorder(game))
  const watch = createPerformance(game, { picture, interface: interfaces, controls, sound })
  parts.push(watch)
  if (test) test.begin(watch)

  const windows = createWindows(game, interfaces.art, () => sound.play(CLICK))
  const settings = createSettings()
  takeOver(settings)
  for (const setting of graphicsSettings(picture)) settings.add(setting)
  // For trying the picture: ?set=land detail:ultra,tube:monitor or ?set=Pixel art
  const wishes = address.get('set') ?? ''
  const wanted = PRESETS[wishes] ?? Object.fromEntries(wishes.split(',').map(one => one.split(':')))
  for (const { name, choices, range, set } of settings.all) {
    if (!(name in wanted)) continue
    const known = choices?.find(([choice]) => String(choice) === String(wanted[name]))
    set(known ? known[0] : range ? Number(wanted[name]) : wanted[name] === 'true')
  }
  const forMods = address.get('mods')
  const plain =
    Boolean(scene ?? watched) || ['record', 'exact', 'speedtest'].some(one => address.has(one))
  const mods = createMods({
    game,
    files,
    picture,
    interfaces,
    controls,
    sound,
    windows,
    settings,
    fetched,
    // What is compared or measured has none, unless the address asks for them
    only: forMods === null ? (plain ? [] : undefined) : forMods.split(','),
    play: mission => void flow.play(mission),
    ask: (...given) => askForMod(windows, ...given),
    tell: say,
  })
  parts.unshift(mods.part)
  const measure = test ? () => {} : showPerformance(watch, on => settings.set('performance', on))
  /** What the player's fingers press, 1 for the usual size. */
  let finger = 1
  parts.push(
    addSettings({
      game,
      settings,
      controls,
      sound,
      measure,
      size: of => void (finger = of),
      steady: Boolean(test ?? player),
    }),
    createSettingsWindow({ game, windows, settings, presets: PRESETS, controls, mods })
  )
  if (address.has('performance')) measure(true)

  function prepare() {
    if (address.get('tile') === '16') game.globals.level_flags_2 &= ~FINE_LAND
    test?.open()
    player?.begin()
  }
  const flow = createFlow({
    game,
    files,
    parts,
    controls,
    camera,
    prepare,
    around: mods.around,
    fail: error => fail(error, mods.running),
  })
  const press = () => (flow.ready ? fail() : flow.retry())
  for (const name of ['keydown', 'pointerdown']) addEventListener(name, press)
  if (address.has('missions')) createMissions(mission => void flow.play(mission))
  const saves = createSaves({
    game,
    files,
    folder,
    store: openStore(),
    // With ?missions a save can be the first thing
    change: setUp => flow.change(async () => (await flow.boot(), setUp())),
    ready: () => flow.ready,
    tell: fail,
    mods,
  })
  if (!scene && !test && !player) parts.push(saveByItself(game, saves))
  if (address.has('missions') || address.has('saves')) createSaveList(saves)

  /** `&part=0.4` shows people that far on the way of the last turn, as in the original's picture. */
  const still = { tickPart: 1, turnPart: Number(address.get('part') ?? 1) }
  /** A scene stands still, unless `&run` is in the address. */
  const standing = scene !== null && !address.has('run')

  const show = (name: string) =>
    flow.change(async () => {
      const { image, milliseconds } = await loadScene(name)
      if (mods.wanted) await files.load('core')
      await mods.around.files()
      game.restore(image)
      game.milliseconds = milliseconds
      await mods.around.run()
      const { interface_state: on } = game.globals
      if (on === STAR_MAP) game.rules.call('draw_star_map')
      if (on !== PLAYING) return
      // The original takes the next step of the globe, or of splashes and wobble, while it draws
      game.rules.call(game.globals.draw_mode === GLOBE ? 'draw_globe' : 'draw_land')
      const { demo_number, level_number } = game.globals
      await files.load('core', showsDemo(game) ? `demo ${demo_number}` : `mission ${level_number}`)
    })

  const edges = readEdges()
  let last = performance.now()
  /** Of the game, in milliseconds. It stands still while another window is in front. */
  let time = 0
  function draw(now: number) {
    if (watch.begin(now)) return
    // The original stands still while it shows one
    if (films.playing) return
    const dt = controls.away ? 0 : Math.min(Math.max(now - last, 0), LONGEST) / 1000
    last = now
    time += dt * 1000
    if (flow.ready && !standing) {
      controls.move(dt)
      flow.run(time)
    }
    if (!flow.ready && !flow.loads) return
    const window = {
      width: innerWidth,
      height: innerHeight,
      ratio: devicePixelRatio,
      edges: edges(),
      fingers: controls.fingers,
      finger,
      full: offer(),
    }
    const playing = inMission(game)
    const screen = screenOf(window, {
      // The other screens are always as large as they can be, as in the original
      ...(playing && { seen: picture.looks.seen }),
      ...((!playing || !game.showsPanel) && { panel: 0 }),
    })
    const { tickPart, turnPart } = standing ? still : flow.clock
    const shown = camera.at(tickPart, turnPart)
    const { loads } = flow
    const moment: Moment = { dt, tickPart, turnPart, camera: shown, screen, loads }
    if (loads) return picture.draw!(moment)
    player?.show(picture, interfaces, moment)
    for (const part of parts) part.draw?.(moment)
    Reflect.set(globalThis, 'drawn', true)
  }
  function loop(now: number) {
    requestAnimationFrame(loop)
    try {
      draw(now)
    } catch (error) {
      flow.stop(error)
    }
  }

  // For the console, and for the browser runs of the judge
  const { play, restart } = flow
  const forConsole = {
    game,
    picture,
    sound,
    interfaces,
    camera,
    windows,
    films,
    settings,
    flow,
    play,
    restart,
    saves,
    mods,
  }
  Object.assign(globalThis, forConsole)
  dropMods(mods, fail)
  requestAnimationFrame(loop)
  if (address.has('parts'))
    void import('./windows/parts/viewer.tsx').then(({ showParts }) => showParts(windows))
  if (scene) await show(scene)
  else if (first) await play(first, recording?.start)
  // With the row of missions the first click there starts something
  else if (!address.has('missions')) await flow.title(address.has('levels'))
}

if (address.has('viewer')) void import('./developer/scenes.tsx').then(viewer => viewer.showScenes())
else start().catch(fail)
