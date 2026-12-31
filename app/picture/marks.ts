import { type Game, MOST_OBJECTS as IDS } from '../../bridge/game.ts'
import type { GameFunction } from '../../bridge/engine.ts'
import type { Records } from '../../bridge/names.ts'
import { SPELL_IN_HAND } from '../../bridge/situation.ts'
import type { Moment } from '../parts.ts'
import { type Banks, EFFECTS, offsets } from './banks.ts'
import type { Colours } from './colours.ts'
import { FOG, SEEN } from './dots.ts'
import { ALPHA, type Flat, PICTURE, rgb, SHAPE } from './flat.ts'
import { Moving } from './moving.ts'
import type { Stage } from './stage.ts'
import { twice } from './twice.ts'

/** `object.class` */
const [PERSON, BUILDING, CREATURE, VEHICLE, SCENERY, EFFECT, HELPER] = [1, 2, 3, 4, 5, 7, 10]
/** Models of people. The Angel of Death is the eighth. */
const [WILD, BRAVE, WARRIOR, PREACHER, SPY, FIREWARRIOR, SHAMAN, ANGEL] = [1, 2, 3, 4, 5, 6, 7, 8]
const TOWER = 4
const [STONE_HEAD, REINCARNATION_SITE] = [9, 12]
/** Effects. Swarm shows six insects: itself and five at places beside it. */
const [BLAST_RING, SMOKE, FIRE, BLACK_SMOKE, SWARM] = [2, 3, 4, 10, 27]
const [INSECTS, INSECT_PLACES] = [5, 0x76]
const FIGHT = 8
/** Bits of a cell's flags. */
const [BLOCKED, PREVIEW, FOOTPRINT, PLAN] = [0x100, 0x80, 0x200, 0x400]
/** `flags2`, `flags4` and `render_flags` of objects. */
const [INSIDE, SHOWN_INSIDE, AWAY, HIDDEN, UNSEEN] = [0x800000, 0x20000, 0x40000000, 0x10, 0x20000]
const INVISIBLE = 0x800
const SEE_THROUGH = 0x4000
/** `scenery_type.flags`, `vehicle_type.flags`, `spell_type.flags2`, `building.state` */
const [GIVES_WOOD, FLIES, NO_RING, STANDS] = [4, 1, 0x80, 2]

/** Pictures of HFX. Rings of all sizes: filled, then only their edge. */
const [FILLED, RING] = [1500, 1519]
const LARGEST = 18
const FIGHT_PICTURE = 59
const NOTHING = 0x650
/** Kinds of marks, in the order in which they are painted. */
const [SITES, TREES, CREATURES, PEOPLE, DOTS, BLASTS, TRAILS, FIGHTS] = [0, 1, 2, 3, 4, 5, 6, 7]
const KINDS = 8
/** Numbers of colours in `global_palette_indexes`. */
const [DARK, GREEN, GREY, DARK_GREY] = [1, 3, 9, 10]
/** `cell.first_object`, `cell.building`; colour and size of a blast ring; ids are smaller. */
const [FIRST_OBJECT, CELL_BUILDING, BLAST_COLOUR, BLAST_SIZE] = [6, 8, 0x68, 0x6c]
/** Bytes of a `draw_type`. Values of `palette`: up to here the normal one, then tints up to here. */
const [DRAW_TYPE, PLAIN_PALETTE, MOST_TINTS] = [11, -16, 15]
/** Buildings by model. Huts have one for each number of people inside. */
const BUILDINGS: Record<number, number> = {
  1: 0x86,
  2: 0x8a,
  3: 0x8f,
  4: 0x78,
  5: 0xa6,
  6: 0xa7,
  7: 0xa4,
  8: 0xa5,
  13: 0xa8,
  15: 0xa9,
  17: 0x43b,
  18: 0x79,
  19: 0x95,
}
const [OTHER_BUILDING, HUTS] = [0x434, 3]
/** A tower by who stands on it, from Brave to Shaman. */
const TOWERS = [0xa3, 0x74, 0x76, 0x77, 0x75, 0x85]
/** Boats of the four tribes, then their balloons. */
const VEHICLES = 0x7d
const HEADS: Record<number, number> = { 1: 0x7b, 2: 0x7c, 4: 0x7a, 5: 0x7b }

/** Opacity of what the player sees though it is invisible, and of triangles then. */
const [GHOST, GHOST_TRIANGLE] = [85 / 255, 128 / 255]
/** Points of a circle. */
const STEPS = 32
/** Radius around enemy Towers, and how far a Preacher on a Tower reaches, in units of the map. */
const [ENEMY_VIEW, PREACHES] = [0x400, 0x500]
/** The ring around a spell pulses about twice a second, 2048 is once around. */
const PULSE = 4000

