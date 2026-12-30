/** What the host of a room has chosen, and the plan of the match that comes of it. */
import type { MatchPlan } from '../../bridge/match-start.ts'
import type { NetworkMap, RoomOptions } from '../parts.ts'
import type { Told } from './line.ts'

/** Everybody alone, and two against two. */
const TEAMS: readonly (readonly number[])[] = [
  [1, 1, 1, 1],
  [2, 2, 3, 3],
  [2, 3, 2, 3],
  [2, 3, 3, 2],
]
export const ALONE = TEAMS[0]!
const CODE = /^[a-z0-9]{10,20}$/

/** The code in what somebody has typed or pasted: a whole link, or the code alone. */
export function codeOf(link: string): string | undefined {
  const words = link.trim().toLowerCase()
  const code = words.match(/[?&]match=([^&#\s]*)/)?.[1] ?? words
  return CODE.test(code) ? code : undefined
}

const isWhole = (value: unknown, from: number, to: number): value is number =>
  Number.isInteger(value) && (value as number) >= from && (value as number) <= to

/**
 * The options that the server has passed on. The page of the host can say anything, so nothing is taken that
 * another page would understand in another way.
 */
export function optionsOf(said: unknown, maps: readonly NetworkMap[]): RoomOptions | undefined {
  const { map, seed, next, ...rest } = (said ?? {}) as Partial<RoomOptions>
  const players = maps.find(one => one.map === map)?.players
  const teams = TEAMS.find(one => JSON.stringify(one) === JSON.stringify(rest.teams))
  if (!players || !teams || !isWhole(seed, 0, 2 ** 31)) return undefined
  if (players < 4 && teams !== ALONE) return undefined
  if (typeof next !== 'string' || !CODE.test(next)) return undefined
  return { map: map!, teams, seed, next }
}

/** How many sides these seats are. Who is in team 1 is one for himself. */
export const sidesOf = (seats: readonly number[], teams: readonly number[]): number =>
  new Set(seats.map(seat => (teams[seat] === 1 ? `alone ${seat}` : teams[seat]))).size

/** Why these players cannot fight each other on this map. */
export function faultOf(
  seats: Told['seats'],
  { teams }: RoomOptions,
  { players }: NetworkMap
): string | undefined {
  const taken = seats.flatMap((one, seat) => (one ? [seat] : []))
  if (taken.length < 2) return 'Nobody else is here yet'
  if (taken.at(-1)! >= players) return `This map has only ${players} places`
  return sidesOf(taken, teams) < 2 ? 'All are in one team' : undefined
}

/** Why the match cannot begin yet. Without a line nobody is waited for, because the server leaves him out. */
export function missingOf(
  { seats, you, host }: Told,
  options: RoomOptions,
  map: NetworkMap
): string | undefined {
  const here = seats.map(one => (one?.here ? one : null))
  const fault = faultOf(here, options, map)
  if (fault) return fault
  if (here.some(one => one && !one.ready)) return 'Not all are ready'
  return you === host ? undefined : 'The host starts the match'
}

/** The same for all players but for `seat`. Who has come back finds it as it was. */
export const planOf = (
  { seats, you }: Told,
  options: RoomOptions,
  players: number
): MatchPlan & {
  names: (string | undefined)[]
} => ({
  map: options.map,
  teams: options.teams,
  seed: options.seed,
  seat: you,
  empty: seats.flatMap((one, seat) => (one || seat >= players ? [] : [seat])),
  names: seats.map(one => one?.name),
})
