import type { Game } from '../../bridge/game.ts'
import type { Records } from '../../bridge/names.ts'
import { GLOBE, TUTORIAL } from '../../bridge/situation.ts'
import type { Camera, Look, Picture, Screen } from '../parts.ts'
import { type Drag, Hands, NO_DRAG, TURNS_VIEW } from './hands.ts'
import { type Changing, Views } from './views.ts'
import { EYE, FINGERS, LED, PRESETS, Zoom } from './zoom.ts'

/** Around the world, and around the compass. */
const [WORLD, CIRCLE] = [0x10000, 0x800]
/**
 * More than this in one tick is no movement but a jump, and nothing is blended. The fastest
 * flight makes 2048 units, the fastest turn 91, a change of view about 2100 of its scale.
 */
const [FAR, SUDDEN, OTHER_VIEW] = [2100, 128, 10_000]
/** Nobody walks further than this in a step, along x or y (`movement_types`). */
const FASTEST = 192
/** Rounding of the original when it puts the camera on a person, in units. */
const ROUNDING = 8
/** Seconds in which the camera slides from its place to the person, or back, to 1/e. */
const SLIDE = 0.1
/** `draw_mode` in the world view, and `globe_flat` when it lies flat like the ground. */
const FLAT = 0x100
/** Bit of `level_flags_2`: the camera glides on after a movement. */
const GLIDES = 0x400
/** Bit of `flags2` of a person who rides or is inside something. */
const INSIDE = 0x800
/** `change_display_setting`: one of the views, with 1 as the last argument at once. */
const VIEW_BY_NUMBER = 12
/** The free zoom moves the camera no faster than this in a picture, in the normal view. */
const LONGEST = 1500
/** Going out the camera follows the pointer only up to here, or it would run around the world. */
const FOLLOWS = 1.9
/** From here on the player sees the world, and not a piece of land that he can give orders on. */
const WORLD_VIEW = 1.7
/** Actions of the original: into the world view and out of it, as the player sees it, and at once. */
const [TOGGLE, SWITCH] = [0x15, 0xc5]
/** Those and all others that choose a view, or look north. */
const TURNS_AWAY = new Set([TOGGLE, 0x26, 0x27, 0x28, 0x29, 0x2a, 0x2b, 0x58, 0xae, SWITCH])
/** What takes the engine from one view to another on the ground, step by step. */
const CHANGES_VIEW = ['step_world_view', 'step_view_transition', 'step_camera_turn']
/** Nobody sees so small a part of a step of the zoom. */
const RESTS = 0.02
/** What a button of the mouse does on the map and on the globe. */
const BY_MOUSE = ['go_to_map_point', 'right_click_map', 'begin_globe_drag'] as const
/** Degrees that the view tilts for a unit of the mouse. */
const TILTS = 0.16
/** `world_view_step` on the way out. */
const GOES_OUT = [0xb, 0xc]
/** Units from a place that is reached. */
const NEAR = 16
/** Units of the map ahead and aside in which the land counts for how high the camera stands. */
const AROUND = [-1200, 0, 1200]
/** Parts of the way to the eye at which no hill may come so near below it, and never looks it down more steeply. */
const BEFORE = [0.3, 0.5, 0.7, 0.85, 1]
const [CLEAR, STEEPEST] = [260, 50]
/** The size of the ball near the ground, as in zoom.ts. */
const ROUND = 11_392
/**
 * The ball that lies nearest to the curved land of the original in its views, for this curvature: places of the map are
 * 2 to 3 of 480 lines beside those of the original. So little curvature is a flat land.
 */
const [BALL, CURVED, FLAT_LAND] = [12_200, 46_000, 1000]
/**
 * How softly it goes up and down with the land, and how softly it tilts over a hill, per second. Players get dizzy when
 * it follows each hill, and the original never does. But after a flight, and while the player zooms, it has to be there
 * soon, or the place that he wants would be off the screen. After a jump further than this, in units of the map, it is
 * there at once.
 */
const [CALM, QUICK, TILTING, LEAPS] = [2, 8, 5, 4000]
/** So near to the right height a flight is over for that, in units. */
const ARRIVED = 40
/** Seconds ahead in which it looks for hills that will come before the eye. */
const SOON = [0, 0.15, 0.3]

