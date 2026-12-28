/**
 * The little panels over people, buildings, plans, vehicles, wood and so on (00504bc0). The rules
 * open and close them and keep who has one. Everything here counts from the point that a panel
 * hangs on: the middle of its lower end, smoke included.
 */
import type { Game, Pointed } from '../../../game/game.ts'
import type { Records } from '../../../game/names.ts'
import { GLOBE } from '../../../game/situation.ts'
import type { Layout } from '../../parts.ts'
import { originalPart } from '../../../game/drawn-land.ts'
import { above, area, type Box, GLASS, HFX, isIn, type Item, sprite, type Spot } from '../items.ts'
import { landEnd } from '../horizon.ts'
import { colour } from '../looks.ts'
import { charge } from '../panel/charge.ts'
import { pictureOf } from '../pictures.ts'
import {
  BUILDING,
  type Content,
  contentOf,
  EFFECT,
  type Helper,
  HELPER,
  ORDERS,
  PERSON,
  PLAN,
  SCENERY,
  standing,
  TEXT,
  type Thing,
  VEHICLE,
} from './panel-content.ts'

/** Pictures of HFX. The person of model n is PEOPLE + n. */
const PEOPLE = 73
const [ORDER, WOOD, SMOKE, SELECTED] = [32, 40, 52, 53]
const [NOBODY, SHAMAN, SUNK] = [75, 80, 81]
/** To take a building down: at rest, under the pointer, pressed. While it goes there is another. */
const TAKE_DOWN = { rest: 49, lit: 50, pressed: 51 }
const GOING = { rest: 46, lit: 47, pressed: 48 }
const LEAVE = { rest: 60, lit: 61 }

/** Colours of a well: the ground, and its bright and dark lines. */
const [GROUND, BRIGHT, DARK] = [0x9a, 0x9d, 0x96]
const [WELL_GLASS, SMOKE_GLASS] = [171 / 255, 170 / 255]
/** Width of a bar, and the height of the one for a training. */
const [BAR, CHARGE] = [6, 6]
/** From so many places on they stand in two rows. */
const TWO_ROWS = 8
/** Units of a cell. */
const CELL = 512
/** `level_flags`, and the flag of cells that are to be seen. */
const [FOG, SEEN] = [4, 8]
/** `level_flags_2`: no land is drawn. */
const NO_LAND = 4
/** `render_flags` and `flags4` of what the world view leaves out. */
const [HIDDEN, UNSEEN] = [0x10, 0x20000]

const PEOPLE_TEXT: Record<number, number> = {
  [BUILDING]: TEXT.inside,
  [VEHICLE]: TEXT.inside,
  [SCENERY]: TEXT.worshippers,
  [PLAN]: TEXT.planPeople,
  [HELPER]: TEXT.guard,
}
const WOOD_TEXT: Record<number, number> = { [SCENERY]: TEXT.wood, [PLAN]: TEXT.planWood }
/** Entries that are buttons, see `Pointed.entry`. */
const [TAKES_DOWN, EMPTIES] = [-1, -2]

/** A part of a panel that means something under the pointer. */
interface Mark extends Box {
  text?: number | undefined
  entry?: number
}

const size = (picture: number) => pictureOf(HFX, picture)
const half = (value: number) => Math.trunc(value / 2)

/** Sizes of the parts of a panel, and what follows for the whole. */
function measure({ bars, cost, orders, places, wood, button, leave }: Content) {
  const place = { width: size(NOBODY).width + 1, height: size(NOBODY).height + 5 }
  // Two rows have an even number
  const count = places >= TWO_ROWS ? (places + 1) & ~1 : places
  const two = count >= TWO_ROWS
  const columns = two ? count / 2 + Number(button) : count
  const row = count ? columns * place.width + 4 : 0
  const pile = wood ? wood * (size(WOOD).width + 1) + 4 : 0
  const inner = Math.max(row, pile)
  const list = orders.reduce((sum, picture) => sum + size(picture).width + 1, 4)
  const buttonWidth = size(GOING.rest).width + 4
  const leaveWidth = size(LEAVE.rest).width + 4
  let total = bars.length * BAR + inner
  if (button && !two) total += buttonWidth
  if (leave) total += leaveWidth
  let width = total
  if (orders.length) {
    total += list
    // It leaves room for all orders that there can be
    width += size(ORDER).width * ORDERS + 12
  }
  let height = 0
  // The original forgets the second row where there is no button
  if (count) height += place.height * (button && two ? 2 : 1)
  if (wood) height += size(WOOD).height + 5
  if (orders.length) height += size(ORDER).height + 5
  if (cost) height += CHARGE
  const first = two ? count / 2 - Number(button) : count
  return {
    place,
    count,
    first,
    row,
    pile,
    inner,
    list,
    buttonWidth,
    leaveWidth,
    total,
    height,
    width: (width + 7) & ~7,
  }
}

