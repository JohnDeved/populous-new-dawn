/**
 * Some browsers run a page without their compiler (JIT): Edge does so on sites that it does not know, if "Enhance your
 * security on the web" is on. In Edge 159 a turn of the engine takes 6 times as long then, and drawing a picture 12 times.
 */

/** So many numbers, which are all looked at, and bytes of one. */
const [NUMBERS, WIDE] = [500_000, 4]
/**
 * Compiled, our loop takes up to 3 times as long as that of the browser, also without its optimizer. In Edge without a
 * compiler it takes 10 times as long in the first round, in which the memory is new, and then 26 times.
 */
const LIMIT = 5
/** So long it may be slow, because the computer has much else to do: milliseconds, and how often it runs at least. */
const [PATIENCE, ROUNDS] = [150, 6]
/** The clock has steps of a tenth of a millisecond. */
const STEP = 0.1

/**
 * As the engine: WebAssembly. It has a memory `m`, and `f(end)` goes through that from 0 on, until a number is 1 or the
 * end is there, and gives the place behind the last one that it has seen:
 *
 *     loop: if (load(at) !== 1 & (at += 4) < end) goto loop
 */
const PROGRAM =
  'AGFzbQEAAAABBgFgAX8BfwMCAQAFAwEAHwcJAgFtAgABZgAACiABHgEBfwNAIAEoAgBBAUcgAUEEaiIBIABJcQ0ACyABCw=='

interface Search {
  numbers: Int32Array
  /** Goes through all of them with our own loop, and gives how many that were. */
  own(): number
}
function compiled(): Search {
  const bytes = Uint8Array.from(atob(PROGRAM), letter => letter.charCodeAt(0))
  const { exports } = new WebAssembly.Instance(new WebAssembly.Module(bytes))
  const { m, f } = exports as { m: WebAssembly.Memory; f: (end: number) => number }
  return { numbers: new Int32Array(m.buffer, 0, NUMBERS), own: () => f(WIDE * NUMBERS) / WIDE }
}

/**
 * Whether this page has no compiler. Two ways to look for a number are compared: a loop of ours, and that of the browser,
 * which is always compiled. So a slow computer makes no difference.
 */
export function isInterpreted({ numbers, own } = compiled(), now = () => performance.now()) {
  const began = now()
  let [ours, theirs] = [Infinity, Infinity]
  for (let round = 0; round < ROUNDS || now() - began < PATIENCE; round++) {
    const start = now()
    // The answers have to matter, or nobody would have to look
    const all = own()
    const middle = now()
    if (numbers.indexOf(1) >= 0 || all < numbers.length) return false
    ours = Math.min(ours, middle - start)
    theirs = Math.min(theirs, now() - middle)
    if (ours < LIMIT * Math.max(theirs, STEP)) return false
  }
  return true
}

let known: boolean | undefined
/** The same, asked only once. `again`: who seems to be slow gets another chance. */
export function isSlow(again = false): boolean {
  try {
    if (known === undefined || (again && known)) known = isInterpreted()
  } catch {
    // It only gives advice. The game must not hang on that
    known = false
  }
  return known
}