/** A number that goes to another one and begins and ends softly, the same at every frame rate. */
class Eased {
  value = NaN
  private speed = 0
  /** At once. */
  be(value: number): void {
    this.value = value
    this.speed = 0
  }
  /** `pace`: per second. */
  go(goal: number, pace: number, dt: number): void {
    const away = this.value - goal
    const push = (this.speed + pace * away) * dt
    const stays = Math.exp(-pace * dt)
    this.speed = (this.speed - pace * push) * stays
    this.value = goal + (away + push) * stays
  }
}

/** A place of the map and where it is on the screen, in units. */
export interface Held {
  x: number
  y: number
  mapX: number
  mapY: number
  height: number
}

type Field = Exclude<keyof Changing, 'preset' | 'shake' | 'back' | 'far' | 'radius' | 'raise'>
const VIEW = [
  'curvature',
  'scale',
  'pitch',
  'centreX',
  'centreY',
  'horizon',
  'globe',
  'lateCurvature',
  'nextScale',
  'nextPitch',
] as const
const FIELDS: readonly Field[] = ['x', 'y', 'angle', ...VIEW]
type Spot = Record<Field, number>

const nowhere = (): Spot => ({
  x: 0,
  y: 0,
  angle: 0,
  curvature: 0,
  scale: 0,
  pitch: 0,
  centreX: 0,
  centreY: 0,
  horizon: 0,
  globe: 0,
  lateCurvature: 0,
  nextScale: 0,
  nextPitch: 0,
})

/** The short way around. */
const near = (way: number, whole: number) => way - whole * Math.round(way / whole)
const wrap = (place: number, whole: number) => place - whole * Math.floor(place / whole)

/**
 * The camera as it is shown. The engine moves it with each tick, for flights, people it
 * follows, changes of the view, scripts and the globe. That is shown one tick late, blended.
 * What the player's hands move is shown at once and handed to the engine with the next tick,
 * in whole units.
 */
export class CameraMan {
  private readonly game: Game
  /** Parts of the memory, always at the same place. */
  private readonly state: Records['game_state']
  private readonly view: Records['view_settings']
  private readonly globe: Records['tex_struct_1']
  private readonly hands = new Hands()
  private readonly views: Views
  /** Before and after the last tick, and the way that the engine made in it. */
  private readonly old = nowhere()
  private readonly now = nowhere()
  private readonly step = nowhere()
  /** The way of the tick before. */
  private readonly last = nowhere()
  private ticked = false
  /** What the hands have moved in this tick. */
  private readonly given = { x: 0, y: 0, angle: 0 }
  /** The portrait person at the end of the shown turn, and his way in it if he has walked it. */
  private readonly person = { id: 0, x: 0, y: 0, wayX: 0, wayY: 0, known: false }
  /** The engine has the camera on that person, and the last picture showed it there. */
  private follows = false
  private onPerson = false
  /** What is shown apart from the place in the engine, and the part of it that fades. */
  private readonly apart = { x: 0, y: 0 }
  private readonly fades = { x: 0, y: 0 }
  private readonly shown: Changing = { ...nowhere(), preset: 0 }
  /** The player zooms without steps, as in 2D-HD, and not from view to view. */
  isFree = false
  /** He wants the views of the original there too. */
  isOriginal = false
  readonly zoom = new Zoom()
  /** The land that stays at its place of the screen while the zoom changes. */
  private held: Held | undefined
  /** The player has moved the camera since the last picture, by keys or by a drag. */
  private strays = false
  /** Finds what is under the pointer. The picture gives it. */
  landAt: Picture['landAt'] | undefined
  private readonly found = { x: 0, y: 0 }
  /** Where the camera was for that in the last picture, and whether it has to catch up. */
  private readonly stood = { x: 0, y: 0, hurries: false }
  /** How high the point is that the camera looks at, and by how many degrees it looks down more steeply than usual. */
  private readonly height = new Eased()
  private readonly more = new Eased()
  /** How the view of the engine looks down, as the zoom knows it. It leads the zoom when that changes. */
  private led = NaN
  private wasOut = false
  /** How far the player still looks away from north, while the engine does that in its world view. */
  private turned = 0
  /** Where he flies to. */
  private goal: { x: number; y: number } | undefined
  /** He sees what this one sees, and his own hands move nothing. */
  private guide: Look | undefined
  /** Whose view that is, and whether it has just begun, so nobody sees the way there. */
  private whose: number | undefined
  private cuts = false
  /** The view of the engine changes for the guide, and not by a key. */
  private isOurs = false
  /** The last view of the engine near the ground, as `Look.view`. */
  private ground = 1
  /** The flight to the land at the beginning of a mission is not over yet. */
  opens = false

