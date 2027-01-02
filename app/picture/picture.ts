import {
  OrthographicCamera,
  Color,
  GPUTimer,
  LinearSRGBColorSpace,
  NoToneMapping,
  Scene,
  WebGPURenderer,
} from 'three/webgpu'
import type { Game } from '../../bridge/game.ts'
import { PLAYING, STAR_MAP } from '../../bridge/situation.ts'
import { late, NotLoaded } from '../late.ts'
import type { Files, Inside, Looks, Moment, Picture, Screen, Sky, Smooth } from '../parts.ts'
import { Banks } from './banks.ts'
import { CardTime } from './card.ts'
import { Colours } from './colours.ts'
import { Disc } from './disc.ts'
import { originalPart } from '../../bridge/drawn-land.ts'
import { Final, smaaFile } from './final.ts'
import { Footprints } from './footprints.ts'
import { globe } from './globe.ts'
import { Ground } from './ground.ts'
import { Look } from './heard.ts'
import { land } from './land.ts'
import { describe, sharpnessFor, STANDARD, styleOf } from './looks.ts'
import { map } from './map.ts'
import { models } from './models.ts'
import { objects, Things } from './objects.ts'
import { Over } from './over.ts'
import { Own } from './own.ts'
import { overlays } from './overlays.ts'
import { planet } from './planet.ts'
import { Pointer } from './pick.ts'
import { Records } from './records.ts'
import { finerFile, Relief } from './relief.ts'
import { shadows } from './shadows.ts'
import { sky } from './sky.ts'
import { sorted, Sorted } from './sorted.ts'
import { space } from './space.ts'
import { spells } from './spells.ts'
import { sprites } from './sprites.ts'
import { type Layer, ON_GLOBE, ON_GROUND, ON_PANEL, ON_WORLD, OVER, type Stage } from './stage.ts'
import { throughGlass } from './tube.ts'
import { landAt, ramp, View } from './view.ts'
import { walkers, Walkers } from './walkers.ts'

/**
 * The order in which the layers prepare a picture. PASS says who is painted first. Between
 * `objects` and `sorted` each can add to the sorted list.
 */
const NAMED = {
  objects,
  sky,
  land,
  sprites,
  models,
  shadows,
  spells,
  overlays,
  sorted,
  walkers,
  planet,
  globe,
  map,
  space,
}
const LAYERS = Object.values(NAMED)

/** These also draw in the world view, all others only on the ground. */
const EVERYWHERE: readonly unknown[] = [objects, sky, globe, map]

/**
 * What draws on a screen without a world, by `interface_state`: 7 the menus, 10 the star map, 12
 * the credits. Such a layer is also in NAMED, and has `screen` in place of `mission`. Its meshes are
 * only on this screen with `layers.set(interface_state)`.
 */
const ON_SCREEN: Record<number, readonly unknown[]> = { [STAR_MAP]: [space] }

/**
 * From so many pixels per CSS pixel on nobody sees the steps of an edge, and smoothing costs a phone
 * the most. WebGPU knows only four samples or none.
 */
const FINE = 2.5
/** A world with so many more pixels than the window needs no smoothing, and its samples would be many. */
const MANY = 1.5

/** Milliseconds to the next try to get the card back, twice as long each time. */
const [AGAIN, LONGEST] = [1000, 30_000]
/** After so many pictures that could not be drawn all is made anew, as if the card were lost. */
const MANY_FAILURES = 60

/** Room for the pictures of a large battle, because the card's buffer grows anew. */
const BATTLE = 8192

/** So many octaves farther than in the normal view the eye leaves the sounds of the land. */
const LEAVES = [1, 1.7] as const

/** The round map stands here in the original. */
const MAP_AT = { x: 0, y: 0, width: 100, height: 96 }

/** The layers over another screen, and over the world without and with the control panel. */
const [ALONE, IN_MISSION, WITH_PANEL] = [[OVER], [ON_WORLD, OVER], [ON_WORLD, ON_PANEL, OVER]]

