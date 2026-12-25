import type { Game } from '../../game/game.ts'
import type { Records } from '../../game/names.ts'
import type { Camera } from '../parts.ts'
import { type Drag, Hands, NO_DRAG } from './hands.ts'

/** Around the world, and around the compass. */
const [WORLD, CIRCLE] = [0x10000, 0x800]
/**
 * More than this in one tick is no movement but a jump, and nothing is blended. The fastest
 * flight makes 2048 units, the fastest turn 91, a change of view about 2100 of its scale.
 */
const [FAR, SUDDEN, OTHER_VIEW] = [2100, 128, 10_000]
/** While following: nearer than this the original puts the camera exactly on the person. */
const ON_PERSON = 64
/** `draw_mode` in the world view, and `globe_flat` when it lies flat like the ground. */
const [GLOBE, FLAT] = [2, 0x100]
/** Bit of `load_level_flags`: the ground has asked for a shaken picture. */
const SHAKEN = 0x20
/** Bit of `level_flags_2`: the camera glides on after a movement. */
const GLIDES = 0x400
/** Bit of `flags2` of a person who rides or is inside something. */
const INSIDE = 0x800

type Field = Exclude<keyof Camera, 'preset' | 'shake'>
const VIEW = ['curvature', 'scale', 'pitch', 'centreX', 'centreY', 'horizon', 'globe'] as const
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
  private readonly view: Records['vconfig_struct']
  private readonly globe: Records['tex_struct_1']
  private readonly hands = new Hands()
  /** Before and after the last tick, and the way that the rules made in it. */
  private readonly old = nowhere()
  private readonly now = nowhere()
  private readonly step = nowhere()
  private ticked = false
  /** What the hands have moved in this tick. */
  private readonly given = { x: 0, y: 0, angle: 0 }
  private readonly shaken = { x: 0, y: 0, angle: 0 }
  private shakes = false
  /** The followed person, before and after the shown turn. */
  private followed = 0
  private readonly person = { x: 0, y: 0, wayX: 0, wayY: 0 }
  private readonly shown: Camera = { ...nowhere(), preset: 0 }

  constructor(game: Game) {
    this.game = game
    this.state = game.state
    this.view = game.view('vconfig_struct', game.rules.address('current_view'))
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
    this.ticked = this.shakes = false
    this.followed = 0
  }

  /**
   * The player's hands, once per picture: movement as bits, or the way of the mouse in units
   * of the screen while a button drags.
   */
  move(dt: number, bits: number, drag: Drag = NO_DRAG, dx = 0, dy = 0): void {
    const { draw_mode, level_flags_2, scroll_speed } = this.game.globals
    const onGlobe = draw_mode === GLOBE
    const glides = level_flags_2 & GLIDES && !onGlobe
    this.hands.keep = glides ? Math.min(255, Math.max(0, scroll_speed * 8 + 120)) / 256 : 0
    if (onGlobe) this.hands.move(dt, 0, bits)
    else this.hands.move(dt, this.shown.angle, bits, drag, dx, dy)
  }

  /** Around each tick of the rules. */
  before(): void {
    const { load_level_flags, camera_shake, draw_mode } = this.game.globals
    this.read(this.old)
    this.given.x = this.given.y = this.given.angle = 0
    this.shakes = Boolean(load_level_flags & SHAKEN && camera_shake) && draw_mode !== GLOBE
  }
  after(): void {
    const { old, now, step, given, shaken } = this
    const { globals } = this.game
    this.read(now)
    this.ticked = true
    for (const field of VIEW) step[field] = now[field] - old[field]
    step.x = near(now.x - old.x - given.x, WORLD)
    step.y = near(now.y - old.y - given.y, WORLD)
    step.angle = near(now.angle - old.angle - given.angle, CIRCLE)
    if (Math.hypot(step.x, step.y) > FAR) step.x = step.y = step.angle = 0
    if (Math.abs(step.angle) > SUDDEN) step.angle = 0
    if (Math.max(Math.abs(step.curvature), Math.abs(step.scale)) > OTHER_VIEW) {
      for (const field of VIEW) step[field] = 0
    }
    // The original shakes the one picture that it draws after this tick
    if (!this.shakes) return
    shaken.x = globals.camera_shake_x
    shaken.y = globals.camera_shake_y
    shaken.angle = globals.camera_shake_heading
  }

  /** Take over the places of everything that moves with the turns. */
  turn(): void {
    const { person } = this
    const { portrait_person: id, camera_follows } = this.state
    const object = camera_follows && this.game.globals.draw_mode !== GLOBE && this.game.object(id)
    if (!object || object.flags2 & INSIDE) {
      this.followed = 0
      return
    }
    const known = this.followed === id
    person.wayX = known ? near(object.x - person.x, WORLD) : 0
    person.wayY = known ? near(object.y - person.y, WORLD) : 0
    person.x = object.x
    person.y = object.y
    this.followed = id
  }

  /** The camera of this picture. The result is only good until the next call. */
  at(tickPart: number, turnPart: number): Camera {
    const { now, step, hands, shown, person } = this
    if (!this.ticked) this.read(now)
    const back = this.ticked ? tickPart - 1 : 0
    for (const field of FIELDS) shown[field] = now[field] + step[field] * back
    if (this.followed && this.state.camera_follows) {
      // The original counts pictures since the last turn, 3 or 4 of them, so its way to the
      // next is uneven. On the person himself the camera is as smooth as he is.
      const x = person.x + person.wayX * (turnPart - 1)
      const y = person.y + person.wayY * (turnPart - 1)
      if (Math.hypot(near(shown.x - x, WORLD), near(shown.y - y, WORLD)) < ON_PERSON) {
        shown.x = x
        shown.y = y
      }
    }
    shown.x = wrap(shown.x + hands.x, WORLD)
    shown.y = wrap(shown.y + hands.y, WORLD)
    shown.angle = wrap(shown.angle + hands.angle, CIRCLE)
    shown.preset = this.game.globals.vconfig_index_start
    shown.shake = this.shakes ? this.shaken : undefined
    return shown
  }

  private read(spot: Spot): void {
    const { view, game } = this
    const { player, globals } = game
    spot.x = player.camera_x
    spot.y = player.camera_y
    spot.angle = player.camera_angle
    spot.curvature = view.curvature
    spot.scale = view.scale
    spot.pitch = view.pitch
    spot.centreX = view.centre_offset_x
    spot.centreY = view.centre_offset_y
    spot.horizon = view.horizon_row
    spot.globe = globals.draw_mode === GLOBE ? 1 - globals.globe_flat / FLAT : 0
  }
}
