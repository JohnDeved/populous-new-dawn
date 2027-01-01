/**
 * A place that somebody of the own team shows, as version 1.5 of the community does it: the smoke of a full hut in his
 * colour, and for the others a message tab that leads there. Only these players have both. It is no order, and no
 * turn of a match knows of it: objects from `SHOWS` on and messages belong to one screen, see match-memory.ts.
 */
import type { Game } from './game.ts'
import { SHOWS } from './match-sum.ts'
import type { Records } from './names.ts'

/** Class and model of the smoke. With this `substate` it is none of a hut, and goes when its turns are over. */
export const [EFFECT, SMOKE, SHOWN] = [7, 0x4a, 1]
/** Class, model and substate lie like this in an object. */
export const isBeacon = (kind: number, model: number, substate: number): boolean =>
  kind === EFFECT && model === SMOKE && substate === SHOWN
/** In turns: 10 seconds. */
const LASTS = 120
const OBJECTS = 2000
/** Its picture on the round map and on the tab: a yellow exclamation mark. */
export const MARK = 550
/** The kind of a message for information. Version 1.5 has made a new one of it, which a left click follows too. */
const [INFORMATION, LEFT_JUMPS, KEEPS_ANGLE] = [3, 0x2000, 0xffff]
/** `message.spell` of such a tab. It means nothing for this kind. */
const OURS = 0xff
export const isBeaconTab = ({ kind, spell }: Records['message']): boolean =>
  kind === INFORMATION && (spell & 0xff) === OURS
/** A tab comes only for what is farther away than this from a point this far before the camera, as for a battle. */
const [BEFORE, FAR] = [0x800, 0x1000]

const short = (way: number) => (way << 16) >> 16

/** Smoke rises there, in the colour of this player. */
export function addSmoke(game: Game, seat: number, x: number, y: number): void {
  const { engine, globals } = game
  const height = engine.call('calc_point_height', x, y)
  const address = at(game, x, y, height, place =>
    engine.call('create_secondary_object', EFFECT, SMOKE, seat, place)
  )
  if (!address) return
  const smoke = game.view('object', address)
  smoke.substate = SHOWN
  game.view('effect', address).life = LASTS
  // Colour 3 of a tribe is one of those that the engine mixes, and a palette means the one 2 behind it
  smoke.palette = engine.data.getInt8(globals.tribe_palette + 5 * seat + 3) - 2
}

/** A tab that leads there, if the player does not see the place anyway. True: it has come, and has sounded. */
export function addTab(game: Game, seat: number, x: number, y: number): boolean {
  const { engine, player } = game
  const angle = (player.camera_angle * Math.PI) / 1024
  const [aheadX, aheadY] = [BEFORE * Math.sin(angle), BEFORE * Math.cos(angle)]
  const away = Math.hypot(short(x - player.camera_x - aheadX), short(y - player.camera_y - aheadY))
  if (away < FAR) return false
  const number = engine.call('add_message', INFORMATION)
  engine.call('set_message_lifetime', number, LASTS)
  at(game, x, y, 0, place => engine.call('set_message_place', number, place, KEEPS_ANGLE))
  const message = game.view('message', engine.address('messages') + number * game.sizeOf('message'))
  message.flags |= LEFT_JUMPS
  message.tribe = seat + 1
  message.spell = OURS
  return true
}

/** All that are there now. */
export function* beacons(game: Game): Generator<Records['object']> {
  for (let id = SHOWS; id < OBJECTS; id++) {
    const object = game.object(id)
    if (object && isBeacon(object.class, object.model, object.substate)) yield object
  }
}

/** The engine wants the address of a place. */
const at = <T>(game: Game, x: number, y: number, height: number, work: (place: number) => T): T =>
  game.engine.borrow(8, place => {
    const { data } = game.engine
    data.setUint16(place, x, true)
    data.setUint16(place + 2, y, true)
    data.setInt16(place + 4, height, true)
    return work(place)
  })
