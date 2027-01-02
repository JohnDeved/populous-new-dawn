// oxlint-disable-next-line import/no-unassigned-import -- it stops all that comes after it
import './too-old.ts'
import { LONGEST } from '../bridge/clock.ts'
import { showsDemo } from '../bridge/demo.ts'
import { Game, type Program } from '../bridge/game.ts'
import { readImage } from '../bridge/image.ts'
import {
  FINE_LAND,
  GLOBE,
  inMission,
  LEVELS,
  MAIN_MENU,
  MISSIONS,
  MULTIPLAYER,
  PLAYING,
  showsOptions,
  STAR_MAP,
} from '../bridge/situation.ts'
import { careful, complainer } from './careful.ts'
import { CameraMan } from './controls/camera.ts'
import { createControls } from './controls/controls.ts'
import { createNumbers } from './controls/numbers.ts'
import { listen } from './developer/console.ts'
import { createSaveList } from './developer/saves.ts'
import { createCrowd, WIDEST } from './developer/crowd.ts'
import { createMissions } from './developer/missions.ts'
import { createPerformance, showPerformance } from './developer/performance.ts'
import { startOf, unpack, unpackMemory } from './developer/recording.ts'
import { computerOf } from './developer/machine.ts'
import { readMatch, showReplay } from './developer/replay.ts'
import { createReports, reportStart } from './developer/report.ts'
import { SpeedTest } from './developer/speedtest.ts'
import { chosen } from './developer/stations.ts'
import { createState } from './developer/state.ts'
import { loadKept } from './developer/kept.ts'
import { loadWatched, Watch } from './developer/watch.ts'
import { createFiles } from './files/files.ts'
import { createLine, NotLoaded, readAll, readJson } from './files/line.ts'
import { createFlow } from './flow.ts'
import { besideBars, placeFrame, setFrame } from './frame.ts'
import { offer } from './full-screen.ts'
import { createFilms, type Films } from './interface/film/films.ts'
import { skipHint } from './interface/film/hint.ts'
import { createInterface } from './interface/interface.ts'
import { absent } from './late.ts'
import { createMods, dropMods } from './mods/mods.ts'
import { createNotes, RESTARTS } from './notes.ts'
import { addSettings, takeOver } from './own-settings.ts'
import { knows } from './match/line.ts'
import { ghostOf } from './match/ghost.ts'
import { Replay, ROOM } from './match/replay.ts'
import { createRoom } from './match/room.ts'
import type { Controls, Moment, Part } from './parts.ts'
import { Pace } from './picture/pace.ts'
import { Strain } from './picture/strain.ts'
import { createPicture } from './picture/picture.ts'
import { graphicsSettings, PRESETS } from './picture/settings.ts'
import { readEdges, screenOf } from './screen.ts'
import { saveByItself } from './saves/auto.ts'
import { createSaves, Folder } from './saves/saves.ts'
import { openStore } from './saves/store.ts'
import { createSettings, isNewPlayer } from './settings.ts'
import { createSound } from './sound/first.ts'
import { askFirst } from './windows/first/first.ts'
import { askForMod } from './windows/mods/ask.ts'
import { showReport } from './windows/report/report.ts'
import { setPreset } from './windows/settings/presets.ts'
import { createSettingsWindow } from './windows/settings/settings.ts'
import { createCheats } from './windows/cheats/cheats.ts'
import { tellBrowser } from './windows/browser/browser.ts'
import { isSlow } from './windows/browser/slow.ts'
import { createMatchWindow } from './windows/match/match.ts'
import { createWindows } from './windows/place.tsx'
import { createUpdate } from './windows/update/update.ts'

/** Cue of a button. */
const CLICK = 0x6a

const address = new URLSearchParams(location.search)
const reload = () => location.reload()
/** The scenes of the speed test. */
const wished = address.get('speedtest')
const stations = wished === null ? undefined : chosen(wished)
if (stations) address.set('mission', String(stations[0]!.mission))

/**
 * So long the player looks at a picture that stands before he hears why, and before he can report it, in
 * milliseconds.
 */