  constructor(game: Game) {
    this.game = game
    this.views = new Views(game)
    this.state = game.state
    this.view = game.view('view_settings', game.engine.address('current_view'))
    this.globe = game.view('tex_struct_1', game.engine.address('globe_tex_struct'))
    const record = { x: 0, y: 0, angle: 0, globeX: 0, globeY: 0 }
    const mod = game.mod()
    // The engine still sees the keys and drags, so it ends flights and the like. Only the way
    // is ours: for a drag it finds the pointer where it was
    mod.hook('step_pointer_input', {
      before: () => {
        const { globals, engine } = game
        const pointer = engine.call('pointer_position')
        globals.camera_drag_x = engine.data.getInt32(pointer, true)
        globals.camera_drag_y = engine.data.getInt32(pointer + 4, true)
      },
    })
    mod.hook('process_cmd', {
      before: call => {
        if (this.isGuided && !this.isOurs) call.skip ||= TURNS_AWAY.has(call.args[0]!)
      },
    })
    for (const name of BY_MOUSE)
      mod.hook(name, { before: call => void (call.skip ||= this.isGuided) })
    // The right button on the globe. The opening of a mission does it too
    mod.hook('start_globe_recentre', {
      before: call => {
        if (this.isGuided && game.globals.right_let_go) call.skip = true
      },
    })
    // The key that looks north, also from above as usual
    mod.hook('start_camera_turn', { before: () => void (this.zoom.levels = true) })
    mod.hook('step_camera_input', {
      before: () => {
        const { player } = game
        record.x = player.camera_x
        record.y = player.camera_y
        record.angle = player.camera_angle
        record.globeX = this.globe.x
        record.globeY = this.globe.y
      },
      after: () => {
        const { player } = game
        const { given, hands } = this
        given.x = Math.round(hands.x)
        given.y = Math.round(hands.y)
        given.angle = Math.round(hands.angle)
        hands.x -= given.x
        hands.y -= given.y
        hands.angle -= given.angle
        player.camera_x = record.x + given.x
        player.camera_y = record.y + given.y
        player.camera_angle = (record.angle + given.angle) & (CIRCLE - 1)
        if (game.globals.draw_mode !== GLOBE) return
        const x = (record.globeX + given.x - this.globe.x) | 0
        const y = (record.globeY + given.y - this.globe.y) | 0
        if (x || y) game.engine.call('pan_globe', x, y)
      },
    })
  }

  /** Another mission or a loaded save stands in memory. */
  mission(): void {
    this.opens = true
    this.hands.stop()
    this.views.forget()
    this.zoom.hold(0)
    this.led = this.height.value = NaN
    this.zoom.tilted = 0
    this.zoom.ground = this.turned = 0
    this.held = this.goal = this.guide = undefined
    this.ticked = this.follows = this.onPerson = this.person.known = false
    this.person.id = this.apart.x = this.apart.y = this.fades.x = this.fades.y = 0
  }

  /**
   * The player's hands, once per picture: movement as bits, or the way of the mouse in units
   * of the screen while a button drags.
   */
  move(dt: number, bits: number, drag: Drag = NO_DRAG, dx = 0, dy = 0): void {
    if (this.guide) return this.fade(dt)
    const onGlobe = this.onGlobe()
    const { hands, isFree, shown } = this
    hands.far = isFree ? (shown.back ?? EYE) / EYE : 1
    hands.isSoft = this.isFar
    const { x, y, angle } = hands
    if (bits || drag) this.goal = undefined
    if (isFree && drag === TURNS_VIEW) this.zoom.tilt(dy * TILTS)
    if (onGlobe) this.hands.move(dt, 0, bits)
    else this.hands.move(dt, this.shown.angle, bits, drag, dx, dy)
    this.strays ||= hands.x !== x || hands.y !== y || hands.angle !== angle || drag !== NO_DRAG
    this.fade(dt)
  }

