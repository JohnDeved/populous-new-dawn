/**
 * Rewards and mana on their way to the control panel. The engine moves them (step_reward_flights)
 * and counts in the original's 640 x 480 picture.
 */
import type { Game } from '../../../bridge/game.ts'
import type { GlobalName } from '../../../bridge/names.ts'
import { PAUSED } from '../../../bridge/situation.ts'
import type { Layout, Screen } from '../../parts.ts'
import { HEIGHT, PANEL, WIDTH } from '../../screen.ts'
import { landEnd } from '../horizon.ts'
import { between, GLASS, HFX, sprite, type SpriteItem } from '../items.ts'
import { coveredPart, pictureOf } from '../pictures.ts'
import { modelOf } from './model.ts'
import { rowOf } from './parts.ts'
import { besideAt, movedBy } from './place.ts'

/** From the panel to the middle of the world. */
const TO_MIDDLE = (WIDTH - PANEL) / 2

/** Rows of the panel with the bar of the mana, and with the buttons that other rewards fly to. */
const [MANA, BUTTONS] = [195, 300]

/**
 * How far a place moves on another screen: the middle goes to the middle of the world, the panel
 * where it stands. `row` is where on the panel the flight ends.
 */
export function shift(screen: Screen, x: number, row = BUTTONS) {
  const part = Math.max(0, (x - PANEL) / TO_MIDDLE)
  // Beside the panel it counts from its edge
  const edge = Math.min(x, PANEL)
  const end = besideAt(screen, edge, row)
  const middle = middleOf(screen)
  return {
    x: Math.round(between(end.x - edge, middle.x, part)),
    y: Math.round(between(end.y - row, middle.y, Math.min(1, part))),
  }
}
/** Without a control panel too the original aims as if it were there. The flight brings it back. */
const middleOf = ({ width, height, panel, stretch }: Screen) => ({
  x: (width - WIDTH + (panel || PANEL * stretch) - PANEL) / 2,
  y: (height - HEIGHT) / 2,
})

/** The place in the original's picture for one on this screen. */
export function inOriginal(screen: Screen, x: number, y: number) {
  const { x: end } = besideAt(screen, PANEL, BUTTONS)
  const wide = 1 + (middleOf(screen).x - end + PANEL) / TO_MIDDLE
  const from = x - end
  const place = PANEL + (from > 0 ? from / wide : from / screen.stretch)
  return { x: Math.round(place), y: Math.round(y - shift(screen, place).y) }
}

/** Units of the map in a cell. */
const CELL = 512
/** The short way around the world. */
const way = (distance: number) => (distance << 16) >> 16

/** Whether the original draws what is so far ahead, also if the land in front hides it. */
export function isDrawn(game: Game, x: number, y: number): boolean {
  const { player } = game
  const angle = (player.camera_angle * Math.PI) / 1024
  const right = way(x - player.camera_x) * Math.sin(angle)
  const down = way(y - player.camera_y) * Math.cos(angle)
  return right + down < landEnd(game) * CELL
}

/** Number of the colour of what is tinted with a row of the table AL (00516270). */
const tint = ({ engine, globals }: Game, row: number) =>
  engine.bytes[globals.al0_mem + row * 0x1000 + 0x2f82]!

/** A sparkle stands on its lower third. */
function spark(game: Game, picture: number, x: number, y: number, row: number): SpriteItem {
  const { width, height } = pictureOf(HFX, picture)
  const lift = Math.trunc((height * 176) / 256)
  return sprite(picture, x - (width >> 1), y - lift, {
    blend: 'table',
    palette: tint(game, row),
  })
}

/** The pulse on the button where something arrives. */
export const arrival: Layout = (game, screen) => {
  const at = game.view('arrival_picture', game.engine.address('arrival_picture'))
  // What was on the screen, see `SHOWN` in flights.h
  const [picture, x, y] = [4, 6, 8].map(more => game.engine.data.getInt16(at.address + more, true))
  if (!picture) return []
  const on = besideAt(screen, x!, y!)
  return [spark(game, picture, Math.round(on.x), on.y, at.tint)]
}

/** First picture of the trails. They fade in four steps. */
const TRAIL = 318
const TRAILS = 4
const POINT_SIZE = 8

/** Numbers of the building and the icon, behind those of the sparkles. */
const [BUILDING, ICON] = [201, 202]

/** The number of a thing for `flies`, below 0 when its flight has just begun. */
const flying = ({ step, frames }: { step: number; frames: number }, thing: number) =>
  step < 2 && frames < 2 ? -thing : thing

