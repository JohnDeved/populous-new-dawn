import {
  OrthographicCamera,
  Color,
  GPUTimer,
  LinearSRGBColorSpace,
  NoToneMapping,
  Scene,
  WebGPURenderer,
} from 'three/webgpu'
import type { Game } from '../../game/game.ts'
import { PLAYING, STAR_MAP } from '../../game/situation.ts'
import type { Files, Inside, Part, Picture, Screen } from '../parts.ts'
import { Banks } from './banks.ts'
import { Colours } from './colours.ts'
import { Disc } from './disc.ts'
import { originalPart } from './exact.ts'
import { Footprints } from './footprints.ts'
import { globe } from './globe.ts'
import { Ground } from './ground.ts'
import { Look } from './heard.ts'
import { land } from './land.ts'
import { map } from './map.ts'
import { models } from './models.ts'
import { objects, Things } from './objects.ts'
import { Over } from './over.ts'
import { overlays } from './overlays.ts'
import { Pointer } from './pick.ts'
import { Records } from './records.ts'
import { shadows } from './shadows.ts'
import { sky } from './sky.ts'
import { sorted, Sorted } from './sorted.ts'
import { space } from './space.ts'
import { spells } from './spells.ts'
import { sprites } from './sprites.ts'
import { ON_GLOBE, ON_GROUND, ON_PANEL, OVER, type Stage } from './stage.ts'
import { View } from './view.ts'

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

/** Room for the pictures of a large battle, because the card's buffer grows anew. */
const BATTLE = 8192

/** The round map stands here in the original. */
const MAP_AT = { x: 0, y: 0, width: 100, height: 96 }