/** Lays out one panel, part by part from the left top. */
class PanelLayout {
  readonly items: Item[] = []
  readonly marks: Mark[] = []
  /** All without the smoke. */
  readonly box: Box
  private readonly game: Game
  private readonly object: Thing
  private readonly content: Content
  private readonly sizes: ReturnType<typeof measure>
  private readonly people: ReturnType<typeof standing>
  /** Blinking things are to be seen now. */
  private readonly seen: boolean
  private readonly dark: string
  /** Where the next part goes. */
  private x: number
  private y: number

  constructor(game: Game, panel: Records['info_panel'], object: Thing, helper: Helper) {
    this.game = game
    this.object = object
    this.content = contentOf(game, object, helper)
    this.sizes = measure(this.content)
    this.people = standing(game, object, helper)
    const { rules } = game
    this.seen = !this.content.blinks || rules.bytes[rules.address('hover_blink') + 2] !== 0
    this.dark = colour(game, 'dark')
    const { content, sizes } = this
    const left = -(panel.width >> 1) + half(sizes.width - sizes.total)
    this.x = left
    this.y = -panel.height
    this.box = { x: left, y: this.y, width: sizes.width + 1, height: sizes.height + 1 }
    if (content.cost) this.training()
    this.bars()
    if (content.orders.length) this.orders()
    const start = this.x
    if (sizes.count) this.firstRow()
    if (content.button) this.takeDown()
    if (content.leave) this.leave()
    this.x = start
    if (sizes.first < sizes.count) this.places(sizes.first, sizes.count, sizes.inner)
    if (content.wood) this.wood()
    if (content.orders.length || sizes.count || content.wood)
      this.picture(SMOKE, left + half(sizes.total - size(SMOKE).width), this.y, SMOKE_GLASS)
  }

  private training(): void {
    const { game, content, sizes, x, y } = this
    const box = this.well(x, y, sizes.total, CHARGE)
    if (this.seen)
      this.items.push(...charge(game, { ...box, height: CHARGE - 1 }, content.cost, content.paid))
    this.mark({ x: x + 1, y: y + 1, width: sizes.total - 2, height: 3 }, TEXT.training)
    this.y += CHARGE
  }

  private bars(): void {
    const { height } = this.sizes
    const inside = height - 2
    for (const { value, most, ink, text } of this.content.bars) {
      const { x, y } = this
      this.well(x, y, BAR, height)
      const full = Math.trunc((Math.max(value, 0) * inside) / most)
      const box = { x: x + 1, y: y + 1 + inside - full, width: BAR - 2, height: full }
      if (this.seen || text !== TEXT.growth) this.items.push(area(colour(this.game, ink), box))
      this.mark({ x: x + 1, y: y + 1, width: BAR, height: inside }, text)
      this.x += BAR
    }
  }

  private orders(): void {
    const { game, y } = this
    const { height } = size(ORDER)
    const idle = !game.view('person', this.object.address).order_state
    this.well(this.x, y, this.sizes.list, height + 5)
    let x = this.x + 2
    for (const [entry, picture] of this.content.orders.entries()) {
      const box = { x, y: y + 2, width: size(picture).width, height }
      const lit = !idle && this.isPointed(entry)
      this.mark(box, TEXT.orders)
      if (!idle) this.entry(box, entry)
      if (lit) this.items.push(area(colour(game, GROUND), box, { opacity: GLASS }))
      this.shape(picture, x + 1, y + 3, colour(game, DARK))
      this.picture(picture, x, y + 2)
      if (lit) this.flash(picture, x, y + 2)
      x += box.width + 1
    }
    this.y += height + 5
  }

