/** What the host of a room has chosen, and the plan of the match that comes of it. */
import type { MatchPlan } from '../../bridge/match-start.ts'
import type { NetworkMap, Room, RoomOptions } from '../parts.ts'
import type { Told } from './line.ts'

const CODE = /^[a-z0-9]{10,20}$/

/** The code in what somebody has typed or pasted: a whole link, or the code alone. Signs around it do not count. */
export function codeOf(link: string): string | undefined {
  const words = link.toLowerCase()
  const inLink = words.match(/[?&]match=([a-z0-9]*)/)?.[1]
  const code = inLink ?? words.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')
  return CODE.test(code) ? code : undefined
}

const isWhole = (value: unknown, from: number, to: number): value is number =>
  Number.isInteger(value) && (value as number) >= from && (value as number) <= to

/**
 * The options that the server has passed on. The page of the host can say anything, so nothing is taken that
 * another page would understand in another way.
 */
export function optionsOf(said: unknown, maps: readonly NetworkMap[]): RoomOptions | undefined {
  const { map, seed, next } = (said ?? {}) as Partial<RoomOptions>
  if (!maps.some(one => one.map === map) || !isWhole(seed, 0, 2 ** 31)) return undefined
  if (typeof next !== 'string' || !CODE.test(next)) return undefined
  return { map: map!, seed, next }
}

/** The seats of each team, in the order of the numbers of the teams. */
export function teamsOf(seats: Room['seats']): number[][] {
  const teams = new Map<number, number[]>()
  for (const [seat, one] of seats.entries())
    if (one) teams.set(one.team, [...(teams.get(one.team) ?? []), seat])
  return [...teams].toSorted(([a], [b]) => a - b).map(([, team]) => team)
}

/** Why these players cannot fight each other on this map. */
export function faultOf(seats: Room['seats'], { players }: NetworkMap): string | undefined {
  const count = seats.filter(Boolean).length
  if (count < 2) return 'A match needs two players'
  if (seats.some((one, seat) => one && seat >= players))
    return `This map has only ${players} places`
  return teamsOf(seats).length < 2 ? 'A match needs two teams' : undefined
}

/** Whose game is an old version, or is just being updated. Those who watch need the same one too. */
export function updatesOf({ seats, watching }: Told): string | undefined {
  const names = [...seats, ...watching].flatMap(one => (one?.old || one?.updates ? one.name : []))
  if (!names.length) return undefined
  const who = names.length > 3 ? [...names.slice(0, 2), 'others'] : names
  return `Waiting for ${new Intl.ListFormat('en-GB').format(who)} to update`
}

/**
 * What the match waits for, as the player reads it. The host is ready when he starts it. Without a line nobody is
 * waited for, because the server leaves him out. `loaded`: the files of the map are here.
 */
export function missingOf(
  { seats, you, host, watching }: Told,
  map: NetworkMap,
  loaded = true
): string | undefined {
  const here = seats.map(one => (one?.here ? one : null))
  const fault = faultOf(here, map)
  if (fault) return fault
  if (here[you] && !loaded) return 'Loading the map'
  if (you !== host && here[you]?.ready === false) return 'Waiting for you'
  const late = here.flatMap((one, seat) => (one && !one.ready && seat !== host ? [one.name] : []))
  if (late.length > 2) return `${late.length === 3 ? 'Three' : 'Four'} players are not ready`
  if (late.length) return `Waiting for ${late.join(' and ')}`
  const { name } = seats[host] ?? watching.find(({ who }) => who === host) ?? { name: 'the host' }
  return you === host ? undefined : `Waiting for ${name} to start`
}

/** The same for all players but for `seat`. Who has come back finds it as it was. */
export function planOf(
  { seats, you }: Pick<Told, 'seats' | 'you'>,
  options: RoomOptions,
  players: number
): MatchPlan & { names: (string | undefined)[] } {
  const teams = teamsOf(seats)
  return {
    map: options.map,
    // 1 is alone, those with the same other number are allies
    teams: seats.map((one, seat) => (one ? 2 + teams.findIndex(team => team.includes(seat)) : 1)),
    seed: options.seed,
    seat: you,
    empty: seats.flatMap((one, seat) => (one || seat >= players ? [] : [seat])),
    names: seats.map(one => one?.name),
  }
}