  /** The same for fingers that hold the land: it moves by this, in units of the map. */
  pull(dt: number, x: number, y: number, turn: number): void {
    this.goal = undefined
    if (!this.guide && !this.onGlobe()) this.hands.pull(dt, this.shown.angle, x, y, turn)
    this.fade(dt)
  }

  /** So much faster than in the original keys turn the view. */
  set spin(wanted: number) {
    this.hands.spin = wanted
  }

  /** So much faster than in the original keys and the edge of the screen move it. */
  set pace(wanted: number) {
    this.hands.pace = wanted
  }

  /** The camera of the last picture. */
  get seen(): Readonly<Camera> {
    return this.shown
  }
  /** The same for others. */
  get look(): Look {
    const { shown, zoom, isFree, isOut } = this
    const { x, y, angle, preset, nextPitch } = shown
    if (PRESETS.includes(preset)) this.ground = PRESETS.indexOf(preset)
    const wants = isFree ? zoom.target > WORLD_VIEW : isOut
    const onLand = isFree ? Math.round(Math.min(zoom.target, 1)) + 1 : this.ground
    return {
      x,
      y,
      angle,
      zoom: zoom.shared(isFree ? zoom.z : zoom.placeOf(nextPitch)),
      tilt: isFree ? zoom.tilted : 0,
      view: wants ? PRESETS.length : onLand,
    }
  }

  /**
   * Before `at`: the camera is where this one is, `whose` it ever is, until there is none any more. Then the player
   * has it again, from there.
   */
  follow(guide?: Look, whose?: number): void {
    if (guide && (!this.guide || whose !== this.whose)) {
      this.hands.stop()
      this.held = this.goal = undefined
      this.height.value = NaN
      this.cuts = true
    }
    this.guide = guide
    this.whose = whose
  }
  get isGuided(): boolean {
    return this.guide !== undefined
  }
  /** The engine gets that way with the next tick, as it gets that of the hands. What it does by itself ends. */
  private takeGuide(): void {
    const { guide, hands, shown, state, game } = this
    if (!guide) return
    state.camera_follows = game.globals.camera_glides = 0
    hands.x += near(guide.x - shown.x, WORLD)
    hands.y += near(guide.y - shown.y, WORLD)
    hands.angle += near(guide.angle - shown.angle, CIRCLE)
    ;({ x: shown.x, y: shown.y, angle: shown.angle } = guide)
  }

  /** Finds out how far the hands glide on. True in the world view of the original, where they do not. */
  private onGlobe(): boolean {
    const { draw_mode, level_flags_2, scroll_speed } = this.game.globals
    const onGlobe = draw_mode === GLOBE && !this.isFree
    const glides = level_flags_2 & GLIDES && !onGlobe
    this.hands.keep = glides ? Math.min(255, Math.max(0, scroll_speed * 8 + 120)) / 256 : 0
    return onGlobe
  }
  private fade(dt: number): void {
    const stays = Math.exp(-dt / SLIDE)
    this.fades.x *= stays
    this.fades.y *= stays
  }

  /** Around each tick of the engine. */
  before(): void {
    this.read(this.old, this.ticked ? this.now.lateCurvature : this.view.curvature)
    this.given.x = this.given.y = this.given.angle = 0
  }
  /**
   * `left`: see `Clock`. After an early tick the camera is still on the way to the one before. So it goes
   * on from there to the new place, evenly.
   */
  after(left = 0): void {
    const { old, now, step, last, given } = this
    Object.assign(last, step)
    this.read(now, old.curvature)
    this.ticked = true
    this.follows = this.sitsOnPerson()
    for (const field of VIEW) step[field] = now[field] - old[field]
    step.x = near(now.x - old.x - given.x, WORLD)
    step.y = near(now.y - old.y - given.y, WORLD)
    step.angle = near(now.angle - old.angle - given.angle, CIRCLE)
    const jump = (...fields: readonly Field[]) => {
      for (const field of fields) step[field] = last[field] = 0
    }
    if (Math.hypot(step.x, step.y) > FAR) jump('x', 'y', 'angle')
    if (Math.abs(step.angle) > SUDDEN) jump('angle')
    // The world view at once, without the way there
    if (Math.abs(step.globe) > 0.5) jump('globe')
    if (Math.max(Math.abs(step.curvature), Math.abs(step.scale)) > OTHER_VIEW) jump(...VIEW)
    for (const field of FIELDS) step[field] = (step[field] + last[field] * left) / (1 + left)
  }

