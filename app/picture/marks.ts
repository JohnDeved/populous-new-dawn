import type { Game } from '../../game/game.ts'
import type { Moment } from '../parts.ts'
import { type Banks, EFFECTS, offsets } from './banks.ts'
import type { Colours } from './colours.ts'
import { type Disc, RADIUS } from './disc.ts'
import { ALPHA, type Flat, PICTURE, SHAPE } from './flat.ts'
import type { Things } from './objects.ts'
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
/** Bits of `level_flags` and of a cell's flags. */
const [FOG, SEEN, BLOCKED, PREVIEW, FOOTPRINT, PLAN] = [4, 8, 0x100, 0x80, 0x200, 0x400]
/** `flags2`, `flags4` and `render_flags` of objects. */
const [INSIDE, SHOWN_INSIDE, AWAY, HIDDEN, UNSEEN] = [0x800000, 0x20000, 0x40000000, 0x10, 0x20000]
const INVISIBLE = 0x800
const SEE_THROUGH = 0x4000
/** `unit_type_scenery.flags`, `unit_type_vehicle.flags`, `spell_type.flags2`, `building.state` */
const [GIVES_WOOD, FLIES, NO_RING, STANDS] = [4, 1, 0x80, 2]
/** `pointer_tool` */
const SPELL = 13

/** Pictures of HFX. Rings of all sizes: filled, then only their edge. */
const [FILLED, RING] = [1500, 1519]
const LARGEST = 18
const FIGHT_PICTURE = 59
const NOTHING = 0x650
/** Kinds of marks, in the order in which they are painted. */
const [SITES, TREES, CREATURES, PEOPLE, DOTS, BLASTS, TRAILS, FIGHTS] = [0, 1, 2, 3, 4, 5, 6, 7]
const KINDS = 8
/** Numbers of the colours white, dark, green, grey and dark grey in `global_palette_indexes`. */
const [DARK, GREEN, GREY, DARK_GREY] = [1, 3, 9, 10]
/** `cell.first_object`, `cell.building`; colour and size of a blast ring; ids are smaller. */
const [FIRST_OBJECT, CELL_BUILDING, BLAST_COLOUR, BLAST_SIZE, IDS] = [6, 8, 0x68, 0x6c, 2000]
/** Bytes of a `draw_type`. Values of `palette`: up to here the normal one, then tints up to here. */
const [DRAW_TYPE, PLAIN_PALETTE, MOST_TINTS] = [11, -16, 15]
/** An object this far from its shown place has just come there. */
const JUMP = 1024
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
/** Corners of a circle. */
const STEPS = 32
/** Radius around enemy Towers, and how far a Preacher on a Tower reaches, in units of the map. */
const [ENEMY_VIEW, PREACHES] = [0x400, 0x500]
/** A ring around a spell pulses twice a second, 2048 is once around. */
const PULSE = 4096

/**
 * Everything that lies on the globe: ranges, tinted cells, pictures of buildings and vehicles,
 * and marks for people, trees and effects. The original goes over the cells of the disc and
 * collects the marks by kind; of one kind the first is on top.
 */
export class Marks {
  private readonly game: Game
  private readonly banks: Banks
  private readonly colours: Colours
  private readonly things: Things
  private readonly disc: Disc
  private readonly flat: Flat
  private readonly exact: boolean
  private readonly at
  /** By model: colour of creatures, which scenery is a tree, and which vehicle a boat. */
  private creatures: number[] = []
  private trees: boolean[] = []
  private boats: boolean[] = []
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
  private pulse = 0
  /** Place of an object, found by `locate`. */
  private x = 0
  private y = 0

  constructor(
    stage: Pick<Stage, 'game' | 'banks' | 'colours' | 'things' | 'disc' | 'exact'>,
    flat: Flat
  ) {
    const { game } = stage
    this.game = game
    this.banks = stage.banks
    this.colours = stage.colours
    this.things = stage.things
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
    this.creatures = game
      .list('unit_type_array_creature', 'unit_type_creature')
      .map(type => type.colour)
    this.trees = game
      .list('unit_type_array_scenery', 'unit_type_scenery')
      .map(type => (type.flags & GIVES_WOOD) !== 0)
    this.boats = game
      .list('unit_type_array_vehicle', 'unit_type_vehicle')
      .map(type => !(type.flags & FLIES))
    this.places = game.list('unit_type_array_building', 'unit_type_building')[TOWER]!.slots
  }

  draw({ dt, turnPart }: Moment): void {
    this.turnPart = turnPart
    this.pulse = (this.pulse + dt * PULSE) % 2048
    this.ranges()
    this.count = 0
    this.standing.fill(0)
    this.cells()
    this.pictures()
    this.collected()
  }

