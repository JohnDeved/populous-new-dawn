/** All that it takes to play a match again: how it began, and its orders. For reports. */
import type { Match } from './match.ts'
import type { Seen } from './match-log.ts'
import type { PageMinute } from './match-minute.ts'
import type { MatchPlan } from './match-start.ts'

export interface MatchFile {
  /** Of what changes the game, see vite.config.ts. With another one it can go another way. */
  version: string
  /** The seat is that of the player who has made the file. */
  plan: MatchPlan
  /** Closed turns, and what this player was told in them. */
  turns: number
  result: Match['result']
  out: readonly boolean[]
  /** `[turn, seat, ...15 bytes]`, in the order in which they were carried out. */
  orders: number[][]
  /** What this player saw and did. Older files have no word of it, and those of the server neither. */
  seen?: Seen
  /** Of the game after some turns, as the server has heard them. See server/records.ts. */
  sums?: [turn: number, sum: number][]
  /** How each minute was for each player, as the server has heard it. */
  minutes?: (PageMinute & { seat: number })[]
  /** The orders as they have come to the server, and when each player has seen what, see match-track.ts. */
  came?: number[][]
  tracks?: { seat: number; parts: string[] }[]
}

export function fileOf(match: Match, version: string): MatchFile {
  const { plan, closed, result, out, orders, log } = match
  const all = [...orders].filter(([turn]) => turn <= closed).toSorted(([a], [b]) => a - b)
  const own = new Set(
    all.flatMap(([, given]) =>
      given.flatMap(one => (one.seat === plan.seat ? `${one.packet}` : []))
    )
  )
  return {
    version,
    plan,
    turns: closed,
    result,
    out,
    orders: all.flatMap(([turn, given]) =>
      given.map(({ seat, packet }) => [turn, seat, ...packet])
    ),
    // After a hole in the line one can still come that was given up
    seen: { ...log.seen, lost: log.seen.lost.filter(({ packet }) => !own.has(`${packet}`)) },
  }
}