  private firstRow(): void {
    const { button, leave } = this.content
    const { first, count, inner, buttonWidth } = this.sizes
    const width = button && first < count ? inner - buttonWidth : inner
    const { y } = this
    this.places(0, first, width)
    this.x += width
    // A button stands beside it
    if (button || leave) this.y = y
  }

  private places(from: number, to: number, width: number): void {
    const { y, sizes, object, content } = this
    const row = this.well(this.x, y, width, sizes.place.height)
    let x = this.x + half(sizes.inner - sizes.row) + 1
    for (let i = from; i < to; i++, x += sizes.place.width) {
      if (i >= content.taken) this.free(x, content.forShaman && from === 0)
      else if (object.class === EFFECT) {
        this.shape(SUNK, x + 1, y + 2)
        this.picture(SUNK, x, y + 1)
      } else this.taken(x)
    }
    this.mark(row, PEOPLE_TEXT[object.class])
    this.y += sizes.place.height
  }

  private free(x: number, forShaman: boolean): void {
    const { y } = this
    if (this.content.rests) {
      this.shape(NOBODY, x + 1, y + 2)
      this.shape(NOBODY, x, y + 1)
    } else {
      const picture = this.object.class === EFFECT ? SUNK : forShaman ? SHAMAN : NOBODY
      this.shape(picture, x, y + 1, this.dark, GLASS)
    }
  }

  private taken(x: number): void {
    const { y, game } = this
    const next = this.people.next().value
    if (!next?.person) return this.shape(NOBODY, x, y + 1, this.dark, GLASS)
    const { person, entry } = next
    const { width, height } = size(NOBODY)
    const own = person.tribe === game.globals.player_tribe
    const lit = own && this.isPointed(entry)
    if (own) this.entry({ x, y: y + 1, width, height }, entry)
    if (lit) {
      const box = { x: x + 1, y: y + 2, width, height: height + 1 }
      this.items.push(area(colour(game, GROUND), box))
    }
    const picture = PEOPLE + person.model
    this.shape(picture, x + 1, y + 2)
    this.picture(picture, x, y + 1)
    if (person.selection_flags & 0x80)
      this.picture(SELECTED, x + half(width - size(SELECTED).width), y)
    if (lit) this.flash(picture, x, y + 1)
  }

  private takeDown(): void {
    const { x, y, content, sizes, game } = this
    const box = this.well(x, y, sizes.buttonWidth, sizes.place.height)
    this.mark(box, TEXT.takeDown)
    this.entry(box, TAKES_DOWN)
    const pointed = this.isPointed(TAKES_DOWN)
    const { rest, lit, pressed } = content.goes ? GOING : TAKE_DOWN
    this.picture((content.goes ? game.globals.hover_blink : pointed) ? lit : rest, x + 3, y + 3)
    if (pointed && game.globals.entry_pressed) this.picture(pressed, x + 3, y + 3)
    this.y += sizes.place.height
  }

  private leave(): void {
    const { x, y, content, sizes } = this
    const box = this.well(x, y, sizes.leaveWidth, sizes.place.height)
    this.mark(box, TEXT.leave)
    this.entry(box, EMPTIES)
    const picture = content.canLeave && this.isPointed(EMPTIES) ? LEAVE.lit : LEAVE.rest
    this.picture(picture, x + 3, y + 3, content.canLeave ? 1 : GLASS)
    this.y += sizes.place.height
  }

  private wood(): void {
    const { y, content, sizes } = this
    const { width: log, height } = size(WOOD)
    const beside = content.button && sizes.first === sizes.count ? sizes.buttonWidth : 0
    const row = this.well(this.x, y, sizes.inner + beside, height + 5)
    let x = this.x + half(sizes.inner - sizes.pile) + 2
    for (let i = 0; i < content.wood; i++, x += log + 1) {
      if (i < content.woodThere) {
        this.shape(WOOD, x + 1, y + 3)
        this.picture(WOOD, x, y + 2)
      } else if (this.seen) this.shape(WOOD, x, y + 2, this.dark, GLASS)
    }
    this.mark(row, WOOD_TEXT[this.object.class])
    this.y += height + 5
  }

