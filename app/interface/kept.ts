import { edition } from './pictures.ts'

/**
 * Gives the last result of `make` again while it is given the same and the picture files stay the
 * same. For what takes work or room, and is asked for in every tick. Nobody may change the result.
 */
export function kept<Given extends unknown[], Made>(
  make: (...given: Given) => Made
): (...given: Given) => Made {
  let last: { given: Given; made: Made; edition: number } | undefined
  return (...given) => {
    if (last?.edition !== edition || given.some((one, i) => one !== last!.given[i]))
      last = { given, made: make(...given), edition }
    return last.made
  }
}