const [PATIENCE, NO_CARD] = [2000, 30_000]
/** A film of 7.5 seconds that needs this line: bytes per second. On a slower one it would only stand. */
const [LOGO, LOGO_NEEDS] = ['blogo', 480_000]

/** The match that runs hears of errors. */
let failed: ((words: string) => void) | undefined
/** The last lines of the console. */
const lines = listen(words => failed?.(words))
const complain = complainer()
/** Set while a film loads, which needs the line more than what comes later. */
let films: Films | undefined
const line = createLine(
  import.meta.env.BASE_URL,
  () => films?.loads ?? false,
  import.meta.env.VITE_NAMES
)
const update = createUpdate({
  name: import.meta.env.VITE_VERSION,
  time: Number(import.meta.env.VITE_TIME),
  game: import.meta.env.VITE_MATCH,
})
const notes = createNotes(line, update, complain)

async function loadProgram(): Promise<Program> {
  const [module, description] = await Promise.all([
    // Compiling while it comes would need a host that knows its type
    line.fetched('engine/engine.wasm').then(readAll).then(WebAssembly.compile),
    line.fetched('engine/engine.json').then(readJson),
  ])
  return { module, description }
}

/** A moment of the original, saved by tests/original/picture.py. For work on single things. */
async function loadScene(name: string) {
  const { body } = await line.fetched(`reference/${name}.memory`)
  const unpacked = body!.pipeThrough(new DecompressionStream('gzip'))
  return readImage(new Uint8Array(await new Response(unpacked).arrayBuffer()))
}