  /** Take over the places of everything that moves with the turns. */
  turn(): void {
    const { person } = this
    const { portrait_person: id } = this.state
    const object = this.placeOf(id)
    person.known = Boolean(object) && person.id === id && this.walked(object!)
    this.follows &&= person.known
    person.id = id
    if (!object) return
    person.wayX = near(object.x - person.x, WORLD)
    person.wayY = near(object.y - person.y, WORLD)
    person.x = object.x
    person.y = object.y
  }

  /** Where somebody is drawn at the end of the turn, see `Game.asides`. */
  private placeOf(id: number): { x: number; y: number } | undefined {
    const object = this.game.object(id)
    const aside = this.game.asides?.get(id)
    return object && aside ? { x: object.x + aside.x, y: object.y + aside.y } : object
  }

  /** Whether he can have walked from his shown place. Else something has moved him. */
  private walked(object: { x: number; y: number }): boolean {
    const x = near(object.x - this.person.x, WORLD)
    const y = near(object.y - this.person.y, WORLD)
    const steps = this.game.globals.extra_turns + 1
    return Math.max(Math.abs(x), Math.abs(y)) <= FASTEST * steps
  }

  /**
   * The original puts the camera on the followed person as it draws him, up to one step
   * behind his place.
   */
  private sitsOnPerson(): boolean {
    const { person, now, state, game } = this
    const { portrait_person: id, camera_follows } = state
    if (!camera_follows || !person.known || person.id !== id) return false
    const object = game.object(id)
    if (!object || object.flags2 & INSIDE || game.globals.draw_mode === GLOBE) return false
    if (!this.walked(this.placeOf(id)!)) return false
    const away = Math.hypot(near(object.x - now.x, WORLD), near(object.y - now.y, WORLD))
    // The camera of the engine goes to his place in the game, wherever he is drawn
    const { x, y } = game.asides?.get(id) ?? { x: 0, y: 0 }
    return away < Math.hypot(object.velocity_x, object.velocity_y) + Math.hypot(x, y) + ROUNDING
  }

  /** The camera of this picture. The result is only good until the next call. */
  at(tickPart: number, turnPart: number): Camera {
    const { now, step, hands, shown, person, apart, fades, follows } = this
    this.opens &&= this.isOpening
    if (!this.ticked) this.read(now, this.view.curvature)
    const back = this.ticked ? tickPart - 1 : 0
    for (const field of FIELDS) shown[field] = now[field] + step[field] * back
    // Only the free zoom has these, and it may have been switched off
    shown.back = shown.far = shown.radius = shown.raise = undefined
    // The original counts pictures since the last turn, 3 or 4 of them, so its way behind a
    // person is uneven. On the person himself the camera is as smooth as he is.
    const x = follows ? near(person.x + person.wayX * (turnPart - 1) - shown.x, WORLD) : 0
    const y = follows ? near(person.y + person.wayY * (turnPart - 1) - shown.y, WORLD) : 0
    if (follows !== this.onPerson) {
      this.onPerson = follows
      fades.x = apart.x - x
      fades.y = apart.y - y
    }
    apart.x = x + fades.x
    apart.y = y + fades.y
    shown.x = wrap(shown.x + apart.x + hands.x, WORLD)
    shown.y = wrap(shown.y + apart.y + hands.y, WORLD)
    shown.angle = wrap(shown.angle + hands.angle, CIRCLE)
    shown.preset = this.game.globals.vconfig_index_start
    shown.shake = this.game.shake
    if (!this.isFree) this.takeGuide()
    return shown
  }

  /**
   * After `at`: that camera shows more of the world, in a window which is so many times as high as wide.
   * Gives `Screen.seen` for it.
   */
  widen(wanted: number, tall: number): number {
    return this.views.widen(this.shown, wanted, tall)
  }

  /**
   * After `widen`, where the picture draws the world as a ball, as 2D-HD does: the ball of this view. From above the land
   * of the original is flat.
   */
  bend(): void {
    const { shown } = this
    shown.radius = (BALL * CURVED) / Math.max(shown.curvature, FLAT_LAND)
  }

