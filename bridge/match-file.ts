/** All that it takes to play a match again: how it began, and its orders. For reports. */
import type { Match } from './match.ts'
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
}

export function fileOf({ plan, closed, result, out, orders }: Match, version: string): MatchFile {
  const all = [...orders].filter(([turn]) => turn <= closed).toSorted(([a], [b]) => a - b)
  return {
    version,
    plan,
    turns: closed,
    result,
    out,
    orders: all.flatMap(([turn, given]) =>
      given.map(({ seat, packet }) => [turn, seat, ...packet])
    ),
  }
}