const isFlying = (game: Game, name: 'spell_flight' | 'building_flight', at: GlobalName) =>
  game.view(name, game.engine.address(at)).active !== 0

/** Mana, and what sparkles around other rewards. */
const sparkles: Layout = (game, screen) => {
  const { data } = game.engine
  const others =
    isFlying(game, 'spell_flight', 'spell_reward_flight') ||
    isFlying(game, 'building_flight', 'building_reward_flight')
  const row = others ? BUTTONS : MANA
  const flight = game.view('mana_flight', game.engine.address('reward_sparkles'))
  const items: SpriteItem[] = []
  if (!flight.active) return items
  for (let i = 0; i < TRAILS; i++) {
    const trail = rowOf(game, flight.trails, 'sparkle_trail', i)
    // They stay behind where the sparkles were, so they need no places in between
    const picture = sprite(TRAIL + trail.age, 0, 0, {
      opacity: GLASS,
      flies: 0,
    })
    const [right, down] = [picture.width >> 1, picture.height >> 1]
    for (let k = 0; k < trail.count; k++) {
      const at = trail.points + POINT_SIZE * k
      const [x, y] = [data.getInt16(at, true), data.getInt16(at + 2, true)]
      const more = shift(screen, x, row)
      items.push({ ...picture, x: x - right + more.x, y: y - down + more.y })
    }
  }
  const count = flight.count > 0 && flight.count <= MOST ? flight.count : MOST
  for (let i = 0; i < count; i++) {
    const one = rowOf(game, flight.sparkles, 'sparkle', i)
    if (!one.picture) continue
    // The original counts on after it has drawn
    const picture = one.picture + ((one.frame || one.frames) - 1)
    const [x, y] = [data.getInt16(one.place, true), data.getInt16(one.place + 2, true)]
    const more = shift(screen, x, row)
    items.push({
      ...spark(game, picture, x + more.x, y + more.y, one.colour),
      flies: flying(flight, i + 1),
    })
  }
  // Trails fly far beyond the edges
  return items.filter(
    ({ x, y, width, height }) =>
      x < screen.width && y < screen.height && x + width > 0 && y + height > 0
  )
}
const MOST = 200

/** The icon of a spell grows, spins and flies to its button (00484870). */
const spellReward: Layout = (game, screen) => {
  const { data } = game.engine
  const flight = game.view('spell_flight', game.engine.address('spell_reward_flight'))
  if (!flight.active) return []
  const type = rowOf(game, game.globals.spell_table, 'spell_type', flight.spell)
  const part = coveredPart(pictureOf(HFX, type.reward_sprite))
  const scale = flight.size / 32
  let [x, y] = [data.getInt16(flight.now, true), data.getInt16(flight.now + 2, true)]
  const more = shift(screen, x)
  x += more.x
  y += more.y
  const { angle } = flight
  const [width, height] = [part.width * scale, part.height * scale]
  // The original forgets the middle of a picture that is not turned
  x += part.x * scale - (angle ? width / 2 : 0)
  y += part.y * scale - (angle ? height / 2 : 0)
  const flies = flying(flight, ICON)
  return [sprite(type.reward_sprite, x, y, { width, height, turn: angle, flies })]
}

/** Kinds of steps of the flight: it turns as a whole, and flies to its button. */
const [TURNS, ARRIVES] = [5, 6]
/** It is still whole in the first pictures of the second. */
const STILL_WHOLE = 12

/** The building breaks into its faces, joins, and leaves in pieces. */
const buildingReward: Layout = (game, screen) => {
  const { data } = game.engine
  const flight = game.view('building_flight', game.engine.address('building_reward_flight'))
  if (!flight.active) return []
  const { kind } = rowOf(game, flight.plan, 'flight_step', flight.step)
  const whole =
    !(game.globals.session_flags & PAUSED) &&
    (kind === TURNS || (kind === ARRIVES && flight.frames <= STILL_WHOLE))
  const more = shift(screen, flight.now_x)
  const [x, y] = [data.getInt16(flight.target, true), data.getInt16(flight.target + 2, true)]
  // Its row is always that of the buttons
  const target = { x: besideAt(screen, x, BUTTONS).x, y: y + movedBy(screen, BUTTONS).y }
  const model = modelOf(game, flight, whole, flight.now_x + more.x, flight.now_y + more.y, target)
  return [{ ...model, flies: flying(flight, BUILDING) }]
}

/** All that flies, in the order of the original. */
export const flights: Layout = (game, screen) => [
  ...sparkles(game, screen),
  ...buildingReward(game, screen),
  ...spellReward(game, screen),
]