  /** The wheel turns, over this land if there is some. `pinch`: two fingers on a trackpad. */
  turnWheel(way: number, pinch: boolean, over?: Held): void {
    if (this.guide) return
    this.held = over
    this.zoom.wheel(way, pinch)
  }
  /** Fingers want this place of the zoom. The land sticks to them already. */
  pinch(place: number): void {
    if (this.guide) return
    this.held = undefined
    this.zoom.go(place, FINGERS)
  }
  /** A key for the zoom goes down, 1 to go out and -1 to go in, or comes up. */
  holdKey(way: number): void {
    if (this.guide) return
    this.held = undefined
    this.zoom.hold(way)
  }

  /** The player sees the whole world. The land is too small for orders there. */
  get isFar(): boolean {
    return this.isFree && this.zoom.z > WORLD_VIEW
  }
  /** Out to the whole world, or back to the ground, as the key for the world view does. */
  leap(): void {
    const { zoom } = this
    if (this.guide) return
    this.held = undefined
    zoom.go(zoom.target > WORLD_VIEW ? zoom.ground : zoom.most, LED)
  }
  /** Down to this place of the map. */
  visit(place: { x: number; y: number }): void {
    const { zoom } = this
    if (this.guide) return
    this.held = undefined
    this.goal = { x: place.x, y: place.y }
    zoom.go(zoom.ground, LED)
  }

  /**
   * What the engine has to do in this tick, so that it has the view that is nearest to what the player sees.
   * Nobody sees it happen. By itself the zoom takes it into its own world view only in the tutorial, which
   * waits for that. But they always have to come back from it.
   */
  get due(): (() => void) | undefined {
    const change = this.isFree ? this.nearest : this.guided()
    return (
      change &&
      (() => {
        this.isOurs = true
        try {
          change()
        } finally {
          this.isOurs = false
        }
      })
    )
  }
  /** For the views of the original: the one of the guide, on the same way as he has it, or at once. */
  private guided(): (() => void) | undefined {
    const { guide, game, cuts } = this
    if (!guide) return undefined
    if (this.changes) {
      // The flight of the opening would only begin again
      if (!cuts || game.globals.opening_camera_kind) return undefined
      return () => {
        this.endChange()
        // Into the world view or out of it, and there the right one
        for (let i = 0; i < 2; i++) this.guided()?.()
      }
    }
    const onGlobe = game.globals.draw_mode === GLOBE
    if (onGlobe !== (guide.view === PRESETS.length))
      return () => game.action(cuts ? SWITCH : TOGGLE)
    const preset = PRESETS[guide.view]
    if (!onGlobe && preset !== undefined && preset !== game.globals.vconfig_index_start)
      return () => game.engine.call('change_display_setting', VIEW_BY_NUMBER, preset, Number(cuts))
    this.cuts = false
    return undefined
  }
  /** For the free zoom. */
  private get nearest(): (() => void) | undefined {
    const { zoom, game } = this
    if (this.changes) return undefined
    const onGlobe = game.globals.draw_mode === GLOBE
    const isTold = onGlobe || (game.globals.load_level_flags & TUTORIAL) !== 0
    const wantsGlobe = isTold && zoom.target > WORLD_VIEW
    if (onGlobe !== wantsGlobe) return () => this.switchTo(wantsGlobe)
    const preset = onGlobe ? undefined : zoom.due(game.globals.vconfig_index_start)
    if (preset === undefined) return undefined
    return () => {
      game.engine.call('change_display_setting', VIEW_BY_NUMBER, preset, 1)
      this.led = this.view.pitch
    }
  }
  /** Into the world view of the engine or out of it, at once. It looks north there, and nobody sees that. */
  private switchTo(wantsGlobe: boolean): void {
    const { game, old } = this
    const isThere = () => game.globals.draw_mode === GLOBE
    // The one before it may only have come now
    if (this.changes || isThere() === wantsGlobe) return
    const before = game.player.camera_angle
    game.action(SWITCH)
    if (isThere() !== wantsGlobe) return
    const turn = near(game.player.camera_angle - before, CIRCLE)
    old.angle += turn
    this.turned -= turn
    this.wasOut = wantsGlobe
    this.led = this.view.pitch
  }
  /** The engine is on its way from one view to another. */
  private get changes(): boolean {
    const { globals } = this.game
    const { view_change_left, world_view_step, globe_rolls, globe_recentre_left } = globals
    return Boolean(view_change_left || world_view_step || globe_rolls || globe_recentre_left)
  }
  /** All of that way in this moment. */
  private endChange(): void {
    const { engine, globals } = this.game
    globals.globe_recentre_left = 0
    while (this.changes)
      if (globals.globe_rolls) engine.call('step_globe_morph')
      else for (const step of CHANGES_VIEW) engine.call(step)
  }
  /** Also the last bit, in which the free zoom comes to rest. */
  private get isOpening(): boolean {
    const { zoom, isFree, game } = this
    const { opening_camera_kind, draw_mode } = game.globals
    const moves = isFree && Math.abs(zoom.target - zoom.z) > RESTS
    return Boolean(opening_camera_kind || draw_mode === GLOBE || this.changes || moves)
  }
  /** They are in their world view, or on the way there and not back. */
  private get isOut(): boolean {
    const { draw_mode, world_view_step, globe_flat_goal } = this.game.globals
    return draw_mode === GLOBE ? globe_flat_goal !== FLAT : GOES_OUT.includes(world_view_step)
  }

