/**
 * Rewards and mana on their way to the control panel. The rules move them (step_reward_flights)
 * and count in the original's 640 x 480 picture.
 */
import type { Game } from '../../../game/game.ts'
import type { Layout, Screen } from '../../parts.ts'
import { GLASS, HFX, sprite, type SpriteItem } from '../items.ts'
import { colour } from '../looks.ts'
import { coveredPart, pictureOf } from '../pictures.ts'
import { piecesOfModel, wholeModel } from './model.ts'
import { rowOf } from './parts.ts'

/** The original's picture, and the control panel at its left. */
const [WIDTH, HEIGHT, PANEL] = [640, 480, 100]
/** From the panel to the middle of the world. */
const TO_MIDDLE = (WIDTH - PANEL) / 2

/** How far a place moves on a larger screen. Buttons stay, the middle goes to the middle. */
export function shift(screen: Screen, x: number) {
  const part = Math.max(0, (x - PANEL) / TO_MIDDLE)
  return {
    x: Math.round(((screen.width - WIDTH) / 2) * part),
    y: Math.round(((screen.height - HEIGHT) / 2) * Math.min(1, part)),
  }
}

/** The place in the original's picture for one on this screen. */
export function inOriginal(screen: Screen, x: number, y: number) {
  const wide = (screen.width - PANEL) / (WIDTH - PANEL)
  const place = x > PANEL ? PANEL + (x - PANEL) / wide : x
  return { x: Math.round(place), y: Math.round(y - shift(screen, place).y) }
}

/** Colour of what is tinted with a row of the table AL (00516270). */
const tint = (game: Game, row: number) =>
  colour(game, game.rules.bytes[game.globals.al0_mem + row * 0x1000 + 0x2f82]!)

/** A sparkle stands on its lower third. */
function spark(game: Game, picture: number, x: number, y: number, row: number): SpriteItem {
  const { width, height } = pictureOf(HFX, picture)
  const lift = Math.trunc((height * 176) / 256)
  const look = { blend: 'table', colour: tint(game, row) } as const
  return sprite(picture, x - (width >> 1), y - lift, look)
}

/** The pulse on the button where something arrives. */
export const arrival: Layout = game => {
  const at = game.view('arrival_picture', game.rules.address('arrival_picture'))
  // What was on the screen, see `SHOWN` in flights.h
  const [picture, x, y] = [4, 6, 8].map(more => game.rules.data.getInt16(at.address + more, true))
  return picture ? [spark(game, picture, x!, y!, at.tint)] : []
}

/** First picture of the trails. They fade in four steps. */
const TRAIL = 318
const TRAILS = 4
const POINT_SIZE = 8

/** Mana, and what sparkles around other rewards. */
export const sparkles: Layout = (game, screen) => {
  const { data } = game.rules
  const flight = game.view('mana_flight', game.rules.address('reward_sparkles'))
  const items: SpriteItem[] = []
  if (!flight.active) return items
  for (let i = 0; i < TRAILS; i++) {
    const trail = rowOf(game, flight.trails, 'sparkle_trail', i)
    const picture = sprite(TRAIL + trail.age, 0, 0, { opacity: GLASS })
    const [right, down] = [picture.width >> 1, picture.height >> 1]
    for (let k = 0; k < trail.count; k++) {
      const at = trail.points + POINT_SIZE * k
      const [x, y] = [data.getInt16(at, true), data.getInt16(at + 2, true)]
      const more = shift(screen, x)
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
    const more = shift(screen, x)
    items.push(spark(game, picture, x + more.x, y + more.y, one.colour))
  }
  // Trails fly far beyond the edges
  return items.filter(
    ({ x, y, width, height }) =>
      x < screen.width && y < screen.height && x + width > 0 && y + height > 0
  )
}
const MOST = 200

/** The icon of a spell grows, spins and flies to its button (00484870). */
export const spellReward: Layout = (game, screen) => {
  const { data } = game.rules
  const flight = game.view('spell_flight', game.rules.address('spell_reward_flight'))
  if (!flight.active) return []
  const type = rowOf(game, game.globals.spell_table, 'spell_type', flight.spell)
  const picture = pictureOf(HFX, type.reward_sprite)
  const scale = flight.size / 32
  let [x, y] = [data.getInt16(flight.now, true), data.getInt16(flight.now + 2, true)]
  const more = shift(screen, x)
  x += more.x
  y += more.y
  const { angle } = flight
  // The original forgets the middle of a picture that is not turned
  const part = angle ? coveredPart(picture) : { x: 0, y: 0, ...picture }
  const [width, height] = [part.width * scale, part.height * scale]
  if (angle) {
    x += part.x * scale - width / 2
    y += part.y * scale - height / 2
  }
  return [sprite(type.reward_sprite, x, y, { width, height, turn: angle, glide: 'spell' })]
}

/** Kinds of steps of the flight: it turns as a whole, and flies to its button. */
const [TURNS, ARRIVES] = [5, 6]
/** It is still whole in the first pictures of the second. */
const STILL_WHOLE = 12
/** Bit of `session_flags` */
const PAUSED = 2

/** The building breaks into its faces, joins, and leaves in pieces. */
export const buildingReward: Layout = (game, screen) => {
  const { data } = game.rules
  const flight = game.view('building_flight', game.rules.address('building_reward_flight'))
  if (!flight.active) return []
  const { kind } = rowOf(game, flight.plan, 'flight_step', flight.step)
  const whole =
    !(game.globals.session_flags & PAUSED) &&
    (kind === TURNS || (kind === ARRIVES && flight.frames <= STILL_WHOLE))
  const more = shift(screen, flight.now_x)
  const place = { x: flight.now_x + more.x, y: flight.now_y + more.y, size: flight.size }
  const target = {
    x: data.getInt16(flight.target, true),
    y: data.getInt16(flight.target + 2, true),
  }
  return whole ? wholeModel(game, flight, place) : piecesOfModel(game, flight, place, target)
}
