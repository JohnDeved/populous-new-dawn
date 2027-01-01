/** When actions can share a key. */
import type { Bound } from '../parts.ts'

export type Moment = Pick<Bound, 'when' | 'onLetGo'>

/**
 * Two cannot be on one key of the player's choice: both at any time, both in the same moment, or both with one press,
 * because one of them acts when the key comes up. A key file can have them anyway, see first-fit.ts.
 */
export const clash = (one: Moment | undefined, other: Moment | undefined): boolean =>
  one?.when === other?.when ||
  (one?.onLetGo === true && !other?.when) ||
  (other?.onLetGo === true && !one?.when)