/** The picture of a building over it, see `Marks.icon`. */
interface Icon {
  id: number
  picture: number
  x: number
  y: number
  width: number
  height: number
  colour: number
  rank: number
  /** How far it is from the edge of the ball: 0 where it is gone, 1 where all of it shows. */
  near: number
}
const NO_ICON: Icon = {
  id: 0,
  picture: 0,
  x: 0,
  y: 0,
  width: 0,
  height: 0,
  colour: 0,
  rank: 0,
  near: 1,
}
/** Where it can go when another one is there, in parts of its size. */
const ASIDE = [
  [0, 0],
  [0.6, 0],
  [-0.6, 0],
  [0, -0.7],
  [0, 0.7],
  [0.6, -0.6],
  [-0.6, -0.6],
] as const
/** Two are apart if their middles are farther from each other than this part of their sizes. */
const TOUCH = 0.86
/**
 * One keeps its place aside while it does not lie more than this on others, and goes back over what it means only
 * once there is so much room. Else it would hop to and fro while the ball turns.
 */
const [STAYS, RETURNS] = [0.7, 1.05]
/** Seconds to 1/e in which one slides to another place. */
const SLIDES = 0.16
/** So faint ones are in nobody's way. */
const FAINT = 0.3
/** Seconds to 1/e in which one comes or goes. */
const COMES = 0.12
/** The edge in the colour of the tribe, in units. */
const EDGES = [
  [-1.3, 0],
  [1.3, 0],
  [0, -1.3],
  [0, 1.3],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const

/** The world view, or the ball of 2D-HD. Places on the screen are units, and good until the next one is asked for. */
export interface OnScreen {
  /** Point of the map in the middle, and cells from there to the edge. */
  readonly x: number
  readonly y: number
  readonly edge: number
  /** The disc on the screen. */
  readonly centre: { x: number; y: number }
  readonly radius: number
  readonly flat: number
  shows(x: number, y: number): boolean
  locate(x: number, y: number): { x: number; y: number }
  /** Where the picture of what stands there has its middle, if that is not on it. */
  above?(x: number, y: number): { x: number; y: number }
  /** After `above`: 0 at the edge of the ball, where it leaves the view, and 1 a little before it. */
  near?(): number
  /** The corner of a cell, that may lie beyond the edge. */
  clamped(x: number, y: number): { x: number; y: number }
}

/**
 * Everything that lies on the globe: ranges, tinted cells, pictures of buildings and vehicles,
 * and marks for people, trees and effects. The original goes over the cells of the disc and
 * collects the marks by kind; of one kind the first is on top.
 */
export class Marks {
  private readonly game: Game
  private readonly banks: Banks
  private readonly colours: Colours
  private readonly moving: Moving
  private readonly disc: OnScreen
  private readonly flat: Flat
  private readonly exact: boolean
  private readonly at
  /**
   * By model: colour of creatures, which scenery is a tree, which vehicle a boat, and which spell
   * shows how far it reaches.
   */
  private creatures: number[] = []
  private trees: boolean[] = []
  private boats: boolean[] = []
  private ringed: boolean[] = []
  private tribes: Records['tribe'][] = []
  /** For people on a Tower. */
  private places = 0
  /** The marks as they are found: kind, address of the object, place on the screen. */
  private kinds = new Uint8Array(512)
  private objects = new Int32Array(512)
  private left = new Float32Array(512)
  private top = new Float32Array(512)
  private count = 0
  /** Buildings with a cell on the globe that may be seen, by id. */
  private readonly standing = new Uint8Array(2048)
  private turnPart = 1
  /** Pictures over what they mean, and by id how much of each shows. */
  private readonly icons: Icon[] = []
  private iconCount = 0
  private readonly shares = new Float32Array(IDS + 48)
  /** By id too: its place in ASIDE, and how far aside it is on its way there, in parts of its size. */
  private readonly slots = new Uint8Array(IDS + 48)
  private readonly aside = new Float32Array(2 * (IDS + 48))
  /** So much of the marks shows, and whether one sees how far Towers and spells reach. */
  fades = { people: 1, buildings: 1, ranges: true }
  /** Asked for each object, so found once per picture. */
  private showsIcon!: GameFunction
  private shownTribe!: GameFunction
  private copiedTribe!: GameFunction
  private showsSpy!: GameFunction
  /** Pixels of the display in a unit while the globe rests, or 0. */
  private pixels = 0
  private readonly before = { x: 0, y: 0, flat: 0 }
  private pulse = 0
  /** The points of a circle on the screen, and which of them are on the globe. */
  private readonly pointX = new Float32Array(STEPS + 1)
  private readonly pointY = new Float32Array(STEPS + 1)
  private readonly shown = new Uint8Array(STEPS + 1)
  /** Place of an object, found by `locate`. */
  private x = 0
  private y = 0

  constructor(
    stage: Pick<Stage, 'game' | 'banks' | 'colours' | 'things' | 'exact'> & { disc: OnScreen },
    flat: Flat
  ) {
    const { game } = stage
    this.game = game
    this.banks = stage.banks
    this.colours = stage.colours
    this.moving = new Moving(stage)
    this.exact = stage.exact
    this.disc = stage.disc
    this.flat = flat
    this.at = {
      ...offsets(game, 'object'),
      ...offsets(game, 'person'),
      ...offsets(game, 'building'),
      ...offsets(game, 'scenery'),
      ...offsets(game, 'blast_wave'),
    }
  }

  mission(): void {
    const { game } = this
    this.creatures = game.list('creature_types', 'creature_type').map(type => type.colour)
    this.trees = game
      .list('scenery_types', 'scenery_type')
      .map(type => (type.flags & GIVES_WOOD) !== 0)
    this.boats = game.list('vehicle_types', 'vehicle_type').map(type => !(type.flags & FLIES))
    this.ringed = game.list('spell_table', 'spell_type').map(type => !(type.flags2 & NO_RING))
    this.tribes = [0, 1, 2, 3].map(number => game.tribe(number))
    this.places = game.list('building_types', 'building_type')[TOWER]!.slots
  }

  draw({ dt, turnPart, screen }: Moment): void {
    const { game, disc, before } = this
    const { globe_ring_angle, sky_tick_counter } = game.globals
    this.showsIcon = game.engine.occupant('can_show_unit_icon')
    this.shownTribe = game.engine.occupant('shown_tribe')
    this.copiedTribe = game.engine.occupant('copied_tribe')
    this.showsSpy = game.engine.occupant('spy_disguise_pending')
    const rests = disc.x === before.x && disc.y === before.y && disc.flat === before.flat
    this.pixels = rests ? screen.scale : 0
    before.x = disc.x
    before.y = disc.y
    before.flat = disc.flat
    this.turnPart = turnPart
    this.pulse = this.exact
      ? globe_ring_angle + (sky_tick_counter >> 4)
      : (this.pulse + dt * PULSE) % 2048
    const { flat, fades } = this
    flat.fade = fades.people
    if (fades.ranges) this.ranges()
    this.count = 0
    this.standing.fill(0)
    flat.fade = fades.buildings
    this.cells()
    this.iconCount = 0
    if (fades.buildings) this.pictures()
    flat.fade = fades.people
    this.collected()
    flat.fade = fades.buildings
    if (this.iconCount) this.arrange(dt)
  }

  /** Towers with their view, and how far a spell in hand reaches (0041d730). */
  private ranges(): void {
    const { game, at } = this
    const { data } = game.engine
    const { player_tribe: own, pointer_tool, selected_spell, pointed_spell } = game.globals
    for (let number = 0; number < 4; number++) {
      const tribe = this.tribes[number]!
      if (!tribe.active) continue
      let tower = tribe.buildings
      for (; tower; tower = data.getUint32(tower + at.next_in_list, true)) {
        if (data.getUint8(tower + at.model) !== TOWER) continue
        const x = data.getUint16(tower + at.x, true)
        const y = data.getUint16(tower + at.y, true)
        if (number === own) this.ownTower(tower, x, y)
        else if (this.seen(x, y)) this.circle(x, y, ENEMY_VIEW, number)
      }
    }
    const { shaman } = this.tribes[own]!
    const spell = pointer_tool === SPELL_IN_HAND ? selected_spell : pointed_spell
    if (!shaman || !spell || !this.ringed[spell]) return
    this.locate(shaman)
    const range = game.engine.call('spell_range', shaman, own, spell)
    const angle = (this.pulse * Math.PI) / 1024
    this.ring(this.x, this.y, range, own, (Math.floor(Math.sin(angle) * 64) + 128) / 255)
  }

  private ownTower(tower: number, x: number, y: number): void {
    const { game, at } = this
    const { engine } = game
    const own = game.globals.player_tribe
    this.circle(x, y, (engine.call('tower_view_radius', tower) || 2) * 512, own)
    const person = this.living(engine.data.getUint16(tower + at.occupants, true))
    const model = person && engine.data.getUint8(person + at.model)
    if (model === PREACHER) this.ring(x, y, PREACHES, own, 1)
    if (model === FIREWARRIOR)
      this.ring(x, y, engine.call('firewarrior_range', person) << 8, own, 1)
  }

  /** A filled circle in the colour of a tribe. */
  private circle(x: number, y: number, radius: number, tribe: number): void {
    const { disc, flat, pointX, pointY, shown } = this
    const number = this.tint(tribe)
    const colour = this.mixed(number)
    this.trace(x, y, radius)
    const { x: middleX, y: middleY } = disc.locate(x, y)
    const inside = disc.shows(x, y)
    for (let i = 0; i < STEPS; i++) {
      const ax = pointX[i]!
      const ay = pointY[i]!
      const bx = pointX[i + 1]!
      const by = pointY[i + 1]!
      // Beyond the edge it folds back
      const front = (bx - ax) * (middleY - by) <= (by - ay) * (middleX - bx)
      if (front && (inside || shown[i] || shown[i + 1]))
        flat.triangle(middleX, middleY, ax, ay, bx, by, colour, opacityOf(number))
    }
  }

  private ring(x: number, y: number, radius: number, tribe: number, opacity: number): void {
    const { game, pointX, pointY, shown } = this
    const colour = this.colour(game.engine.bytes[game.globals.tribe_icon_offset - 2 + 4 * tribe]!)
    this.trace(x, y, radius)
    for (let i = 0; i < STEPS; i++) {
      if (!shown[i] && !shown[i + 1]) continue
      this.line(pointX[i]!, pointY[i]!, pointX[i + 1]!, pointY[i + 1]!, 2, colour, opacity)
    }
  }

  /** The points of a circle on the map, with the original's table (0049bb20). */
  private trace(x: number, y: number, radius: number): void {
    const { disc, game } = this
    const { data } = game.engine
    const { sine_table, cosine_table } = game.globals
    for (let i = 0; i <= STEPS; i++) {
      const angle = 4 * (((i % STEPS) * 2048) / STEPS)
      const toX = x + Math.floor((data.getInt32(cosine_table + angle, true) * radius) / 65536)
      const toY = y + Math.floor((data.getInt32(sine_table + angle, true) * radius) / 65536)
      const { x: right, y: down } = disc.locate(toX, toY)
      this.pointX[i] = right
      this.pointY[i] = down
      this.shown[i] = Number(disc.shows(toX, toY))
    }
  }

  /** The cells of the disc, row by row: ground under buildings, and what stands there. */
  private cells(): void {
    const { game, disc } = this
    const { data } = game.engine
    const start = game.state.cells
    // The original goes in steps of 2 from half a cell of the camera, and asks there
    const [halfX, halfY] = [disc.x & 256, disc.y & 256]
    const fog = (game.globals.level_flags & FOG) !== 0
    const [left, top] = [Math.floor(disc.x / 512), Math.floor(disc.y / 512)]
    const reach = Math.ceil(disc.edge)
    for (let row = top - reach; row <= top + reach; row++) {
      for (let column = left - reach; column <= left + reach; column++) {
        const cell = start + 16 * ((row & 127) * 128 + (column & 127))
        const flags = data.getUint32(cell, true)
        const isBuilt = flags & (PREVIEW | FOOTPRINT | PLAN) && (!fog || flags & SEEN)
        const first = data.getUint16(cell + FIRST_OBJECT, true)
        if (!isBuilt && !first) continue
        if (!disc.shows(column * 512 + halfX, row * 512 + halfY)) continue
        if (isBuilt) this.building(cell, column * 512, row * 512, flags)
        if (first) this.sort(cell, first)
      }
    }
  }

  /** The ground under a building, a plan or a new building (0041edb0). */
  private building(cell: number, x: number, y: number, flags: number): void {
    const { game, at, disc, flat } = this
    const { data } = game.engine
    let tribe = game.globals.player_tribe
    let solid = false
    if (flags & PREVIEW) solid = (flags & BLOCKED) !== 0 && (game.state.order_turn & 1) !== 0
    else {
      const id = data.getUint16(cell + CELL_BUILDING, true) & 0x3ff
      const building = data.getUint32(game.globals.object_by_id + 4 * id, true)
      if (!building) return
      if (flags & FOOTPRINT) {
        if (!this.showsIcon(building, cell)) return
        this.standing[id] = 1
      }
      tribe = data.getInt8(building + at.tribe)
    }
    const { x: ax, y: ay } = disc.clamped(x, y)
    const { x: bx, y: by } = disc.clamped(x + 512, y)
    const { x: cx, y: cy } = disc.clamped(x + 512, y + 512)
    const { x: dx, y: dy } = disc.clamped(x, y + 512)
    // Folded over at the edge
    if ((cy - by) * (bx - ax) > (cx - bx) * (by - ay)) return
    if ((dy - cy) * (cx - ax) > (dx - cx) * (cy - ay)) return
    if (solid) flat.quad(ax, ay, bx, by, cx, cy, dx, dy, this.basic(GREY))
    else {
      const number = this.tint(tribe)
      flat.quad(ax, ay, bx, by, cx, cy, dx, dy, this.mixed(number), opacityOf(number))
    }
  }

  /** Sort the objects of a cell by kind (0041deb0). */
  private sort(cell: number, first: number): void {
    const { game, at } = this
    const { data, bytes } = game.engine
    const table = game.globals.object_by_id
    for (let id = first, left = IDS; id && left; left--) {
      const object = data.getUint32(table + 4 * id, true)
      if (!object) return
      id = data.getUint16(object + at.cell_next, true)
      const kind = bytes[object + at.class]!
      const model = bytes[object + at.model]!
      if (
        data.getUint16(object + at.render_flags, true) & HIDDEN ||
        data.getUint32(object + at.flags4, true) & UNSEEN
      ) {
        if (kind === PERSON && model === ANGEL) this.collect(PEOPLE, object)
        if (kind === HELPER && model === FIGHT) this.collect(FIGHTS, object)
        continue
      }
      const mark = this.kindOf(object, kind, model)
      if (mark < 0 || !this.showsIcon(object, cell)) continue
      this.collect(mark, object)
      if (mark !== DOTS) continue
      const { x, y } = this
      for (let i = 0; i < INSECTS; i++) {
        const place = object + INSECT_PLACES + 4 * i
        this.x = x + data.getInt16(place, true)
        this.y = y + data.getInt16(place + 2, true)
        this.push(DOTS, object)
      }
    }
  }

  private kindOf(object: number, kind: number, model: number): number {
    const { data } = this.game.engine
    if (kind === PERSON) return data.getUint32(object + this.at.flags2, true) & INSIDE ? -1 : PEOPLE
    if (kind === CREATURE) return CREATURES
    if (kind === SCENERY)
      return model === REINCARNATION_SITE ? SITES : this.trees[model] ? TREES : -1
    if (kind !== EFFECT) return -1
    if (model === BLAST_RING) return BLASTS
    if (model === SMOKE || model === FIRE || model === BLACK_SMOKE) return TRAILS
    return model === SWARM ? DOTS : -1
  }

  private collect(kind: number, object: number): void {
    this.locate(object)
    this.push(kind, object)
  }

  private push(kind: number, object: number): void {
    const { x, y } = this.placed()
    if (this.count === this.kinds.length) {
      this.kinds = twice(this.kinds)
      this.objects = twice(this.objects)
      this.left = twice(this.left)
      this.top = twice(this.top)
    }
    const i = this.count++
    this.kinds[i] = kind
    this.objects[i] = object
    this.left[i] = x
    this.top[i] = y
  }

  private locate(object: number): void {
    const { moving } = this
    moving.locate(object, this.turnPart)
    this.x = moving.x
    this.y = moving.y
  }

  /** Where the point found by `locate` is on the screen. What stands still is sharp. */
  private placed(): { x: number; y: number } {
    const { disc, moving, pixels } = this
    const place = disc.locate(this.x, this.y)
    if (pixels && moving.still) {
      place.x = Math.round(place.x * pixels) / pixels
      place.y = Math.round(place.y * pixels) / pixels
    }
    return place
  }

  /** Buildings, vehicles and Stone Heads. Toward the edge they shrink to half their size. */
  private pictures(): void {
    const { game, at, disc, flat, banks, exact } = this
    const { data } = game.engine
    const { width: widths, height: heights } = banks.pictures[EFFECTS]!
    const fog = (game.globals.level_flags & FOG) !== 0
    let object = game.globals.objects_active
    for (; object; object = data.getUint32(object + at.next, true)) {
      const picture = this.pictureOf(object)
      if (picture < 0) continue
      if (
        data.getUint32(object + at.flags4, true) & AWAY &&
        !(data.getUint32(object + at.flags2, true) & SHOWN_INSIDE)
      )
        continue
      this.locate(object)
      if (fog && !this.seen(this.x, this.y)) continue
      const isBuilding = data.getUint8(object + at.class) === BUILDING
      if ((!isBuilding || disc.above) && !disc.shows(this.x, this.y)) continue
      if (disc.above) {
        this.icon(object, picture, isBuilding)
        continue
      }
      const { x, y } = this.placed()
      let [width, height] = [widths[picture]!, heights[picture]!]
      const [right, down] = [width >> 1, height >> 1]
      const far =
        ((x - right - disc.centre.x) ** 2 + (y - down - disc.centre.y) ** 2) / disc.radius ** 2
      let [left, top] = [x - right, y - down]
      if (far > 0.5) {
        const size = 1.5 - Math.min(far, 1)
        width = exact ? Math.floor(width * size) : width * size
        height = exact ? Math.floor(height * size) : height * size
        left = x - (exact ? width >> 1 : width / 2)
        top = y - (exact ? height >> 1 : height / 2)
      }
      flat.picture(picture, left, top, 1, PICTURE, 0xffffff, width, height)
    }
  }

  /**
   * On the ball of 2D-HD a picture stands over what it means, in its own size and with an edge in the colour of the
   * tribe. Where several would lie on each other they move aside, or the most important one stays.
   */
  private icon(object: number, picture: number, isBuilding: boolean): void {
    const { game, at, disc, icons, banks } = this
    const { data, bytes } = game.engine
    const id = data.getUint16(object + at.id, true)
    const tribe = data.getInt8(object + at.tribe)
    const { x, y } = disc.above!(this.x, this.y)
    const icon = (icons[this.iconCount++] ??= { ...NO_ICON })
    icon.id = id
    icon.picture = picture
    icon.x = x
    icon.y = y
    icon.near = disc.near?.() ?? 1
    icon.width = banks.pictures[EFFECTS]!.width[picture]!
    icon.height = banks.pictures[EFFECTS]!.height[picture]!
    // Vehicles have a picture for each tribe, and Heads belong to nobody
    icon.colour = isBuilding && tribe >= 0 ? this.tribeColour(tribe) : -1
    const model = bytes[object + at.model]!
    icon.rank = (isBuilding ? (model <= HUTS ? model : model === TOWER ? 0 : 5) : 4) * IDS + id
  }

  private arrange(dt: number): void {
    const { flat, icons, iconCount, shares, slots, aside, pixels } = this
    const share = 1 - Math.exp(-dt / COMES)
    const slide = 1 - Math.exp(-dt / SLIDES)
    const placed: Icon[] = []
    for (const icon of icons.slice(0, iconCount).toSorted((a, b) => b.rank - a.rank)) {
      const { x, y, width, height, id, picture, colour, near } = icon
      const slot = this.slotOf(icon, placed)
      const isFree = slot >= 0
      if (isFree) slots[id] = slot
      const [right, down] = ASIDE[slots[id]!]!
      icon.x = x + right * width
      icon.y = y + down * height
      if (isFree && near > FAINT) placed.push(icon)
      // Who comes is at his place at once
      const way = shares[id]! < 0.02 ? 1 : slide
      const across = (aside[2 * id]! += (right - aside[2 * id]!) * way)
      const along = (aside[2 * id + 1]! += (down - aside[2 * id + 1]!) * way)
      shares[id]! += (Number(isFree) - shares[id]!) * share
      const shown = shares[id]! * near
      if (shown < 0.02) continue
      let [left, top] = [x + (across - 0.5) * width, y + (along - 0.5) * height]
      if (pixels)
        [left, top] = [left, top].map(one => Math.round(one * pixels) / pixels) as [number, number]
      if (colour >= 0)
        for (const [toRight, toDown] of EDGES)
          flat.picture(picture, left + toRight, top + toDown, shown, SHAPE, colour)
      flat.picture(picture, left, top, shown)
    }
  }

  /** The place in ASIDE where an icon lies on none of these, or -1. It stays where it is while it can. */
  private slotOf({ x, y, width, height, id }: Icon, placed: readonly Icon[]): number {
    const isFree = (slot: number, touch: number) => {
      const [right, down] = ASIDE[slot]!
      return placed.every(
        other =>
          Math.abs(other.x - x - right * width) > ((other.width + width) / 2) * touch ||
          Math.abs(other.y - y - down * height) > ((other.height + height) / 2) * touch
      )
    }
    const now = this.slots[id]!
    if (now && isFree(0, RETURNS)) return 0
    if (isFree(now, STAYS)) return now
    return ASIDE.findIndex((_, slot) => isFree(slot, TOUCH))
  }

  /** The picture of HFX for a building, vehicle or Head that is seen, or -1. */
  private pictureOf(object: number): number {
    const { game, at } = this
    const { data, bytes } = game.engine
    const model = bytes[object + at.model]!
    switch (bytes[object + at.class]) {
      case BUILDING: {
        if (!this.standing[data.getUint16(object + at.id, true)]) return -1
        if (bytes[object + at.state] !== STANDS) return -1
        if (model === TOWER) return this.towerPicture(object)
        const own = data.getInt8(object + at.tribe) === game.globals.player_tribe
        const inside = own && model <= HUTS ? data.getInt8(object + at.inside) : 0
        return (BUILDINGS[model] ?? OTHER_BUILDING) + inside
      }
      case VEHICLE:
        return VEHICLES + (this.boats[model] ? 0 : 4) + data.getInt8(object + at.tribe)
      case SCENERY:
        return model === STONE_HEAD ? (HEADS[bytes[object + at.head_look]!] ?? -1) : -1
      default:
        return -1
    }
  }

  private towerPicture(tower: number): number {
    const { game, at } = this
    const { data, bytes } = game.engine
    let picture = BUILDINGS[TOWER]!
    if (!bytes[tower + at.inside]) return picture
    for (let i = 0; i < this.places; i++) {
      const person = this.living(data.getUint16(tower + at.occupants + 2 * i, true))
      if (person) picture = TOWERS[bytes[person + at.model]! - BRAVE] ?? picture
    }
    return picture
  }

  /** People, trees, effects and fights (0041e5b0). */
  private collected(): void {
    for (let kind = 0; kind < KINDS; kind++) {
      for (let i = this.count - 1; i >= 0; i--) {
        if (this.kinds[i] === kind) this.mark(kind, this.objects[i]!, this.left[i]!, this.top[i]!)
      }
    }
  }

  private mark(kind: number, object: number, x: number, y: number): void {
    const { game, at, flat } = this
    const { data, bytes } = game.engine
    switch (kind) {
      case SITES: {
        const { tribe_palette } = game.globals
        const colour = this.colour(bytes[tribe_palette + 5 * data.getInt8(object + at.tribe)]!)
        this.disk(FILLED, x, y, 3, this.basic(GREY))
        this.disk(RING, x, y, 3, colour)
        this.disk(RING, x, y, 2, colour)
        return
      }
      case TREES:
        flat.triangle(x - 4, y + 3, x - 1, y - 4, x + 3, y + 3, this.basic(DARK))
        flat.triangle(x - 3, y + 2, x, y - 3, x + 2, y + 2, this.basic(GREEN))
        return
      case CREATURES: {
        const colour = this.colour(this.creatures[bytes[object + at.model]!]!)
        return flat.rectangle(x, y, x + 2, y + 2, colour)
      }
      case PEOPLE:
        return this.person(object, x, y)
      case DOTS:
        return flat.rectangle(x, y, x + 2, y + 2, this.basic(DARK))
      case BLASTS: {
        const colour = this.colour(bytes[object + BLAST_COLOUR]!)
        return this.disk(RING, x, y, data.getInt16(object + BLAST_SIZE, true), colour)
      }
      case TRAILS:
        return this.trail(object, x, y)
      case FIGHTS: {
        if (!(bytes[object + at.counter]! & 4)) return
        const { width, height } = this.banks.pictures[EFFECTS]!
        const left = x - (width[FIGHT_PICTURE]! >> 1)
        return flat.picture(FIGHT_PICTURE, left, y - height[FIGHT_PICTURE]!)
      }
    }
  }

  private trail(object: number, x: number, y: number): void {
    const { game, at, banks, flat } = this
    const { data, bytes } = game.engine
    const type = game.globals.draw_types + DRAW_TYPE * bytes[object + at.draw_type]!
    const moves = data.getInt8(type + 1) > 1
    const step = moves ? data.getUint16(object + at.frame_time, true) >> 2 : 0
    const picture = data.getInt16(object + at.sprite, true) + step
    const palette = data.getInt8(object + at.palette)
    if (picture === NOTHING || palette > MOST_TINTS) return
    const { width, height } = banks.pictures[EFFECTS]!
    const [left, top] = [x - (width[picture]! >> 1), y - height[picture]!]
    if (palette > PLAIN_PALETTE) {
      flat.picture(picture, left, top, 1, ALPHA, this.colour(banks.tint(palette)))
      return
    }
    const thin = data.getUint16(object + at.render_flags, true) & SEE_THROUGH
    flat.picture(picture, left, top, thin ? GHOST : 1)
  }

  /** A person by what he is (0041f680). A foreign Spy looks like a Brave of the tribe he shows. */
  private person(object: number, x: number, y: number): void {
    const { game, at, flat } = this
    const { engine, state } = game
    const { data, bytes } = engine
    const own = data.getInt8(object + at.tribe)
    const mine = own === game.globals.player_tribe
    let tribe = own
    let model = bytes[object + at.model]!
    if (model === SPY) {
      if (!mine) {
        model = BRAVE
        tribe = this.shownTribe(object)
      } else if (!this.showsSpy(object) || !(state.turn & 2)) {
        tribe = this.copiedTribe(object)
      }
    }
    const colour =
      model === WILD
        ? this.basic(DARK_GREY)
        : this.colour(bytes[game.globals.tribe_icon_offset - 2 + 4 * tribe]!)
    const dark = this.basic(DARK)
    const hidden = mine && data.getUint32(object + at.flags4, true) & INVISIBLE
    const thin = hidden ? GHOST : 1
    const thinner = hidden ? GHOST_TRIANGLE : 1
    switch (model) {
      case WILD:
      case BRAVE:
      case SHAMAN:
      case ANGEL: {
        const size = model === ANGEL ? 6 : model === SHAMAN ? 4 : 3
        this.disk(FILLED, x, y, size, colour, thin)
        return this.disk(RING, x, y, size, dark, thin)
      }
      case WARRIOR:
        flat.triangle(x - 3, y, x, y - 3, x + 3, y, colour, thinner)
        flat.triangle(x - 3, y, x, y + 3, x + 3, y, colour, thinner)
        this.line(x - 3, y, x, y - 3, 1, dark, thin)
        this.line(x, y - 3, x + 3, y, 1, dark, thin)
        this.line(x + 3, y, x, y + 3, 1, dark, thin)
        return this.line(x, y + 3, x - 3, y, 1, dark, thin)
      case PREACHER:
        flat.rectangle(x - 4, y - 2, x + 4, y + 2, colour, thin)
        flat.rectangle(x - 2, y - 4, x + 2, y + 4, colour, thin)
        this.frame(x - 4, y - 2, x + 4, y + 2, dark, thin)
        return this.frame(x - 2, y - 4, x + 2, y + 4, dark, thin)
      case SPY:
        flat.triangle(x - 4, y + 4, x, y - 4, x + 4, y + 4, colour, thinner)
        this.line(x - 5, y + 4, x - 1, y - 4, 1, dark, thin)
        this.line(x - 1, y - 4, x + 3, y + 4, 1, dark, thin)
        return this.line(x + 3, y + 4, x - 5, y + 4, 1, dark, thin)
      case FIREWARRIOR:
        flat.rectangle(x - 4, y - 4, x + 4, y + 4, colour, thin)
        this.frame(x - 4, y - 4, x + 4, y + 4, dark, thin)
    }
  }

  /** A disk or a ring, 1 to 19 pixels in radius (005255b0). */
  private disk(from: number, x: number, y: number, size: number, colour: number, opacity = 1) {
    const step = Math.min(Math.max(size, 0), LARGEST)
    this.flat.picture(from + step, x - step + 1, y - step + 1, opacity, SHAPE, colour)
  }

  /** Lines just inside a rectangle. */
  private frame(
    left: number,
    top: number,
    right: number,
    bottom: number,
    colour: number,
    opacity: number
  ): void {
    const { flat } = this
    flat.rectangle(left, top, right, top + 1, colour, opacity)
    flat.rectangle(right - 1, top, right, bottom, colour, opacity)
    flat.rectangle(left, bottom - 1, right, bottom, colour, opacity)
    flat.rectangle(left, top, left + 1, bottom, colour, opacity)
  }

  private line(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    width: number,
    colour: number,
    opacity: number
  ): void {
    const length = (2 * Math.hypot(toX - fromX, toY - fromY)) / width || 1
    const x = (toY - fromY) / length
    const y = (fromX - toX) / length
    const whole = this.exact ? Math.ceil : same
    this.flat.quad(
      whole(fromX + x),
      whole(fromY + y),
      whole(toX + x),
      whole(toY + y),
      whole(toX - x),
      whole(toY - y),
      whole(fromX - x),
      whole(fromY - y),
      colour,
      opacity
    )
  }

  private seen(x: number, y: number): boolean {
    const { engine, state, globals } = this.game
    const cell = (((y >> 9) & 127) * 128 + ((x >> 9) & 127)) * 16
    return !(globals.level_flags & FOG) || (engine.bytes[state.cells + cell]! & SEEN) !== 0
  }

  /** Address of a person who still lives, or 0. */
  private living(id: number): number {
    const { engine, globals } = this.game
    const object = id && engine.data.getUint32(globals.object_by_id + 4 * id, true)
    if (!object || engine.data.getUint32(object + this.at.flags2, true) & 1) return 0
    return engine.bytes[object + this.at.class] ? object : 0
  }

  private tribeColour(tribe: number): number {
    const { engine, globals } = this.game
    return this.colour(engine.bytes[globals.tribe_icon_offset - 2 + 4 * tribe]!)
  }

  private colour(number: number): number {
    return rgb(this.colours, number)
  }

  /** One of the colours that every landscape has, such as DARK. */
  private basic(name: number): number {
    const { engine } = this.game
    return this.colour(engine.bytes[engine.address('global_palette_indexes') + name]!)
  }

  /** The see-through colour of a tribe: one of 16 colours, and in the low half the opacity. */
  private tint(tribe: number): number {
    const { engine, globals } = this.game
    return engine.bytes[globals.tribe_icon_offset + 4 * tribe]!
  }

  private mixed(tint: number): number {
    const { engine, globals } = this.game
    return this.colour(engine.bytes[globals.al0_mem + (tint | 15) * 256]!)
  }
}

const opacityOf = (tint: number) => ((tint & 15) * 16) / 255
const same = (value: number) => value