  /** Towers with their view, and how far a spell in hand reaches (0041d730). */
  private ranges(): void {
    const { game, at } = this
    const { data } = game.rules
    const { player_tribe: own, pointer_tool, selected_spell, pointed_spell } = game.globals
    for (let number = 0; number < 4; number++) {
      const tribe = game.tribe(number)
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
    const { shaman } = game.player
    const spell = pointer_tool === SPELL ? selected_spell : pointed_spell
    if (!shaman || !spell) return
    if (game.list('spell_table', 'spell_type')[spell]!.flags2 & NO_RING) return
    this.locate(shaman)
    const range = game.rules.call('spell_range', shaman, own, spell)
    const angle = (this.pulse * Math.PI) / 1024
    this.ring(this.x, this.y, range, own, (Math.floor(Math.sin(angle) * 64) + 128) / 255)
  }

  private ownTower(tower: number, x: number, y: number): void {
    const { game, at } = this
    const { rules } = game
    const own = game.globals.player_tribe
    this.circle(x, y, (rules.call('tower_view_radius', tower) || 2) * 512, own)
    const person = this.living(rules.data.getUint16(tower + at.occupants, true))
    const model = person && rules.data.getUint8(person + at.model)
    if (model === PREACHER) this.ring(x, y, PREACHES, own, 1)
    if (model === FIREWARRIOR) this.ring(x, y, rules.call('firewarrior_range', person) << 8, own, 1)
  }

  private circle(x: number, y: number, radius: number, tribe: number): void {
    const { disc, flat } = this
    const number = this.tint(tribe)
    const colour = this.mixed(number)
    const { x: middleX, y: middleY } = disc.locate(x, y)
    const inside = disc.shows(x, y)
    this.onCircle(x, y, radius, 0)
    let { x: fromX, y: fromY } = disc.locate(this.x, this.y)
    let before = disc.shows(this.x, this.y)
    for (let i = 1; i <= STEPS; i++) {
      this.onCircle(x, y, radius, i)
      const { x: toX, y: toY } = disc.locate(this.x, this.y)
      const now = disc.shows(this.x, this.y)
      // Beyond the edge it folds back
      const front = (toX - fromX) * (middleY - toY) <= (toY - fromY) * (middleX - toX)
      if (front && (inside || before || now)) {
        flat.triangle(middleX, middleY, fromX, fromY, toX, toY, colour, opacityOf(number))
      }
      fromX = toX
      fromY = toY
      before = now
    }
  }

  private ring(x: number, y: number, radius: number, tribe: number, opacity: number): void {
    const { disc, game } = this
    const { rules } = game
    const colour = this.colour(rules.bytes[game.globals.tribe_icon_offset - 2 + 4 * tribe]!)
    this.onCircle(x, y, radius, 0)
    let { x: fromX, y: fromY } = disc.locate(this.x, this.y)
    let before = disc.shows(this.x, this.y)
    for (let i = 1; i <= STEPS; i++) {
      this.onCircle(x, y, radius, i)
      const { x: toX, y: toY } = disc.locate(this.x, this.y)
      const now = disc.shows(this.x, this.y)
      if (before || now) this.line(fromX, fromY, toX, toY, 2, colour, opacity)
      fromX = toX
      fromY = toY
      before = now
    }
  }

  /** A point of a circle on the map, from the original's table (0049bb20). */
  private onCircle(x: number, y: number, radius: number, step: number): void {
    const { rules, globals } = this.game
    const angle = 4 * (((step % STEPS) * 2048) / STEPS)
    this.x = x + Math.floor((rules.data.getInt32(globals.maybe_cos + angle, true) * radius) / 65536)
    this.y = y + Math.floor((rules.data.getInt32(globals.maybe_sin + angle, true) * radius) / 65536)
  }

  /** The cells of the disc, row by row: ground under buildings, and what stands there. */
  private cells(): void {
    const { game, disc } = this
    const { data } = game.rules
    const start = game.state.cells
    const fog = (game.globals.level_flags & FOG) !== 0
    const [left, top] = [Math.floor(disc.x / 512), Math.floor(disc.y / 512)]
    const reach = Math.ceil(disc.edge)
    for (let row = top - reach; row <= top + reach; row++) {
      for (let column = left - reach; column <= left + reach; column++) {
        if (!disc.shows(column * 512, row * 512)) continue
        const cell = start + 16 * ((row & 127) * 128 + (column & 127))
        const flags = data.getUint32(cell, true)
        if (flags & (PREVIEW | FOOTPRINT | PLAN) && (!fog || flags & SEEN))
          this.building(cell, column * 512, row * 512, flags)
        const first = data.getUint16(cell + FIRST_OBJECT, true)
        if (first) this.sort(cell, first)
      }
    }
  }

  /** The ground under a building, a plan or a new building (0041edb0). */
  private building(cell: number, x: number, y: number, flags: number): void {
    const { game, at, disc, flat } = this
    const { data } = game.rules
    let tribe = game.globals.player_tribe
    let solid = false
    if (flags & PREVIEW) solid = (flags & BLOCKED) !== 0 && (game.state.order_turn & 1) !== 0
    else {
      const id = data.getUint16(cell + CELL_BUILDING, true) & 0x3ff
      const building = data.getUint32(game.globals.object_by_id + 4 * id, true)
      if (!building) return
      if (flags & FOOTPRINT) {
        if (!game.rules.call('can_show_unit_icon', building, cell)) return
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
    const { data, bytes } = game.rules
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
      if (mark < 0 || !game.rules.call('can_show_unit_icon', object, cell)) continue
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
    const { data } = this.game.rules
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
    const { x, y } = this.disc.locate(this.x, this.y)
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

  /** Where an object is shown between two turns. The original does not blend here. */
  private locate(object: number): void {
    const { at, things } = this
    const { data } = this.game.rules
    this.x = data.getUint16(object + at.x, true)
    this.y = data.getUint16(object + at.y, true)
    if (this.exact) return
    things.locate(data.getUint16(object + at.id, true), this.turnPart, false)
    const x = way(things.shownX - this.x)
    const y = way(things.shownY - this.y)
    if (Math.abs(x) > JUMP || Math.abs(y) > JUMP) return
    this.x += x
    this.y += y
  }

  /** Buildings, vehicles and Stone Heads. Toward the edge they shrink to half their size. */
  private pictures(): void {
    const { game, at, disc, flat, banks, exact } = this
    const { data } = game.rules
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
      if (data.getUint8(object + at.class) !== BUILDING && !disc.shows(this.x, this.y)) continue
      const { x, y } = disc.locate(this.x, this.y)
      let [width, height] = [widths[picture]!, heights[picture]!]
      const [right, down] = [width >> 1, height >> 1]
      const far = ((x - right - disc.centre.x) ** 2 + (y - down - disc.centre.y) ** 2) / RADIUS ** 2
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

  /** The picture of HFX for a building, vehicle or Head that is seen, or -1. */
  private pictureOf(object: number): number {
    const { game, at } = this
    const { data, bytes } = game.rules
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
    const { data, bytes } = game.rules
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
    const { data, bytes } = game.rules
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
    const { data, bytes } = game.rules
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
    const { rules, state } = game
    const { data, bytes } = rules
    const own = data.getInt8(object + at.tribe)
    const mine = own === game.globals.player_tribe
    let tribe = own
    let model = bytes[object + at.model]!
    if (model === SPY) {
      if (!mine) {
        model = BRAVE
        tribe = rules.call('shown_tribe', object)
      } else if (!rules.call('spy_disguise_pending', object) || !(state.turn & 2)) {
        tribe = rules.call('copied_tribe', object)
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
    const { rules, state, globals } = this.game
    const cell = (((y >> 9) & 127) * 128 + ((x >> 9) & 127)) * 16
    return !(globals.level_flags & FOG) || (rules.bytes[state.cells + cell]! & SEEN) !== 0
  }

  /** Address of a person who still lives, or 0. */
  private living(id: number): number {
    const { rules, globals } = this.game
    const object = id && rules.data.getUint32(globals.object_by_id + 4 * id, true)
    if (!object || rules.data.getUint32(object + this.at.flags2, true) & 1) return 0
    return rules.bytes[object + this.at.class] ? object : 0
  }

  /** A number of the palette as 0xrrggbb. */
  private colour(number: number): number {
    const pixel = this.colours.pixels[number]!
    return ((pixel & 255) << 16) | (pixel & 0xff00) | ((pixel >> 16) & 255)
  }

  private basic(name: number): number {
    const { rules } = this.game
    return this.colour(rules.bytes[rules.address('global_palette_indexes') + name]!)
  }

  /** The see-through colour of a tribe: one of 16 colours, and in the low half the opacity. */
  private tint(tribe: number): number {
    const { rules, globals } = this.game
    return rules.bytes[globals.tribe_icon_offset + 4 * tribe]!
  }

  private mixed(tint: number): number {
    const { rules, globals } = this.game
    return this.colour(rules.bytes[globals.al0_mem + (tint | 15) * 256]!)
  }
}

const opacityOf = (tint: number) => ((tint & 15) * 16) / 255
const same = (value: number) => value
/** The short way around the world. */
const way = (distance: number) => distance - 65536 * Math.round(distance / 65536)
