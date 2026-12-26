import {
  OrthographicCamera,
  Color,
  GPUTimer,
  LinearSRGBColorSpace,
  NoToneMapping,
  Scene,
  WebGPURenderer,
} from 'three/webgpu'
import { type Game, PLAYING } from '../../game/game.ts'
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
import { models, PanelModels } from './models.ts'
import { objects, Things } from './objects.ts'
import { Over } from './over.ts'
import { overlays } from './overlays.ts'
import { Pointer } from './pick.ts'
import { Records } from './records.ts'
import { shadows } from './shadows.ts'
import { sky } from './sky.ts'
import { sorted, Sorted } from './sorted.ts'
import { spells } from './spells.ts'
import { sprites } from './sprites.ts'
import { ALONE, ON_GLOBE, ON_PANEL, type Stage } from './stage.ts'
import { View } from './view.ts'

/**
 * The order in which the layers prepare a picture. PASS says who is painted first. Between
 * `objects` and `sorted` each can add to the sorted list.
 */
const NAMED = { objects, sky, land, sprites, models, shadows, spells, overlays, sorted, globe, map }
const LAYERS = Object.values(NAMED)

/** These also draw in the world view, all others only on the ground. */
const EVERYWHERE: readonly unknown[] = [objects, sky, globe, map]

/**
 * What draws on a screen without a world, by `interface_state`: 7 the menus, 10 the star map, 12
 * the credits. Such a layer is also in NAMED, and has `screen` in place of `mission`. The scene is
 * then seen through the camera's layer ALONE, so its meshes need `layers.set(ALONE)`.
 */
const ON_SCREEN: Record<number, readonly unknown[]> = {}

/** The round map stands here in the original. */
const MAP_AT = { x: 0, y: 0, width: 100, height: 96 }

/** Everything drawn with Three.js. */
export async function createPicture(
  game: Game,
  files: Files,
  canvas: HTMLCanvasElement,
  { exact = false, webgl = false } = {}
): Promise<Picture> {
  /** The shaders place everything themselves. */
  const camera = new OrthographicCamera()
  const empty = new Color()
  /** Only here, so they outlive a lost card. */
  const footprints = new Footprints(game)
  let stage: Stage | undefined
  let layers: Part[] = []
  let inside: Inside | undefined
  /** What the layers were told last, for the case that the card is lost. */
  let begin: (() => Promise<void>) | undefined
  let panelModels: PanelModels | undefined
  let pointer: Pointer | undefined
  let over: Over | undefined
  let smooth = !exact

  async function build() {
    const renderer = new WebGPURenderer({ canvas, antialias: smooth, forceWebGL: webgl })
    // Raw numbers of the palette all the way, see colours.ts
    renderer.outputColorSpace = LinearSRGBColorSpace
    renderer.toneMapping = NoToneMapping
    renderer.setPixelRatio(1)
    renderer.onDeviceLost = renew
    await renderer.init()
    const colours = new Colours(game, files)
    const banks = new Banks(game, files, colours, exact)
    const things = new Things(game, exact ? originalPart(game) : undefined)
    stage = {
      game,
      files,
      renderer,
      scene: new Scene(),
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
      sorted: new Sorted(banks),
    }
    const made = stage
    layers = LAYERS.map(layer => layer(made))
    const named = Object.fromEntries(Object.keys(NAMED).map((name, i) => [name, layers[i]!]))
    inside = { renderer, timer: new GPUTimer(renderer), layers: named }
    panelModels = new PanelModels(made)
    pointer = new Pointer(made)
    over = new Over(made)
  }

  /** One after the other. */
  let renewed = Promise.resolve()
  function renew() {
    renewed = renewed.then(rebuild).catch((error: unknown) => game.complain(error, 'picture'))
  }

  /**
   * The card took everything away, for example after sleep, or the edges change. A lost canvas
   * never comes back.
   */
  async function rebuild() {
    // It may refuse, being gone already
    void stage?.renderer.dispose().catch(() => {})
    stage = undefined
    const fresh = canvas.cloneNode() as HTMLCanvasElement
    canvas.replaceWith(fresh)
    canvas = fresh
    await build()
    await begin?.()
  }

  async function mission() {
    begin = mission
    if (!stage) return
    const { colours, ground } = stage
    colours.mission()
    ground.mission()
    await Promise.all(layers.map(layer => layer.mission?.()))
    panelModels!.mission()
    over!.mission()
  }

  const onScreen = () => {
    const drawn = ON_SCREEN[game.globals.interface_state] ?? []
    return layers.filter((_, i) => drawn.includes(LAYERS[i]))
  }

  async function other() {
    begin = other
    if (stage) await Promise.all(onScreen().map(layer => layer.screen?.()))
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
    get smooth() {
      return smooth
    },
    set smooth(wanted) {
      if (wanted === smooth || exact) return
      smooth = wanted
      renew()
    },
    mission() {
      footprints.mission()
      return mission()
    },
    screen: other,
    tick(tick) {
      const all = game.globals.interface_state === PLAYING ? layers : onScreen()
      all.forEach(layer => layer.tick?.(tick))
    },
    turn() {
      stage?.ground.turn()
      layers.forEach(layer => layer.turn?.())
    },
    draw(moment) {
      if (!stage) return
      const { renderer, view, ground, scene } = stage
      fit(renderer, moment.screen)
      if (game.globals.interface_state !== PLAYING) {
        renderer.setClearColor(empty.setRGB(0, 0, 0), 1)
        onScreen().forEach(layer => layer.draw?.(moment))
        camera.layers.set(ALONE)
        renderer.render(scene, camera)
        return
      }
      clear(stage)
      stage.mapAt = picture.mapAt ?? MAP_AT
      view.look(moment, exact ? matrixOf(game) : undefined)
      ground.part.value = moment.turnPart
      panelModels?.flush()
      over?.flush(moment)
      const onGlobe = moment.camera.globe > 0
      layers.forEach((layer, i) => {
        if (!onGlobe || EVERYWHERE.includes(LAYERS[i])) layer.draw?.(moment)
      })
      pointer?.look(moment)
      // The control panel hides the world behind it. Only its round map is drawn there
      const left = Math.floor(moment.screen.panel * moment.screen.scale)
      renderer.setScissor(left, 0, canvas.width - left, canvas.height)
      renderer.setScissorTest(left > 0)
      camera.layers.set(onGlobe ? ON_GLOBE : 0)
      renderer.render(scene, camera)
      if (left) {
        renderer.setScissor(0, 0, left, canvas.height)
        renderer.autoClear = false
        camera.layers.set(ON_PANEL)
        renderer.render(scene, camera)
        renderer.autoClear = true
      }
      renderer.setScissorTest(false)
    },
    project: (x, y, height, found) => pointer?.project(x, y, height, found),
    pick: (x, y) => pointer?.pick(x, y) ?? { screen: { x, y } },
    heard: new Look(game, files),
    inside: () => inside,
    drawModel: (...given) => panelModels?.add(...given),
    drawOver: (...given) => over?.add(...given),
  }
  return picture
}

/** The camera's rotation starts the record of the tribe. */
const matrixOf = (game: Game) => new Int32Array(game.rules.memory.buffer, game.player.address, 9)