/** The files of 2D-HD, once they were needed. */
const hdFile = late(async () => {
  const file = await import('./hd/hd.ts')
  await Promise.all([file.picturesFile(), file.rowsFile(), finerFile()])
  return file
})
/** What needs a file before the picture can have it, and which one. */
const FILES: [
  name: keyof Looks,
  fileOf: (looks: Partial<Looks>) => false | (() => Promise<unknown>),
][] = [
  ['hd', ({ hd = 'off' }) => hd !== 'off' && hdFile],
  ['smooth', one => one.smooth === 'smaa' && smaaFile],
  ['land', one => one.land === 'ultra' && finerFile],
  ['models', one => one.models === 'ultra' && finerFile],
]

/** So long WebGPU has to begin, and a page to draw, in milliseconds. */
const [BEGINS, UNSEEN] = [10_000, 250]

/** Everything drawn with Three.js. `tell` hears that the file of a look does not come. */
export async function createPicture(
  game: Game,
  files: Files,
  canvas: HTMLCanvasElement,
  { exact = false, webgl = false, tell = (_error: NotLoaded) => {} } = {}
): Promise<Picture> {
  /** Only its layers count, see `ON_GLOBE`. The shaders place everything themselves. */
  const camera = new OrthographicCamera()
  camera.matrixWorldAutoUpdate = false
  const empty = new Color()
  /** Only here, so they outlive a lost card. */
  const footprints = new Footprints(game)
  let stage: Stage | undefined
  let layers: Layer[] = []
  let inside: Inside | undefined
  /** What the layers were told last, for the case that the card is lost. */
  let begin: (() => Promise<void>) | undefined
  let pointer: Pointer | undefined
  let over: Over | undefined
  let final: Final | undefined
  /** See `Picture.eased`. */
  let eased = 0
  const cardTime = new CardTime()
  /** What the picture has. The files for it are there, and it changes only at the beginning of a step of `work`. */
  const looks: Looks = { ...STANDARD }
  /** What the player wants, also while its files are on their way or do not come. The words of the settings come from it. */
  const chosen: Looks = { ...STANDARD }
  /** What of it the picture is to get. What he chooses at once stays together, and each waits for its files. */
  const waiting = new Map<Partial<Looks>, Promise<void>>()
  /** He is still choosing. */
  let latest: Partial<Looks> | undefined
  /** The files are there. The next step takes it. */
  let ready: Partial<Looks> = {}
  /** The files did not come. The next mission asks once more. */
  let missed: Partial<Looks> = {}
  /** Over with the next choice, or when the card is lost. */
  let news = Promise.withResolvers<void>()
  const wishes: Sky = { hour: 9, runs: true, minutes: 10, wind: 1 }
  const mods = new Own()
  /** The moment for what has another number of pixels than the window. */
  const resized = { screen: {} } as Moment
  let style = ''

  function offers(smooth: Smooth): boolean {
    if (smooth !== 'msaa2' && smooth !== 'msaa8') return true
    const { gl } = (stage?.renderer.backend ?? {}) as { gl?: WebGL2RenderingContext }
    return !!gl && gl.getParameter(gl.MAX_SAMPLES) >= (smooth === 'msaa2' ? 2 : 8)
  }
  const autoSharpness = (of: Looks, steps = 0) =>
    sharpnessFor(of, canvas.width, canvas.height, steps)
  const sharpnessNow = (of = looks) => {
    if (of.sharpness !== 'auto') return of.sharpness
    // Who chooses the dearest edges has a card for them, and a world larger than the window has other shaders
    return autoSharpness(of, of.smooth === 'ssaa' ? 0 : eased)
  }
  const automatic = (of = looks) =>
    devicePixelRatio < FINE && sharpnessNow(of) < MANY && of.hd !== 'low' ? 'msaa4' : 'off'
  function smoothNow(): Exclude<Smooth, 'automatic'> {
    if (exact) return 'off'
    const { smooth } = looks
    if (smooth === 'automatic') return automatic()
    return offers(smooth) ? smooth : 'msaa4'
  }
  let smooth = smoothNow()
  /** The card draws into the window and smooths it by itself. That cannot change later. */
  const styleNow = () => `${styleOf(looks)} ${mods.edition} ${hidesNow()}`
  /** 2D-HD has other shaders in a mission that hides what nobody has seen. */
  const hidesNow = () => Boolean(stage?.hd && stage.ground.fog)
  const isPlain = () => Final.isPlain(looks, smooth, mods)
  const wanted = () => isPlain() && smooth === 'msaa4'
  let built = false
  /** Layers of the camera whose shaders are there. */
  const prepared = new Set<number>()
  /** The card is gone, or the edges are to look different. */
  let stale = false
  /** Pictures that could not be drawn, one after the other. A new beginning alone does not end them. */
  let failures = 0
  /** The next try to get the card back, and how long the one after it waits. */
  let again: ReturnType<typeof setTimeout> | undefined
  let wait = AGAIN
  /** Some layers have light already and others not, or shaders are missing. The last picture stays. */
  let halfDressed = false
  /** Another look is being made, and it takes a while. The page covers that. */
  let changes = false

  function wake() {
    news.resolve()
    news = Promise.withResolvers()
  }

  /**
   * The files of a look can take a minute after a release. The game goes on as it was until they are there, or until the
   * player chooses something else in place of what needs them.
   */
  async function ask(group: Partial<Looks>) {
    // A whole look is chosen as one thing after the other
    await Promise.resolve()
    latest = undefined
    const arrive = FILES.map(async ([name, fileOf]) => {
      for (let file; (file = fileOf(group));)
        try {
          if (await Promise.race([file().then(() => true), news.promise])) return
        } catch (error) {
          if (!fileOf(group)) return
          missed = { ...missed, [name]: group[name] }
          delete group[name]
          if (error instanceof NotLoaded) tell(error)
          else game.complain(error, 'picture')
        }
    })
    await Promise.all(arrive)
    waiting.delete(group)
    Object.assign(ready, group)
    void next(put).catch((error: unknown) => game.complain(error, 'picture'))
  }

  /** The picture gets what is ready. True if the edges are smoothed in another way. */
  async function take(): Promise<boolean> {
    Object.assign(looks, ready)
    ready = {}
    const before = smooth
    // Browsers also change it when the player zooms
    smooth = smoothNow()
    await final?.restyle(smooth)
    return smooth !== before
  }

  /** A mission waits for all that is on its way, and asks once more for what has not come. */
  async function gather() {
    const asked = missed
    missed = {}
    if (Object.keys(asked).length) picture.change(asked)
    try {
      while (waiting.size) {
        halfDressed = true
        if (stale) await rebuild()
        else await Promise.race([...waiting.values(), news.promise])
      }
    } finally {
      halfDressed = false
    }
  }

  function make(forceWebGL: boolean) {
    const renderer = new WebGPURenderer({
      canvas,
      antialias: built,
      // Nothing of the page shows through, so the browser need not blend it
      alpha: false,
      forceWebGL,
      // Or a laptop with two cards takes the slow one
      powerPreference: 'high-performance',
    })
    // Raw numbers of the palette all the way, see colours.ts
    renderer.outputColorSpace = LinearSRGBColorSpace
    renderer.toneMapping = NoToneMapping
    renderer.setPixelRatio(1)
    renderer.onDeviceLost = renew
    return renderer
  }

  async function build() {
    built = wanted()
    halfDressed = false
    prepared.clear()
    style = `${styleOf(STANDARD)} ${mods.edition} false`
    let renderer = make(webgl)
    // A browser can leave the question for a card without any answer. Then the player would wait for ever
    const begins = renderer.init().then(() => true)
    const waited = new Promise<false>(done => setTimeout(() => done(false), BEGINS))
    if (!(await (webgl ? begins : Promise.race([begins, waited])))) {
      begins.catch(() => {})
      renderer.onDeviceLost = () => {}
      // Nor is it asked again, each time that all is built anew
      webgl = true
      renderer = make(webgl)
      await renderer.init()
    }
    // Nobody has to work out matrices for each picture
    const scene = new Scene()
    scene.matrixWorldAutoUpdate = false
    final = new Final(renderer, scene, camera, looks, mods)
    await final.restyle(smooth)
    // From here on without a pause, or a picture is drawn before anything is loaded
    const colours = new Colours(game, files)
    const banks = new Banks(game, files, colours, exact, mods.tiles)
    const things = new Things(game, exact ? originalPart(game) : undefined)
    stage = {
      game,
      files,
      renderer,
      scene,
      exact,
      looks,
      sky: wishes,
      view: new View(exact),
      disc: new Disc(exact),
      mapAt: MAP_AT,
      colours,
      ground: new Ground(game, files),
      footprints,
      relief: new Relief(renderer),
      banks,
      things,
      records: new Records(game, banks, things, exact),
      sorted: new Sorted(banks, BATTLE),
      walkers: exact ? undefined : new Walkers(),
      mods,
    }
    const made = stage
    layers = [...LAYERS.map(layer => layer(made)), mods]
    mods.open(made)
    const named = Object.fromEntries(Object.keys(NAMED).map((name, i) => [name, layers[i]!]))
    inside = { renderer, timer: new GPUTimer(renderer), layers: named, stage: made }
    pointer = new Pointer(made)
    over = new Over(made)
  }

  /**
   * The card took everything away, for example after sleep, or the edges change. A lost canvas
   * never comes back.
   */
  async function rebuild() {
    if (!stale) return
    clearTimeout(again)
    // It may refuse, being gone already
    void stage?.renderer.dispose().catch(() => {})
    stage = undefined
    const fresh = canvas.cloneNode() as HTMLCanvasElement
    canvas.replaceWith(fresh)
    canvas = fresh
    // The card can go once more meanwhile
    stale = false
    try {
      await build()
      await begin?.()
    } catch (error) {
      renewLater()
      throw new Error('The graphics card does not answer', { cause: error })
    }
  }

  /** The system may need a while, for example for a new driver. */
  function renewLater() {
    stale = true
    clearTimeout(again)
    again = setTimeout(renew, wait)
    wait = Math.min(2 * wait, LONGEST)
  }

  /** Rebuilding and bringing in a mission wait for each other. */
  let work = Promise.resolve()
  let jobs = 0
  function next(step: () => Promise<void>): Promise<void> {
    jobs++
    const done = work.then(step)
    work = done.catch(() => {}).finally(() => void jobs--)
    return done
  }

  function renew(): Promise<void> {
    stale = true
    wake()
    return next(rebuild).catch((error: unknown) => game.complain(error, 'picture'))
  }

  async function mission() {
    if (!stage) return
    const { colours, ground } = stage
    halfDressed = looks.hd !== 'off'
    try {
      // First, so that the land is painted once
      await dressHd(stage, true)
      colours.mission()
      if (stage.hd) await stage.hd.mission()
      ground.mission(picture.wholeFeet && !exact, Boolean(stage.hd))
      await Promise.all(layers.map(layer => layer.mission?.()))
      await dress(stage)
      await prepare([ON_GROUND, ON_GLOBE], WITH_PANEL)
    } finally {
      halfDressed = false
    }
  }

  /** The player has changed the picture, and all files for it are there. */
  async function put() {
    const edges = await take()
    // What the window itself does can only be chosen when it is made. 2D-HD would pay for samples there
    // that it does not need
    const isAnew = (isPlain() || looks.hd !== 'off') && built !== wanted()
    if (!isAnew && !(prepared.has(ON_GROUND) && (edges || styleNow() !== style))) return
    // The shaders of 2D-HD and a new canvas take a while, and the page stands still for a part of it
    changes = isAnew || looks.hd !== 'off' || Boolean(stage?.hd)
    try {
      if (changes) await painted()
      if (!isAnew) return await redress()
      stale = true
      await rebuild()
    } finally {
      changes = false
    }
  }

  async function redress() {
    // 2D-HD has many shaders. The last picture stays until they are there
    halfDressed = changes
    try {
      if (stage && styleNow() !== style) await dress(stage)
      if (!stage?.hd || !prepared.has(ON_GROUND)) return
      prepared.clear()
      await prepare([ON_GROUND, ON_GLOBE], WITH_PANEL)
    } finally {
      halfDressed = false
      // Also after an error, or no other look could be chosen
      if (stage?.hd) prepared.add(ON_GROUND)
    }
  }

  /** An error in one layer costs only what that one shows. */
  function each(some: readonly Layer[], step: (layer: Layer) => void) {
    for (const layer of some)
      try {
        step(layer)
      } catch (error) {
        game.complain(error, `picture, ${Object.keys(NAMED)[layers.indexOf(layer)]}`)
      }
  }

  /** Every layer draws as the player wants it now. */
  async function dress(on: Stage) {
    // Mods can change again meanwhile. What is made here is this, and then comes the next one
    const [edition, before] = [mods.edition, style]
    // After an error it is no look at all, so the next choice or mission makes all of it anew. The files can go in the
    // middle, when another mission loads
    style = ''
    const isThere = await dressHd(on)
    const errors: unknown[] = []
    /** All else is done after an error too, because it may still hold what the last look has taken away. */
    const attempt = async <T>(step: () => T | Promise<T>): Promise<T | undefined> => {
      try {
        return await step()
      } catch (error) {
        errors.push(error)
        return undefined
      }
    }
    on.hd?.hides(on.ground.fog)
    const newTiles = (await attempt(() => on.banks.restyle(looks))) ?? true
    if (on.hd) {
      const { depth, others } = on.hd
      others.push(depth.take(on.banks).catch((error: unknown) => game.complain(error, '2D-HD')))
    }
    const now = `${styleOf(looks)} ${edition} ${hidesNow()}`
    if (newTiles || now !== before) {
      // One after the other: the globe takes what the land has made
      for (const layer of layers) await attempt(() => layer.restyle?.())
      if (newTiles) over?.restyle()
    }
    if (errors.length) throw errors[0]
    if (isThere) style = now
  }

  /**
   * The look 2D-HD comes with a file of its own, and goes without a trace. `isEntering`: a mission comes in, which tells
   * it all by itself. False: it could not be made.
   */
  async function dressHd(on: Stage, isEntering = false): Promise<boolean> {
    const level = exact ? 'off' : looks.hd
    if (level === (on.hd?.level ?? 'off')) return true
    const before = on.hd
    if (before) on.scene.remove(before.sky)
    on.hd = undefined
    on.view.isRound = false
    if (level !== 'off') {
      try {
        const { Hd } = await hdFile()
        on.view.isRound = true
        on.hd = new Hd(on, level)
        if (on.colours.bank && !isEntering) {
          await on.hd.mission(Boolean(before))
          if (before) on.hd.digs.goOn(before.digs)
        }
        on.hd.sky.name = 'sky'
        on.scene.add(on.hd.sky)
      } catch (error) {
        on.view.isRound = false
        on.hd?.dispose()
        on.hd = undefined
        game.complain(error, '2D-HD')
      }
    }
    final!.hd = on.hd
    before?.dispose()
    return level === (on.hd?.level ?? 'off')
  }

  const onScreen = () => {
    const drawn = ON_SCREEN[game.globals.interface_state] ?? []
    return layers.filter((_, i) => drawn.includes(LAYERS[i]))
  }

  async function other() {
    if (!stage) return
    await Promise.all(onScreen().map(layer => layer.screen?.()))
    await prepare([game.globals.interface_state], ALONE)
  }

  /** Builds the shaders of these layers, `above` for those that lie over the world. */
  async function prepare(world: readonly number[], above: readonly number[]) {
    const drawn = [...world, ...above]
    if (!drawn.every(one => prepared.has(one))) {
      await final!.prepare(world, above)
      drawn.forEach(one => prepared.add(one))
    }
    await others()
  }

  /** What other threads make for 2D-HD is there. */
  const others = () => Promise.all(stage?.hd?.others.splice(0) ?? [])

  /** A mission or another screen begins. `comes`: what has to be there before. */
  async function bring(step: () => Promise<void>, comes?: () => Promise<void>) {
    const { interface_state } = game.globals
    begin = async () => {
      // On the way to another screen its files can still be missing. That one comes in a moment
      if (game.globals.interface_state !== interface_state) return
      await step().catch((error: unknown) => {
        // If the card went meanwhile, the next step does it again
        if (!stale) throw error
      })
    }
    await next(async () => {
      await comes?.()
      await take()
      stale ||= !stage || built !== wanted()
      return stale ? rebuild() : begin!()
    })
    // The card may have gone meanwhile
    await work
  }

  /** What shows where nothing is drawn: the sky's colour, or black around the globe (0047a930). */
  function clear({ renderer, colours: { palette } }: Stage) {
    // The number behind the one for the ground view, and still without a name
    const at = 4 * game.engine.bytes[game.engine.address('sky_clear_color') + 1]!
    const [red, green, blue] = [palette[at]! / 255, palette[at + 1]! / 255, palette[at + 2]! / 255]
    renderer.setClearColor(empty.setRGB(red, green, blue, LinearSRGBColorSpace), 1)
  }

  /** The same moment with more or fewer pixels for a unit. */
  function scaled(moment: Moment, factor: number): Moment {
    if (factor === 1) return moment
    const { screen: own } = resized
    Object.assign(own, moment.screen).scale *= factor
    Object.assign(resized, moment).screen = own
    return resized
  }

  /** Moving to another monitor changes the pixels without an event, so look every time. */
  function fit(renderer: WebGPURenderer, screen: Screen) {
    const width = Math.round(screen.width * screen.scale)
    const height = Math.round(screen.height * screen.scale)
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false)
  }

  const cover: Picture['over'] = (card, moment) => {
    try {
      picture.over?.(card, moment)
    } catch (error) {
      game.complain(error, 'interface')
    }
  }

  function show(moment: Moment, on: Stage, last: Final) {
    const { renderer, view, ground } = on
    fit(renderer, moment.screen)
    const factor = last.fit(canvas.width, canvas.height, isPlain(), sharpnessNow())
    const world = scaled(moment, factor)
    const line = moment.screen.scale * moment.screen.seen
    if (moment.loads || game.globals.interface_state !== PLAYING) {
      renderer.setClearColor(empty.setRGB(0, 0, 0), 1)
      const drawn = moment.loads ? [] : onScreen()
      each(drawn, layer => layer.draw?.(world))
      over?.look(moment, cover)
      const shown = drawn.length ? game.globals.interface_state : undefined
      last.draw(shown, ALONE, 0, line)
      return
    }
    clear(on)
    on.mapAt = picture.mapAt ?? MAP_AT
    on.boxEnd = exact ? undefined : picture.boxEnd
    on.ghost = picture.ghost
    view.look(moment, exact ? matrixOf(game) : undefined)
    ground.part.value = moment.turnPart
    on.hd?.look(moment, looks)
    const onGlobe = moment.camera.globe > 0
    each(layers, layer => {
      const kind = LAYERS[layers.indexOf(layer)]
      if (onGlobe && !EVERYWHERE.includes(kind)) return
      // The round map belongs to the control panel
      layer.draw?.(kind === map ? moment : world)
    })
    pointer?.look(moment)
    over?.look(moment, cover)
    // The control panel hides the world behind it. Only its round map is drawn there,
    // together with the interface
    const left = Math.floor(moment.screen.panel * moment.screen.scale)
    last.draw(onGlobe ? ON_GLOBE : ON_GROUND, left ? WITH_PANEL : IN_MISSION, left, line)
  }

  async function settle() {
    while (!picture.isSettled) await Promise.all([work, ...waiting.values()])
  }

  mods.changed = tiles =>
    void next(async () => {
      if (!stage || !prepared.has(ON_GROUND)) return
      if (tiles) stage.banks.repaint()
      // The last picture stays until all is there
      halfDressed = Boolean(stage.hd)
      try {
        await dress(stage)
        await others()
      } finally {
        halfDressed = false
      }
    }).catch((error: unknown) => game.complain(error, 'picture'))
  await build()
  const picture: Picture = {
    wholeFeet: true,
    mission() {
      footprints.mission()
      return bring(mission, gather)
    },
    screen: () => bring(other),
    tick(tick) {
      const all = game.globals.interface_state === PLAYING ? layers : onScreen()
      each(all, layer => layer.tick?.(tick))
    },
    turn() {
      stage?.ground.turn(picture.wholeFeet && !exact, Boolean(stage.hd))
      each(layers, layer => layer.turn?.())
      // The engine can begin to hide things in the middle of a mission
      if (stage?.hd && hidesNow() !== Boolean(stage.hd.mist)) mods.changed?.(false)
    },
    looks,
    sky: wishes,
    get settled() {
      return settle()
    },
    get isSettled() {
      return !jobs && !waiting.size
    },
    get smooth() {
      return smooth
    },
    get automatic() {
      return automatic(chosen)
    },
    get autoSharpness() {
      return autoSharpness(chosen)
    },
    get eased() {
      return eased
    },
    set eased(value) {
      // What the card took was for another number of pixels
      if (value !== eased) cardTime.clear()
      eased = value
    },
    get canEase() {
      return looks.hd !== 'off' && looks.sharpness === 'auto' && looks.smooth !== 'ssaa'
    },
    pixelsAt: steps => canvas.width * canvas.height * autoSharpness(looks, steps) ** 2,
    card: cardTime,
    offers,
    // What is there, even if something could not be loaded
    about: () =>
      describe(
        {
          ...looks,
          land: looks.land === 'ultra' && !stage?.relief.ready ? 'high' : looks.land,
          models: stage && stage.banks.tiles.scale > 1 ? 'ultra' : 'high',
        },
        final?.smooth ?? smooth,
        sharpnessNow()
      ),
    change(given) {
      if (exact) return
      Object.assign(chosen, given)
      // It takes the place of what he has chosen before and still waits
      for (const one of [...waiting.keys(), missed])
        for (const name of Object.keys(given)) delete one[name as keyof Looks]
      if (!latest) waiting.set((latest = {}), ask(latest))
      Object.assign(latest, given)
      wake()
    },
    own: mods,
    through(x, y, width, height) {
      const { tube } = looks
      if (tube.kind === 'off' || !tube.curve) return { x, y }
      const place = throughGlass(tube, x / width, y / height)
      return { x: place.x * width, y: place.y * height }
    },
    get works() {
      return Boolean(stage) && !stale && failures < MANY_FAILURES
    },
    get dresses() {
      return halfDressed || Boolean(final?.isCompiling)
    },
    get changes() {
      return changes
    },
    renew: () => void (stale && renew()),
    draw(moment) {
      if (!stage || !final || stale || (picture.dresses && !moment.loads)) return
      try {
        show(moment, stage, final)
        if (stage.hd) cardTime.has(queueOf(stage.renderer))
        failures = 0
        wait = AGAIN
      } catch (error) {
        // Perhaps a new beginning helps. If not, the next one comes later each time
        if (++failures >= MANY_FAILURES) renewLater()
        throw error
      }
    },
    project: (x, y, height, found) => pointer?.project(x, y, height, found),
    landAt,
    pick: (x, y) => pointer?.pick(x, y) ?? { screen: { x, y } },
    heard: new Look(game, files),
    get far() {
      return stage?.hd ? ramp(LEAVES, stage.view.out) : 0
    },
    inside: () => inside,
  }
  return picture
}

/** Only WebGPU has it. */
const queueOf = ({ backend }: WebGPURenderer) => (backend as { device?: GPUDevice }).device?.queue

/** What the page shows now is on the screen. A page that nobody sees draws nothing, so not for ever. */
const painted = () =>
  new Promise<void>(done => {
    setTimeout(done, UNSEEN)
    requestAnimationFrame(() => requestAnimationFrame(() => done()))
  })

/** The camera's rotation starts the record of the tribe. */
const matrixOf = (game: Game) => new Int32Array(game.engine.memory.buffer, game.player.address, 9)
