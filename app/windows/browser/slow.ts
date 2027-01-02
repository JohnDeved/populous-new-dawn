/**
 * Some browsers run a page without their compiler (JIT): Edge does so on sites that it does not know, if "Enhance your
 * security on the web" is on. The engine of the game is many times slower then, while pictures still come quickly.
 */

/** So many numbers, which are all looked at. */
const NUMBERS = 500_000
/** Compiled, our loop takes up to 4 times as long as that of the browser. Else it is 70 times and more. */
const LIMIT = 15
/** It is compiled while it runs. So long it gets for that: milliseconds, and how often it runs at least. */
const [PATIENCE, ROUNDS] = [150, 6]
/** The clock has steps of a tenth of a millisecond. */
const STEP = 0.1

/**
 * Whether this page has no compiler. Two ways to look for a number are compared: a loop of ours, and that of the browser,
 * which is always compiled. So a slow computer makes no difference.
 */
export function isInterpreted(now = () => performance.now()): boolean {
  const numbers = new Int32Array(NUMBERS)
  const began = now()
  let [own, theirs] = [Infinity, Infinity]
  for (let round = 0; round < ROUNDS || now() - began < PATIENCE; round++) {
    const start = now()
    // The answer has to matter, or the loop could be left out
    let at = 0
    while (at < NUMBERS && numbers[at] !== 1) at++
    const middle = now()
    if (numbers.indexOf(1) === at) return false
    own = Math.min(own, middle - start)
    theirs = Math.min(theirs, now() - middle)
    if (own < LIMIT * Math.max(theirs, STEP)) return false
  }
  return true
}

let known: boolean | undefined
/** The same, asked only once. */
export const isSlow = (): boolean => (known ??= isInterpreted())