/** Everything drawn with Three.js. */
export async function createPicture(
  game: Game,
  files: Files,
  canvas: HTMLCanvasElement,
  { exact = false, webgl = false } = {}
): Promise<Picture> {
  /** Only its layers count, see `ON_GLOBE`. The shaders place everything themselves. */
  const camera = new OrthographicCamera()
  camera.matrixWorldAutoUpdate = false
  const empty = new Color()
  /** Only here, so they outlive a lost card. */
  const footprints = new Footprints(game)
  let stage: Stage | undefined
  let layers: Part[] = []
  let inside: Inside | undefined
  /** What the layers were told last, for the case that the card is lost. */
  let begin: (() => Promise<void>) | undefined
  let pointer: Pointer | undefined
  let over: Over | undefined
  /** The player's wish, what follows from it, and what there is. */
  let wish: boolean | undefined
  const isSmooth = () => !exact && (wish ?? devicePixelRatio < FINE)
  let wanted = isSmooth()
  let built = false
  /** Layers of the camera whose shaders are there. */
  const prepared = new Set<number>()
  /** The card is gone, or the edges are to look different. */
  let stale = false

  async function build() {
    built = wanted
    stale = false
    prepared.clear()
    const renderer = new WebGPURenderer({
      canvas,
      antialias: built,
      forceWebGL: webgl,
      // Or a laptop with two cards takes the slow one
      powerPreference: 'high-performance',
    })
    // Raw numbers of the palette all the way, see colours.ts
    renderer.outputColorSpace = LinearSRGBColorSpace
    renderer.toneMapping = NoToneMapping
    renderer.setPixelRatio(1)
    renderer.onDeviceLost = renew
    await renderer.init()
    // Nobody has to work out matrices for each picture
    const scene = new Scene()
    scene.matrixWorldAutoUpdate = false
    const colours = new Colours(game, files)
    const banks = new Banks(game, files, colours, exact)
    const things = new Things(game, exact ? originalPart(game) : undefined)
    stage = {
      game,
      files,
      renderer,
      scene,
      exact,
      view: new View(exact),
      disc: new Disc(exact),
      mapAt: MAP_AT,
      colours,
      ground: new Ground(game, files),
      footprints,
      banks,
      things,
      records: new Records(game, banks, things),
      sorted: new Sorted(banks, BATTLE),
    }
    const made = stage
    layers = LAYERS.map(layer => layer(made))
    const named = Object.fromEntries(Object.keys(NAMED).map((name, i) => [name, layers[i]!]))
    inside = { renderer, timer: new GPUTimer(renderer), layers: named }
    pointer = new Pointer(made)
    over = new Over(made)
  }

  /**
   * The card took everything away, for example after sleep, or the edges change. A lost canvas
   * never comes back.
   */
  async function rebuild() {
    if (!stale) return
    // It may refuse, being gone already
    void stage?.renderer.dispose().catch(() => {})
    stage = undefined
    const fresh = canvas.cloneNode() as HTMLCanvasElement
    canvas.replaceWith(fresh)
    canvas = fresh
    await build()
    await begin?.()
  }

  /** Rebuilding and bringing in a mission wait for each other. */
  let work = Promise.resolve()
  function next(step: () => Promise<void>): Promise<void> {
    const done = work.then(step)
    work = done.catch(() => {})
    return done
  }

  function renew() {
    stale = true
    next(rebuild).catch((error: unknown) => game.complain(error, 'picture'))
  }

  async function mission() {
    if (!stage) return
    const { colours, ground } = stage
    colours.mission()
    ground.mission()
    await Promise.all(layers.map(layer => layer.mission?.()))
    await prepare(stage, [ON_GROUND, ON_GLOBE, ON_PANEL, OVER])
  }

  const onScreen = () => {
    const drawn = ON_SCREEN[game.globals.interface_state] ?? []
    return layers.filter((_, i) => drawn.includes(LAYERS[i]))
  }

  async function other() {
    if (!stage) return
    await Promise.all(onScreen().map(layer => layer.screen?.()))
    await prepare(stage, [game.globals.interface_state, OVER])
  }

  /** Builds the shaders. Else the first picture that needs one would wait for it. */
  async function prepare({ renderer, scene }: Stage, drawn: number[]) {
    if (drawn.every(one => prepared.has(one))) return
    camera.layers.disableAll()
    drawn.forEach(one => camera.layers.enable(one))
    for (const mesh of scene.children) mesh.visible ||= mesh.layers.test(camera.layers)
    await renderer.compileAsync(scene, camera)
    drawn.forEach(one => prepared.add(one))
  }

  /** A mission or another screen begins. */
  async function bring(step: () => Promise<void>) {
    const { interface_state } = game.globals
    begin = async () => {
      // On the way to another screen its files can still be missing. That one comes in a moment
      if (game.globals.interface_state !== interface_state) return
      await step().catch((error: unknown) => {
        // If the card went meanwhile, the next step does it again
        if (!stale) throw error
      })
    }
    // Browsers also change it when the player zooms, so not in the middle of a mission
    wanted = isSmooth()
    stale ||= !stage || built !== wanted
    await next(() => (stale ? rebuild() : begin!()))
    // The card may have gone meanwhile
    await work
  }

  /** What shows where nothing is drawn: the sky's colour, or black around the globe (0047a930). */
  function clear({ renderer, colours: { palette } }: Stage) {
    // The number behind the one for the ground view, and still without a name
    const at = 4 * game.rules.bytes[game.rules.address('sky_clear_color') + 1]!
    const [red, green, blue] = [palette[at]! / 255, palette[at + 1]! / 255, palette[at + 2]! / 255]
    renderer.setClearColor(empty.setRGB(red, green, blue, LinearSRGBColorSpace), 1)
  }

  /** Moving to another monitor changes the pixels without an event, so look every time. */
  function fit(renderer: WebGPURenderer, screen: Screen) {
    const width = Math.round(screen.width * screen.scale)
    const height = Math.round(screen.height * screen.scale)
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false)
  }

  await build()
  const picture: Picture = {
    mission() {
      footprints.mission()
      return bring(mission)
    },
    screen: () => bring(other),
    tick(tick) {
      const all = game.globals.interface_state === PLAYING ? layers : onScreen()
      all.forEach(layer => layer.tick?.(tick))
    },
    turn() {
      stage?.ground.turn()
      layers.forEach(layer => layer.turn?.())
    },
    get smooth(): boolean {
      return wanted
    },
    set smooth(given: boolean | undefined) {
      wish = given
      if (isSmooth() === wanted) return
      wanted = isSmooth()
      renew()
    },
    draw(moment) {
      if (!stage || stale) return
      const { renderer, view, ground, scene } = stage
      fit(renderer, moment.screen)
      if (moment.loads || game.globals.interface_state !== PLAYING) {
        renderer.setClearColor(empty.setRGB(0, 0, 0), 1)
        camera.layers.disableAll()
        if (!moment.loads) {
          onScreen().forEach(layer => layer.draw?.(moment))
          camera.layers.set(game.globals.interface_state)
        }
        over?.look(moment, picture.over)
        camera.layers.enable(OVER)
        renderer.render(scene, camera)
        return
      }
      clear(stage)
      stage.mapAt = picture.mapAt ?? MAP_AT
      view.look(moment, exact ? matrixOf(game) : undefined)
      ground.part.value = moment.turnPart
      const onGlobe = moment.camera.globe > 0
      layers.forEach((layer, i) => {
        if (!onGlobe || EVERYWHERE.includes(LAYERS[i])) layer.draw?.(moment)
      })
      pointer?.look(moment)
      over?.look(moment, picture.over)
      // The control panel hides the world behind it. Only its round map is drawn there,
      // together with the interface
      const left = Math.floor(moment.screen.panel * moment.screen.scale)
      renderer.setScissor(left, 0, canvas.width - left, canvas.height)
      renderer.setScissorTest(left > 0)
      camera.layers.set(onGlobe ? ON_GLOBE : ON_GROUND)
      if (!left) camera.layers.enable(OVER)
      renderer.render(scene, camera)
      if (left) {
        renderer.setScissorTest(false)
        renderer.autoClear = false
        camera.layers.set(ON_PANEL)
        camera.layers.enable(OVER)
        renderer.render(scene, camera)
        renderer.autoClear = true
      }
    },
    project: (x, y, height, found) => pointer?.project(x, y, height, found),
    pick: (x, y) => pointer?.pick(x, y) ?? { screen: { x, y } },
    heard: new Look(game, files),
    inside: () => inside,
  }
  return picture
}

/** The camera's rotation starts the record of the tribe. */
const matrixOf = (game: Game) => new Int32Array(game.rules.memory.buffer, game.player.address, 9)