  /** The engine has another view: a script, the opening of a mission, or a button that we leave to it. */
  private lead(dt: number): void {
    const { zoom, view, isOut, led } = this
    const isNew = Number.isNaN(led)
    const { pitch } = view
    this.led = pitch
    if (isOut !== this.wasOut || (isNew && isOut)) {
      this.wasOut = isOut
      if (isNew) zoom.go(isOut ? zoom.most : zoom.placeOf(pitch), 0)
      // If he is out there without them, he means the way back
      else zoom.go(isOut && zoom.target <= WORLD_VIEW ? zoom.most : zoom.ground, LED)
    } else if (pitch !== led && !isOut && !this.game.globals.world_view_step) {
      const place = zoom.placeOf(pitch)
      // Back to where he was, if that is nearly the same
      zoom.go(Math.round(zoom.ground) === place ? zoom.ground : place, isNew ? 0 : LED)
    } else {
      // The way back of the engine also turns the view
      if (!isOut && this.turned) this.turned *= Math.exp(-dt / LED)
      return
    }
    this.held = this.goal = undefined
  }

  /** After `at`: the free zoom in place of the views of the engine. */
  free(dt: number, screen: Screen): void {
    const { zoom, shown, state, game, views, goal, guide } = this
    const normal = views.normal(screen.seen)
    zoom.fit(screen.width - screen.panel, screen.height, normal.scale)
    this.lead(dt)
    // The world is always there. The engine would show another picture of it
    shown.globe = 0
    shown.angle = wrap(shown.angle + this.turned, CIRCLE)
    this.takeGuide()
    if (guide) zoom.follow(guide)
    if (goal && this.approach(goal, 1 - Math.exp(-dt / LED)) < NEAR) this.goal = undefined
    this.stand(dt)
    const { z } = zoom
    const { held, found } = this
    // Keys move the camera on, also while the wheel turns. So from here on another place is under the pointer
    if (held && this.strays) {
      zoom.show(shown, normal, this.steeper)
      if (this.landAt?.(shown, screen, held.x, held.y, held.height, found)) {
        this.held = { ...held, mapX: found.x, mapY: found.y }
      } else this.held = undefined
    }
    this.strays = false
    zoom.step(dt)
    zoom.show(shown, normal, this.steeper)
    const isBusy = state.camera_follows || game.globals.camera_glides
    if (zoom.z !== z && !isBusy && (zoom.z < z || z < FOLLOWS)) this.hold(screen)
  }