  /** A sunken field with a ground of glass. */
  private well(x: number, y: number, width: number, height: number): Box {
    const { game, items } = this
    const [bright, dark] = [colour(game, BRIGHT), colour(game, DARK)]
    const inside = { x: x + 1, y: y + 1, width: width - 2, height: height - 2 }
    items.push(
      area(colour(game, GROUND), inside, { opacity: WELL_GLASS }),
      area(bright, { x, y, width: 1, height }),
      area(bright, { x, y, width, height: 1 }),
      area(dark, { x: x + width - 1, y, width: 1, height: height - 1 }),
      area(dark, { x, y: y + height - 1, width, height: 1 })
    )
    return { x, y, width, height }
  }

  private picture(picture: number, x: number, y: number, opacity = 1): void {
    this.items.push(sprite(picture, x, y, { opacity }))
  }
  private shape(picture: number, x: number, y: number, ink = this.dark, opacity = 1): void {
    this.items.push(sprite(picture, x, y, { shape_only: true, colour: ink, opacity }))
  }
  /** A click makes an entry white for one picture. */
  private flash(picture: number, x: number, y: number): void {
    const { game } = this
    if (game.globals.entry_pressed) this.shape(picture, x, y, colour(game, 'white'))
  }

  private isPointed(entry: number): boolean {
    const { entry_pointed: some, entry_object: id, entry_number: number } = this.game.globals
    return some !== 0 && id === this.object.id && number === entry
  }

  private mark(box: Box, text: number | undefined): void {
    this.marks.push({ ...wider(box), text })
  }
  private entry(box: Box, entry: number): void {
    this.marks.push({ ...wider(box), entry })
  }
}

/** For the pointer the original counts the first pixel outside too. */
const wider = ({ x, y, width, height }: Box): Box => ({
  x,
  y,
  width: width + 1,
  height: height + 1,
})

const way = (from: number, to: number) => ((to - from) << 16) >> 16

/** From the cell of one coordinate to that of the other, the short way around the world. */
const cellsTo = (from: number, to: number) => (((to >> 9) - (from >> 9)) << 25) >> 25

const cellOf = (game: Game, { x, y }: Thing) =>
  game.view(
    'cell',
    game.state.cells + (((y >> 9) & 127) * 128 + ((x >> 9) & 127)) * game.sizeOf('cell')
  )

/**
 * Has what a panel hangs on a cell that is drawn? A panel is drawn with the cell below it, and a disc
 * of land has one row less. To the sides our picture can be wider than the original's land.
 */
function isDrawn(game: Game, helper: Thing, depth: number): boolean {
  const { globals, rules, view } = game
  const cell = cellOf(game, helper)
  if (globals.draw_mode === GLOBE) {
    if (helper.render_flags & HIDDEN || helper.flags4 & UNSEEN) return false
    return rules.call('can_show_unit_icon', helper.address, cell.address) !== 0
  }
  const { bounds_kind } = view('view_settings', rules.address('current_view'))
  if (depth > (landEnd(game) - (bounds_kind ? 1 : 1.5)) * CELL) return false
  return !(globals.level_flags & FOG) || (cell.flags & SEEN) !== 0
}

/** All places for panels in the memory of a game. Whoever reads one gets what is there now. */
const tables = new WeakMap<Game, Records['info_panel'][]>()
function panelsOf(game: Game) {
  let panels = tables.get(game)
  if (!panels) tables.set(game, (panels = game.list('info_panels', 'info_panel')))
  return panels
}

