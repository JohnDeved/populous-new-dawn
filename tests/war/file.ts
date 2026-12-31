/**
 * The file of a match on the table, and the match from it once more. Table, judge and `why` use it. The counts in it
 * say who is ahead.
 */
import type { Game } from '../../bridge/game.ts'
import type { MatchFile } from '../../bridge/match-file.ts'
import { again, booted } from '../match-play.ts'
import type { BodyName, Did } from './hand.ts'
import type { Place } from './mind.ts'
import { seatVillages, type Village } from './village.ts'

/** Turns in a second and in a minute, and from one count to the next. */
export const [SECOND, MINUTE] = [12, 720]
export const COUNTS = 10 * SECOND
/** Classes of objects, and models of people. */
const [PERSON, BUILDING, BRAVE, SHAMAN] = [1, 2, 2, 7]
/** State of a building. */
const WHOLE = 2

export interface WarFile extends Pick<MatchFile, 'plan' | 'turns' | 'orders'> {
  /** By seat. */
  players: Player[]
  /** Seat of the winner, also when the judge has stopped the match. -1: open. */
  winner: number
  /** Every `COUNTS` turns: the turn, and `countOf`. */
  counts: [turn: number, seats: Count[]][]
  /** Each time that a mind says something else. */
  says: [turn: number, seat: number, what: string][]
  /** What the hands have done, by seat. */
  hands: (Did | null)[]
  /** `sumOf` after the last turn. */
  sum: number
}
export interface Player {
  /** The name of the mind, or `old`, `village`, `idle`. */
  name: string
  /** The hash of the mind, and that of the rules. The same name can play in another way tomorrow. */
  code?: string
  /** What his hands are like. Village, bot and idle have none. */
  body?: BodyName
  /** The computer tribe thinks beside the orders, so who plays the match again needs its numbers. */
  village?: Village
}
export type Count = [people: number, fighters: number, houses: number]

export interface Known extends Place {
  id: number
  tribe: number
  model: number
  state: number
  address: number
}
function list(game: Game, kind: number, isOne: (one: Known) => boolean): Known[] {
  const all: Known[] = []
  game.each(one => {
    const { id, tribe, model, state, x, y, address } = one
    if (tribe >= 0 && isOne(one)) all.push({ id, tribe, model, state, x, y, address })
  }, kind)
  return all
}
/** Without Wildmen and Angels, and without plans. */
export const peopleOf = (game: Game) => list(game, PERSON, ({ model }) => model <= SHAMAN)
export const housesOf = (game: Game) => list(game, BUILDING, ({ state }) => state === WHOLE)
export const isFighter = ({ model }: Known) => model > BRAVE && model < SHAMAN

export function countOf(game: Game, seats: number): Count[] {
  const [people, houses] = [peopleOf(game), housesOf(game)]
  return Array.from({ length: seats }, (_, seat) => {
    const own = people.filter(({ tribe }) => tribe === seat)
    return [
      own.length,
      own.filter(isFighter).length,
      houses.filter(one => one.tribe === seat).length,
    ]
  })
}
/** Who is ahead: people, fighters twice, and 3. */
export const strengthOf = ([people, fighters]: Count): number => people + fighters + 3

/**
 * The match in an engine of its own, through the eyes of this seat. `watch` gets the game before the first turn, and
 * what it gives back runs after each one. Gives the sum after the last one, which must be that of the file.
 */
export async function replay(
  file: WarFile,
  watch?: (game: Game) => (turn: number) => void,
  seat = file.plan.seat
): Promise<number> {
  const game = await booted(file.plan.map)
  seatVillages(
    game,
    file.players.map(({ village }) => village)
  )
  const look = watch?.(game)
  return again(game, { ...file, plan: { ...file.plan, seat } }, match => {
    const play = match['playCertain'].bind(match)
    match['playCertain'] = () => {
      play()
      look?.(match.certainTurn)
    }
  })
}