  /**
   * The camera looks at a point over the land and not at the sea below it, so that a hill in the middle stays there
   * while the view tilts. And it looks down more steeply where a hill would come before the eye.
   */
  private stand(dt: number): void {
    const { shown, zoom, stood, height, more, game } = this
    const { engine, globals } = game
    const angle = (shown.angle * Math.PI) / 1024
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
    /** `ahead` and `aside` in units of the map. */
    const heightAt = (ahead: number, aside: number) => {
      const x = shown.x + ahead * sin + aside * cos
      const y = shown.y + ahead * cos - aside * sin
      return Math.max(engine.call('calc_point_height', x & 0xffff, y & 0xffff), 0)
    }
    let all = 0
    for (const ahead of AROUND) for (const aside of AROUND) all += heightAt(ahead, aside)
    const raise = all / AROUND.length ** 2

    const isNew = Number.isNaN(height.value)
    const [wayX, wayY] = [near(shown.x - stood.x, WORLD), near(shown.y - stood.y, WORLD)]
    Object.assign(stood, { x: shown.x, y: shown.y })
    const leaps = isNew || Math.hypot(wayX, wayY) > LEAPS
    if (leaps) height.be(raise)
    if (isNew) more.be(0)
    const flies = globals.camera_glides !== 0 || this.goal !== undefined
    if (flies || zoom.moves) stood.hurries = true
    else if (Math.abs(raise - height.value) < ARRIVED) stood.hurries = false
    height.go(raise, stood.hurries ? QUICK : CALM, dt)
    shown.raise = height.value

    // Where it will be soon, if it goes on like this
    const [aheadNow, asideNow] =
      leaps || !dt ? [0, 0] : [(wayX * sin + wayY * cos) / dt, (wayX * cos - wayY * sin) / dt]
    const way = 2 * EYE * 2 ** zoom.z
    let steeper = 0
    // It flies past hills that are gone before it has tilted
    if (zoom.z < 1 && !flies)
      for (const part of BEFORE)
        for (const soon of SOON) {
          const far = (way * part) / 2
          const hill = heightAt(aheadNow * soon - way * part, asideNow * soon)
          const over = hill + CLEAR - height.value - far ** 2 / (2 * ROUND)
          steeper = Math.max(steeper, (Math.atan2(over, far) * 180) / Math.PI)
        }
    more.go(Math.max(Math.min(steeper, STEEPEST) - zoom.pitch, 0), TILTING, dt)
  }
  private get steeper(): number {
    return this.more.value > 0.01 ? this.zoom.pitch + this.more.value : 0
  }

  /** Moves the camera so that the held land is at its place of the screen again. */
  private hold(screen: Screen): void {
    const { held, shown, hands, found } = this
    if (!held) return
    let left = LONGEST * Math.max(shown.back! / EYE, 1)
    for (let i = 0; i < 3; i++) {
      if (!this.landAt?.(shown, screen, held.x, held.y, held.height, found)) return
      const wayX = near(held.mapX - found.x, WORLD)
      const wayY = near(held.mapY - found.y, WORLD)
      const part = Math.min(left / Math.hypot(wayX, wayY), 1)
      left -= Math.hypot(wayX, wayY) * part
      hands.x += wayX * part
      hands.y += wayY * part
      shown.x = wrap(shown.x + wayX * part, WORLD)
      shown.y = wrap(shown.y + wayY * part, WORLD)
    }
  }

  /** Moves the camera by this part of the way to a place. Gives the way that was left. */
  private approach({ x: toX, y: toY }: { x: number; y: number }, share: number): number {
    const { hands, shown } = this
    const [wayX, wayY] = [near(toX - shown.x, WORLD), near(toY - shown.y, WORLD)]
    hands.x += wayX * share
    hands.y += wayY * share
    shown.x = wrap(shown.x + wayX * share, WORLD)
    shown.y = wrap(shown.y + wayY * share, WORLD)
    return Math.hypot(wayX, wayY)
  }

  /** `late`: the curvature one step before, which counts while a view changes. */
  private read(spot: Spot, late: number): void {
    const { view, game } = this
    const { player, globals } = game
    spot.x = player.camera_x
    spot.y = player.camera_y
    spot.angle = player.camera_angle
    spot.curvature = view.curvature
    // While the view changes, the original draws with the size and pitch it put into the record
    // before the last step (0047f480)
    spot.scale = player.camera_scale
    spot.pitch = player.camera_pitch
    spot.nextScale = view.scale
    spot.nextPitch = view.pitch
    const isLate = spot.scale !== view.scale || spot.pitch !== view.pitch
    spot.lateCurvature = isLate ? late : view.curvature
    spot.centreX = view.centre_offset_x
    spot.centreY = view.centre_offset_y
    spot.horizon = view.horizon_row
    // Never 0 in the world view, also where it lies flat
    spot.globe = globals.draw_mode === GLOBE ? Math.max(1 - globals.globe_flat / FLAT, 0.001) : 0
  }
}