async function start() {
  if (!('WebAssembly' in globalThis))
    throw new Error(
      'This browser does not run the game here. Look in its security settings, often under JIT, V8 or Lockdown Mode, and allow it for this site'
    )
  const files = createFiles((name, wish) => line.fetched(`packs/${name}`, wish))
  const scene = address.get('scene')
  const watched = address.get('watch')
  const content = watched ? await loadWatched(watched) : undefined
  const kept = address.get('replay')
  const match = kept ? await loadKept(kept) : content && (await readMatch(watched!, content))
  // Another page comes that has the version of that match
  if (kept && !match) return
  const replay = match && new Replay(match, Number(address.get('from')))
  const recording = content && !match ? await unpack(content) : undefined
  /** So many more people, see `createCrowd`. */
  const crowd = Math.max(Math.floor(Number(address.get('crowd'))), 0)
  const isBattle = crowd > 0 && !address.has('levels') && !address.has('missions')
  /** The mission to begin with. Without a number the program starts with its title page. */
  const asked = Number(address.get('mission') ?? (isBattle ? WIDEST : 0))
  const first = recording?.mission ?? (update.comesBack ? 0 : asked)
  /** The campaign goes on from there: the star map comes, and not the mission. */
  const onMap =
    address.has('campaign') &&
    !recording &&
    Number.isInteger(first) &&
    first > 0 &&
    first <= MISSIONS
  // At once. An error comes up where the files are needed
  if (!scene) files.load('core', first && !onMap ? `mission ${first}` : 'menu').catch(() => {})

  const folder = new Folder()
  const program = await notes.lasting(loadProgram)
  const game = new Game(program, {
    readFile: path => folder.files.get(path) ?? files.read(path),
    writeFile: folder.write,
    complain,
  })
  // For comparing with the original, see app/docs/picture.md
  const look = { exact: address.has('exact'), webgl: address.has('webgl'), tell: notes.fail }
  const picture = await createPicture(game, files, document.querySelector('canvas')!, look).catch(
    (error: unknown) => {
      if (document.createElement('canvas').getContext('webgl2')) throw error
      throw new Error('This browser has neither WebGPU nor WebGL 2, or they are switched off')
    }
  )
  const interfaces = createInterface(game, files, picture)
  if (address.has('world')) delete picture.over
  const camera = new CameraMan(game)
  camera.landAt = picture.landAt
  if (address.has('steep')) camera.zoom.tilts = 'steep'
  const test =
    stations &&
    new SpeedTest({
      game,
      camera,
      picture,
      stations,
      boot: () => flow.boot(),
      play: mission => flow.play(mission),
      // Not by way of the settings, which the browser keeps for the player
      dress(preset, own) {
        // On all machines with all pixels, so that two reports can be compared
        const values: Record<string, unknown> = {
          'world resolution': 1,
          ...PRESETS[preset],
          ...own,
        }
        for (const { name, standard, set } of graphicsSettings(picture))
          set(name in values ? values[name] : standard)
      },
      lines,
    })
  const memory = recording?.memory && (await unpackMemory(recording.memory))
  const player = recording && new Watch(game, camera, recording, memory || undefined)
  // Before the controls, which keep the key F to themselves: it can be the first one of a visit
  const sound = createSound(game, files, picture)
  const controls: Controls = test ?? player ?? createControls(game, picture, interfaces, camera)
  const show = (films = createFilms(
    game,
    async name => {
      const packs = new URL(`${import.meta.env.BASE_URL}packs/`, document.baseURI)
      return (await files.film(name)).map(file => new URL(file, packs).href)
    },
    name => name === LOGO && line.speed < LOGO_NEEDS,
    () => skipHint(game)
  ))
  const needed = Object.entries({ picture, interface: interfaces, controls })
  const parts = needed.map(([name, part]) => careful(part, name, complain, true))
  /** While files come it draws alone. */
  const [painter] = parts
  const add = (name: string, part: Part) => void parts.push(careful(part, name, complain))
  add('sound', sound)
  if (address.has('state')) add('state', createState(game))
  if (address.has('numbers')) add('numbers', createNumbers())
  if (crowd && !test && !player) add('crowd', createCrowd(game, crowd))

  const watch = createPerformance(game, { picture, interface: interfaces, controls, sound })
  add('performance', watch)
  if (test) test.begin(watch)

  const windows = createWindows(game, interfaces.art, () => sound.play(CLICK))
  const settings = createSettings()
  takeOver(settings)
  /** It wants to play or test at once. */
  const isProgram = navigator.webdriver || address.has('nowelcome')
  const isNew = isNewPlayer()
  const pace = test ? undefined : new Pace()
  const strain = new Strain(steps => picture.pixelsAt(steps))
  for (const setting of graphicsSettings(picture, pace)) settings.add(setting)
  // For trying the picture: ?set=land detail:ultra,tube:monitor or ?set=Pixel art,world resolution:1
  const wishes = address.get('set') ?? ''
  const wanted: Record<string, unknown> = Object.assign(
    {},
    ...wishes.split(',').map(one => PRESETS[one] ?? Object.fromEntries([one.split(':')]))
  )
  for (const { name, choices, range, set } of settings.all) {
    if (!(name in wanted)) continue
    const known = choices?.find(([choice]) => String(choice) === String(wanted[name]))
    if (choices && !known && !range) continue
    set(known ? known[0] : range ? Number(wanted[name]) : wanted[name] === 'true')
  }
  const forMods = address.get('mods')
  const plain =
    Boolean(scene ?? watched ?? kept) || ['exact', 'speedtest'].some(one => address.has(one))
  /** Code of the room for a match, or `new` for a new one. */
  const link = replay ? ROOM : (address.get('match') ?? '')
  const mods = createMods({
    game,
    files,
    picture,
    interfaces,
    controls,
    sound,
    windows,
    settings,
    fetched: async path => readAll(await line.fetched(path)),
    // What is compared or measured has none, unless the address asks for them
    only: plain && forMods === null ? [] : forMods?.split(','),
    rests: link !== '',
    play: mission => void flow.play(mission),
    ask: (...given) => askForMod(windows, ...given),
    tell: notes.fail,
  })
  notes.mods = () => mods.running
  // It brings what a saved game has for the others
  parts.unshift(careful(mods.part, 'mods', complain))
  const measure = test ? () => {} : showPerformance(watch, on => settings.set('performance', on))
  /** What the player's fingers press, 1 for the usual size. */
  let finger = 1
  /** The control panel is as much wider as the window is. */
  let wide = false
  add(
    'settings',
    addSettings({
      game,
      settings,
      controls,
      sound,
      measure,
      size(of) {
        finger = of
        document.documentElement.style.setProperty('--finger', String(of))
      },
      shape(old) {
        // It is the same on all machines
        if (!test) setFrame(old)
      },
      widen: of => void (wide = of && !test),
      steady: Boolean(test ?? player),
    })
  )
  // Nor can a report play a crowd again: it has no place for all of its people
  const isGame = !scene && !test && !player && !crowd
  /** The last picture, for one that is drawn once more. */
  let shown: Moment | undefined
  const reports = createReports({
    game,
    settings,
    isGame,
    files: folder.files,
    row: interfaces.ownRow,
    draw() {
      if (!shown || !picture.works) return undefined
      picture.draw!({ ...shown, dt: 0 })
      return picture.inside()?.renderer.domElement
    },
    machine: () => watch.machine,
    match: () => room.match,
    lines,
    mods,
    show: (...given) => showReport(windows, ...given),
  })
  add('reports', reports)
  const page = createSettingsWindow({
    game,
    windows,
    settings,
    presets: PRESETS,
    controls,
    mods,
    tell: notes.fail,
    onReport: reports.open,
  })
  add('settings window', page)
  if (address.has('performance')) measure(true)
  const room = createRoom({
    game,
    files,
    settings,
    sound,
    play: setUp => void flow.change(async () => (await flow.boot(), await setUp())),
    menu: () => void flow.title(MULTIPLAYER),
    rest: () => mods.rest(true),
    reach: update.reach,
    updateFor: update.inRoom,
    stands: () => flow.ready && picture.isSettled,
    look: () => camera.look,
    opens: () => camera.opens,
    computer: computerOf(picture, isSlow),
    ...(replay && { now: replay.now, line: replay.line(() => room), isReplay: true }),
  })
  if (replay)
    showReplay(replay, seat => {
      picture.ghost =
        seat === undefined
          ? undefined
          : ghostOf(program, files, replay.file, seat, () => room.match)
      return Boolean(picture.ghost)
    })
  add('room', room)
  failed = room.failed
  add(
    'match window',
    createMatchWindow({ game, windows, room, link, settings, mods, controls, picture, sound })
  )
  // For trying the sky of 2D-HD and the cheats of the original
  if (address.has('cheats') && !test && !player && !look.exact)
    add('cheats', createCheats({ game, windows, settings, picture }))

  function prepare() {
    if (address.get('tile') === '16') game.globals.level_flags_2 &= ~FINE_LAND
    test?.open()
    player?.begin()
  }
  /** Out of a match it leads to the room, as every way does. */
  const menu = [
    'Menu',
    () => {
      const isOn = room.state === 'loads' || room.state === 'plays'
      void flow.title(isOn ? MULTIPLAYER : undefined)
    },
  ] as const
  // A program that drives the page only sees it with ?browser
  const tells =
    address.has('browser') || !(plain || isProgram)
      ? tellBrowser(windows, address.get('browser'), complain)
      : undefined
  const flow = createFlow({
    game,
    files,
    parts,
    controls,
    camera,
    leaves: room.stop,
    prepare,
    around: {
      files: mods.around.files,
      async run() {
        await mods.around.run()
        await tells?.()
      },
    },
    fail(error, key) {
      // Without a file the game only waits
      if (!key || error instanceof NotLoaded) {
        if (!error) reports.goOn()
        return notes.fail(error, key)
      }
      reports.stop(error, [['Try again', flow.retry], menu])
    },
    rescue(error) {
      if (room.match) {
        // The seat is his for five minutes
        reports.stop(error, [['Join again', reload], menu])
        return reload
      }
      const back = saves.back()
      reports.stop(error, back ? [['Go on from the last save', flow.retry], menu] : [menu])
      return back ?? (() => void flow.title())
    },
  })
  notes.press = () => {
    if (reports.stopped) return
    if (!flow.ready) flow.retry()
    else if (picture.works) notes.fail()
    else picture.renew()
  }
  if (address.has('missions')) createMissions(mission => void flow.play(mission))
  const saves = createSaves({
    game,
    files,
    folder,
    store: openStore(),
    // With ?missions a save can be the first thing
    change: setUp => flow.change(async () => (await flow.boot(), setUp())),
    ready: () => flow.ready,
    tell: notes.fail,
    mods,
  })
  if (isGame) add('automatic save', saveByItself(game, saves))
  // Only a build has a release.json
  const watches = Boolean(import.meta.env.VITE_NAMES) && isGame && !look.exact
  update.join(
    {
      game,
      saves,
      art: interfaces.art,
      isCalm: () => flow.ready && !show.playing && room.state === 'none',
      waits: () => room.state === 'waits',
      updates: room.updates,
      menu: () => flow.title(MAIN_MENU),
    },
    watches
  )
  if (address.has('missions') || address.has('saves')) createSaveList(saves)

  /** `&part=0.4` shows people that far on the way of the last turn, as in the original's picture. */
  const still = { tickPart: 1, turnPart: Number(address.get('part') ?? 1) }
  /** A scene stands still, unless `&run` is in the address. */
  const standing = scene !== null && !address.has('run')

  const showScene = (name: string) =>
    flow.change(async () => {
      const { image, milliseconds } = await loadScene(name)
      if (mods.wanted) await files.load('core')
      await mods.around.files()
      game.restore(image)
      game.milliseconds = milliseconds
      await mods.around.run()
      const { interface_state: on } = game.globals
      if (on === STAR_MAP) game.engine.call('draw_star_map')
      if (on !== PLAYING) return
      // The original takes the next step of the globe, or of splashes and wobble, while it draws
      game.engine.call(game.globals.draw_mode === GLOBE ? 'draw_globe' : 'draw_land')
      const { demo_number, level_number } = game.globals
      await files.load('core', showsDemo(game) ? `demo ${demo_number}` : `mission ${level_number}`)
    })

  const edges = readEdges()
  let last = performance.now()
  /** Of the game, in milliseconds. It stands still while another window is in front. */
  let time = 0
  /** Since when nothing can be drawn, and whether the player knows. */
  let [lost, told] = [0, false]
  /** Without a picture nobody can play, so the game waits until there is one. */
  function isSeen(now: number): boolean {
    if (picture.works) {
      if (told) {
        notes.tell()
        reports.goOn()
      }
      ;[lost, told] = [0, false]
      return true
    }
    lost ||= now
    if (told && now - lost > NO_CARD && !reports.stopped)
      reports.stop(
        new Error('The graphics card does not answer'),
        [
          ['Try again', picture.renew],
          ['Load the page again', reload],
        ],
        true
      )
    if (now - lost < PATIENCE || told) return false
    told = true
    // The page may have to be loaded again
    if (isGame) void saves.auto()
    notes.tell(
      `The graphics card does not answer. The game waits for it, and tries again by itself.${notes.hint()}`
    )
    return false
  }
  function draw(now: number) {
    if (test?.stands || watch.begin(now)) return
    // The original stands still while it shows one
    if (show.playing) return show.waits ? undefined : notes.begun()
    if (picture.changes && !flow.loads) {
      last = now
      return notes.cover()
    }
    const dt = controls.away ? 0 : Math.min(Math.max(now - last, 0), LONGEST) / 1000
    last = now
    time += dt * 1000 * (replay?.speed ?? 1)
    if (flow.ready && isSeen(now) && !picture.dresses && !standing) {
      controls.move(dt)
      flow.run(room.time(time))
    }
    if (!flow.ready && !flow.loads) return
    const frame = placeFrame()
    const window = {
      width: frame.width,
      height: frame.height,
      ratio: devicePixelRatio,
      edges: besideBars(edges()),
      fingers: controls.fingers,
      finger,
      wide,
      full: offer(),
      talks: room.state === 'plays' && !room.watches,
    }
    const playing = inMission(game)
    const { tickPart, turnPart } = standing ? still : flow.clock
    const guide = room.guide(turnPart)
    camera.follow(guide?.look, guide?.seat)
    const view = camera.at(tickPart, turnPart)
    const { seen, hd } = picture.looks
    camera.isFree = hd !== 'off' && !look.exact && !camera.isOriginal
    const screen = screenOf(window, {
      // The other screens are always as large as they can be, as in the original
      ...(playing && {
        seen: camera.isFree ? seen : camera.widen(seen, frame.height / frame.width),
      }),
      ...((!playing || !game.showsPanel) && { panel: 0 }),
    })
    if (playing && camera.isFree) camera.free(dt, screen)
    else if (playing && hd !== 'off' && !look.exact) camera.bend()
    const { loads } = flow
    const moment: Moment = { dt, tickPart, turnPart, camera: view, screen, loads }
    if (loads) return painter!.draw!(moment)
    shown = moment
    player?.show(picture, interfaces, moment)
    for (const part of parts) part.draw?.(moment)
    notes.begun()
    Reflect.set(globalThis, 'drawn', true)
  }
  /** Milliseconds of the processor for the last picture. */
  let work = 0
  function loop(now: number) {
    requestAnimationFrame(loop)
    if (pace?.rests(now)) return
    if (flow.loads || !inMission(game) || !picture.canEase) strain.rest(now)
    else if (pace) strain.look(now, pace.usual, work, picture.card)
    picture.eased = strain.steps
    const begun = performance.now()
    picture.card.begin()
    try {
      draw(now)
    } catch (error) {
      complain(error, 'page')
    }
    picture.card.end()
    work = performance.now() - begun
  }
  notes.waits = () =>
    show.playing
      ? show.waits
      : flow.loads ||
        picture.dresses ||
        // The page of the settings, and what the player chooses there
        (absent.size > 0 && showsOptions(game))

  /** The questions for a new player. Whatever fails here, the game comes and says what is wrong. */
  async function welcome() {
    try {
      // The letters, and the wall of the menus
      await Promise.all([flow.boot(), files.load('menu')])
      const choice = await askFirst(windows, interfaces.art, notes.begun)
      if (!choice) return
      setPreset(settings, PRESETS, choice.modern ? '2D-HD' : 'Original')
      settings.set('improved', choice.improved)
      // So that something is kept, even if both are the standard
      settings.set('welcomed', true)
    } catch (error) {
      complain(error, 'first choice')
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
    films: show,
    settings,
    room,
    flow,
    play,
    restart,
    saves,
    mods,
    reports,
  }
  Object.assign(globalThis, forConsole)
  dropMods(mods, notes.fail)
  requestAnimationFrame(loop)
  if (address.has('parts'))
    void import('./windows/parts/viewer.tsx').then(({ showParts }) => showParts(windows))
  // Before whatever he came to play, such as a mission or the match of a friend, but not when he comes back into a
  // match. ?welcome asks once more
  const asks = address.has('welcome') || (isNew && !plain && !isProgram && !knows(link))
  if (asks && !update.comesBack) await welcome()
  if (scene) await showScene(scene)
  else if (test) await test.run()
  else if (update.comesBack) await update.comeBack()
  else if (link) await flow.title(MULTIPLAYER)
  else if (onMap) await flow.campaign(first)
  else if (first) await play(first, recording && startOf(recording))
  // With the row of missions the first click there starts something
  else if (address.has('missions')) notes.begun()
  else await flow.title(address.has('levels') ? LEVELS : undefined)
}

if (address.has('viewer')) {
  notes.begun()
  void import('./developer/scenes.tsx').then(viewer => viewer.showScenes())
} else
  start().catch((error: unknown) => {
    notes.fail(error, RESTARTS)
    // Without a line, or in a browser that cannot run it or draw, there is nothing to repair
    const canRun =
      'WebAssembly' in globalThis && document.createElement('canvas').getContext('webgl2')
    if (error instanceof NotLoaded || !canRun) return
    reportStart(error, lines)
  })