/** The shown panels, the farthest first, with what they are about and where they hang. */
function shown(game: Game) {
  const { globals, player } = game
  if (!globals.info_panel_count) return []
  const angle = (player.camera_angle * Math.PI) / 1024
  const [aheadX, aheadY] = [Math.sin(angle), Math.cos(angle)]
  const found = []
  const panels = panelsOf(game)
  for (let number = 0; number < panels.length; number++) {
    const panel = panels[number]!
    if (!panel.used || panel.phase < 0) continue
    const object = game.object(panel.object)
    const helper = game.object(panel.panel_object)
    if (!object || !helper) continue
    const [x, y] = [way(player.camera_x, helper.x), way(player.camera_y, helper.y)]
    const depth = x * aheadX + y * aheadY
    if (!isDrawn(game, helper, depth)) continue
    found.push({
      number,
      panel,
      object,
      helper: game.view('panel_helper', helper.address),
      at: hangsOn(object, helper),
      depth,
    })
  }
  return found.toSorted((a, b) => b.depth - a.depth)
}

/** People and vehicles take their panel along, on their own way between two turns. */
function hangsOn(object: Thing, helper: Thing): Spot {
  if (object.class === PERSON || object.class === VEHICLE)
    return { ...above(object, helper.height - object.height), behindLand: true }
  const { id, x, y, height } = helper
  return { name: `panel ${id}`, x, y, height, behindLand: true }
}

export const infoPanels: Layout = game =>
  shown(game).flatMap(({ panel, object, helper, at }) =>
    new PanelLayout(game, panel, object, helper).items.map(item => ({ ...item, at }))
  )

/**
 * What the pointer means on an info panel, for `Game.point`. `placeOf` says where a point of the
 * map is on the screen now. A nearer panel wins, but only where it shows something.
 */
export function pointedEntry(
  game: Game,
  placeOf: (at: Spot) => { x: number; y: number } | undefined,
  x: number,
  y: number
): Partial<Pointed> {
  const pointed: Partial<Pointed> = {}
  const stays: number[] = []
  for (const { panel, number, object, helper, at } of shown(game)) {
    const from = placeOf(at)
    if (!from) continue
    const [right, down] = [x - from.x, y - from.y]
    const { marks, box } = new PanelLayout(game, panel, object, helper)
    // The box can be too small for all parts
    if (isIn(box, right, down)) pointed.panel = true
    for (const mark of marks) {
      if (!isIn(mark, right, down)) continue
      if (mark.text !== undefined) pointed.explains = mark.text
      if (mark.entry !== undefined) pointed.entry = { object: object.id, number: mark.entry }
    }
    // The original asks after each panel, so the nearer ones stay open as well
    if (pointed.explains !== undefined) stays.push(number)
  }
  if (stays.length) pointed.stays = stays
  return pointed
}

/** The rules measure a panel when it opens, and keep the size. */
export function measurePanel(game: Game, address: number, about: number): void {
  const panel = game.view('info_panel', address)
  const helper = game.view('panel_helper', game.object(panel.panel_object)!.address)
  const { width, height } = measure(contentOf(game, game.view('object', about), helper))
  panel.width = width
  panel.height = height + size(SMOKE).height
}

/**
 * Does the original draw this panel? Only with a cell of its own land (`draw_land`). That ends at the
 * sides too, where ours goes on. In the world view it asks as we do.
 */
function isAsked(game: Game, helper: Thing): boolean {
  const { globals, player } = game
  if (globals.draw_mode === GLOBE) return isDrawn(game, helper, 0)
  if (globals.level_flags_2 & NO_LAND) return false
  const column = cellsTo(player.camera_x, helper.x)
  const row = cellsTo(player.camera_y, helper.y)
  if (!originalPart(game)(column, row)) return false
  return !(globals.level_flags & FOG) || (cellOf(game, helper).flags & SEEN) !== 0
}

/**
 * Once per tick: can people leave the vehicles that have a panel? The original asks as it draws, and
 * the answer is part of the game. So it must not depend on how wide our picture is.
 */
export function stepPanels(game: Game): void {
  if (!game.globals.info_panel_count) return
  for (const panel of panelsOf(game)) {
    if (!panel.used || panel.phase < 0) continue
    const object = game.object(panel.object)
    const helper = game.object(panel.panel_object)
    if (!object || !helper || object.class !== VEHICLE || !isAsked(game, helper)) continue
    if (game.view('vehicle', object.address).passenger_count)
      game.rules.call('vehicle_unload_ready', object.address, 0, 1)
  }
}
