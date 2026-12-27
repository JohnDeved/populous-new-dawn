/** The game goes on although something does not work. */
import type { Part } from './parts.ts'

type Complain = (error: unknown, name: string) => void

/** So many errors of one part are written down. One that comes in each picture would fill the memory. */
const ENOUGH = 10

/** Writes errors to the console, by the name of what has made them. */
export function complainer(write: (...words: unknown[]) => void = console.error): Complain {
  const counts = new Map<string, number>()
  return (error, name) => {
    const count = (counts.get(name) ?? 0) + 1
    if (count > ENOUGH) return
    counts.set(name, count)
    write(`${name}:`, error, ...(count === ENOUGH ? ['More of them are not shown'] : []))
  }
}

/**
 * The same part, but an error costs only the step where it happened. `needed`: without it there is no
 * mission and no screen, so an error at their begin is passed on.
 */
export function careful(part: Part, name: string, complain: Complain, needed = false): Part {
  const guard = <Given extends unknown[]>(step: (...given: Given) => void | Promise<void>) => {
    return (...given: Given) => {
      try {
        return step(...given)
      } catch (error) {
        complain(error, name)
      }
    }
  }
  const enter = (step: 'mission' | 'screen') => async () => {
    try {
      await part[step]?.()
    } catch (error) {
      if (needed) throw error
      complain(error, name)
    }
  }
  return {
    mission: enter('mission'),
    screen: enter('screen'),
    tick: guard(tick => part.tick?.(tick)),
    turn: guard(() => part.turn?.()),
    draw: guard(moment => part.draw?.(moment)),
  }
}
