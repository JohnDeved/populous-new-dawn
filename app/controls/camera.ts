import type { Game } from '../../game/game.ts'
import type { Records } from '../../game/names.ts'
import { GLOBE } from '../../game/situation.ts'
import type { Camera } from '../parts.ts'
import { type Drag, Hands, NO_DRAG } from './hands.ts'
import { type Changing, Views } from './views.ts'
import { FINGERS, LED, Zoom } from './zoom.ts'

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
/** The free zoom moves the camera toward the pointer no faster than this in a picture. */
const LONGEST = 1500
/** Seconds to 1/e of the way between the free zoom and the way of the rules to the world view. */
const LEAVES = 0.08

type Field = Exclude<keyof Changing, 'preset' | 'shake' | 'back' | 'radius'>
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
 * The camera as it is shown. The rules move it with each tick, for flights, people it
 * follows, changes of the view, scripts and the globe. That is shown one tick late, blended.
 * What the player's hands move is shown at once and handed to the rules with the next tick,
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
  /** Before and after the last tick, and the way that the rules made in it. */
  private readonly old = nowhere()
  private readonly now = nowhere()
  private readonly step = nowhere()
  private ticked = false
  /** What the hands have moved in this tick. */
  private readonly given = { x: 0, y: 0, angle: 0 }
  /** The portrait person at the end of the shown turn, and his way in it if he has walked it. */
  private readonly person = { id: 0, x: 0, y: 0, wayX: 0, wayY: 0, known: false }
  /** The rules have the camera on that person, and the last picture showed it there. */
  private follows = false
  private onPerson = false
  /** What is shown apart from the place in the rules, and the part of it that fades. */
  private readonly apart = { x: 0, y: 0 }
  private readonly fades = { x: 0, y: 0 }
  private readonly shown: Changing = { ...nowhere(), preset: 0 }
  /** The player zooms without steps, as in 2D-HD, and not from view to view. */
  isFree = false
  readonly zoom = new Zoom()
  /** The place of the map that stays where it is while the zoom changes. */
  private toward: { x: number; y: number } | undefined
  /** How the view of the rules looks down, as the zoom knows it. It leads the zoom when it changes. */
  private led = NaN
  /** So far the way to the world view shows in place of the free zoom, 0 to 1. */
  private leaves = 0

  constructor(game: Game) {
    this.game = game
    this.views = new Views(game)
    this.state = game.state
    this.view = game.view('view_settings', game.rules.address('current_view'))
    this.globe = game.view('tex_struct_1', game.rules.address('globe_tex_struct'))
    const record = { x: 0, y: 0, angle: 0, globeX: 0, globeY: 0 }
    const mod = game.mod()
    // The rules still see the keys and drags, so they end flights and the like. Only the way
    // is ours: for a drag they find the pointer where it was
    mod.hook('step_pointer_input', {
      before: () => {
        const { globals, rules } = game
        const pointer = rules.call('pointer_position')
        globals.camera_drag_x = rules.data.getInt32(pointer, true)
        globals.camera_drag_y = rules.data.getInt32(pointer + 4, true)
      },
    })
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
        if (x || y) game.rules.call('pan_globe', x, y)
      },
    })
  }

  /** Another mission or a loaded save stands in memory. */
  mission(): void {
    this.hands.stop()
    this.views.forget()
    this.zoom.hold(0)
    this.led = NaN
    this.ticked = this.follows = this.onPerson = this.person.known = false
    this.person.id = this.apart.x = this.apart.y = this.fades.x = this.fades.y = 0
  }

  /**
   * The player's hands, once per picture: movement as bits, or the way of the mouse in units
   * of the screen while a button drags.
   */
  move(dt: number, bits: number, drag: Drag = NO_DRAG, dx = 0, dy = 0): void {
    const onGlobe = this.onGlobe()
    if (onGlobe) this.hands.move(dt, 0, bits)
    else this.hands.move(dt, this.shown.angle, bits, drag, dx, dy)
    this.fade(dt)
  }

  /** The same for fingers that hold the land: it moves by this, in units of the map. */
  pull(dt: number, x: number, y: number, turn: number): void {
    if (!this.onGlobe()) this.hands.pull(dt, this.shown.angle, x, y, turn)
    this.fade(dt)
  }

  /** The camera of the last picture. */
  get seen(): Readonly<Camera> {
    return this.shown
  }

  /** Finds out how far the hands glide on. True in the world view, where they do not. */
  private onGlobe(): boolean {
    const { draw_mode, level_flags_2, scroll_speed } = this.game.globals
    const onGlobe = draw_mode === GLOBE
    const glides = level_flags_2 & GLIDES && !onGlobe
    this.hands.keep = glides ? Math.min(255, Math.max(0, scroll_speed * 8 + 120)) / 256 : 0
    return onGlobe
  }
  private fade(dt: number): void {
    const stays = Math.exp(-dt / SLIDE)
    this.fades.x *= stays
    this.fades.y *= stays
  }

  /** Around each tick of the rules. */
  before(): void {
    this.read(this.old, this.ticked ? this.now.lateCurvature : this.view.curvature)
    this.given.x = this.given.y = this.given.angle = 0
  }
  after(): void {
    const { old, now, step, given } = this
    this.read(now, old.curvature)
    this.ticked = true
    this.follows = this.sitsOnPerson()
    for (const field of VIEW) step[field] = now[field] - old[field]
    step.x = near(now.x - old.x - given.x, WORLD)
    step.y = near(now.y - old.y - given.y, WORLD)
    step.angle = near(now.angle - old.angle - given.angle, CIRCLE)
    if (Math.hypot(step.x, step.y) > FAR) step.x = step.y = step.angle = 0
    if (Math.abs(step.angle) > SUDDEN) step.angle = 0
    // The world view at once, without the way there
    if (Math.abs(step.globe) > 0.5) step.globe = 0
    if (Math.max(Math.abs(step.curvature), Math.abs(step.scale)) > OTHER_VIEW) {
      for (const field of VIEW) step[field] = 0
    }
  }

  /** Take over the places of everything that moves with the turns. */
  turn(): void {
    const { person } = this
    const { portrait_person: id } = this.state
    const object = this.game.object(id)
    person.known = Boolean(object) && person.id === id && this.walked(object!)
    this.follows &&= person.known
    person.id = id
    if (!object) return
    person.wayX = near(object.x - person.x, WORLD)
    person.wayY = near(object.y - person.y, WORLD)
    person.x = object.x
    person.y = object.y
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
    if (!this.walked(object)) return false
    const away = Math.hypot(near(object.x - now.x, WORLD), near(object.y - now.y, WORLD))
    return away < Math.hypot(object.velocity_x, object.velocity_y) + ROUNDING
  }

  /** The camera of this picture. The result is only good until the next call. */
  at(tickPart: number, turnPart: number): Camera {
    const { now, step, hands, shown, person, apart, fades, follows } = this
    if (!this.ticked) this.read(now, this.view.curvature)
    const back = this.ticked ? tickPart - 1 : 0
    for (const field of FIELDS) shown[field] = now[field] + step[field] * back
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
    return shown
  }

  /**
   * After `at`: that camera shows more of the world, in a window which is so many times as high as wide.
   * Gives `Screen.seen` for it.
   */
  widen(wanted: number, tall: number): number {
    return this.views.widen(this.shown, wanted, tall)
  }

  /** The wheel turns, over this place of the map if there is one. `pinch`: two fingers on a trackpad. */
  turnWheel(way: number, pinch: boolean, over?: { x: number; y: number }): void {
    this.toward = over
    this.zoom.wheel(way, pinch)
  }
  /** Fingers want this place of the zoom. The land sticks to them already. */
  pinch(place: number): void {
    this.toward = undefined
    this.zoom.go(place, FINGERS)
  }
  /** A key for the zoom goes down, 1 to go out and -1 to go in, or comes up. */
  hold(way: number): void {
    this.toward = undefined
    this.zoom.hold(way)
  }

  /** The view that the rules should have now, once per tick. */
  get due(): number | undefined {
    const { zoom, game } = this
    const { view_change_left, world_view_step, vconfig_index_start, draw_mode } = game.globals
    if (!this.isFree || view_change_left || world_view_step || draw_mode === GLOBE) return undefined
    return zoom.due(vconfig_index_start)
  }
  /** The rules get this view, and nobody sees it. */
  give(preset: number): void {
    this.game.rules.call('change_display_setting', VIEW_BY_NUMBER, preset, 1)
    this.led = this.view.pitch
  }

  /** After `at`: the free zoom in place of the views of the rules. `seen`: see `Screen`. */
  free(dt: number, seen: number): number {
    const { zoom, view, shown, hands, state, game, toward } = this
    zoom.learn(this.views.all(seen))
    const { pitch } = view
    const isAway = shown.globe > 0 || zoom.isBeyond(pitch)
    if (pitch !== this.led && !isAway) {
      zoom.go(zoom.placeOf(pitch), Number.isNaN(this.led) ? 0 : LED)
      this.toward = undefined
    }
    this.led = pitch
    const share = zoom.step(dt)
    if (toward && share && !state.camera_follows && !game.globals.camera_glides) {
      const [x, y] = [
        near(toward.x - shown.x, WORLD) * share,
        near(toward.y - shown.y, WORLD) * share,
      ]
      const part = Math.min(LONGEST / Math.hypot(x, y), 1)
      hands.x += x * part
      hands.y += y * part
      shown.x = wrap(shown.x + x * part, WORLD)
      shown.y = wrap(shown.y + y * part, WORLD)
    }
    const { leaves } = this
    this.leaves =
      shown.globe > 0 ? 1 : Number(isAway) + (leaves - Number(isAway)) * Math.exp(-dt / LEAVES)
    if (this.leaves < 0.001) this.leaves = 0
    zoom.show(shown, 1 - this.leaves)
    return seen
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
