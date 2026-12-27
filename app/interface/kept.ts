import { edition } from './pictures.ts'

interface Last {
  given: readonly unknown[]
  made: unknown
  edition: number
}

function isSame(last: Last, given: readonly unknown[]): boolean {
  if (last.edition !== edition) return false
  for (let i = 0; i < given.length; i++) if (given[i] !== last.given[i]) return false
  return true
}

/**
 * Gives the last result of `make` again while it is given the same and the picture files stay the
 * same. For what takes work or room, and is asked for in every tick. Our own code may not change the
 * result. Hooks on a layout get a copy.
 */
export function kept<Given extends unknown[], Made>(
  make: (...given: Given) => Made
): (...given: Given) => Made {
  let last: Last | undefined
  return (...given) => {
    if (!last || !isSame(last, given)) last = { given, made: make(...given), edition }
    return last.made as Made
  }
}

/** The same for many things: the last result for each `owner`, such as the box of a button. */
export function keptFor<Owner extends WeakKey, Given extends unknown[], Made>(
  make: (owner: Owner, ...given: Given) => Made
): (owner: Owner, ...given: Given) => Made {
  const all = new WeakMap<Owner, Last>()
  return (owner, ...given) => {
    let last = all.get(owner)
    if (!last || !isSame(last, given))
      all.set(owner, (last = { given, made: make(owner, ...given), edition }))
    return last.made as Made
  }
}
