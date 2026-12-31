/** What the page says and shows by itself: that something loads, and what does not work. */
import type { Line } from './files/line.ts'
import { absent, NotLoaded } from './late.ts'
import type { Update } from './windows/update/update.ts'

/** What a key or a click does after an error. */
export const [TRIES, RESTARTS] = ['tries again', 'loads the page again'] as const
export type Key = typeof TRIES | typeof RESTARTS

const NO_LINE = 'The connection is gone. The game tries again by itself.'
const NOTHING_COMES = 'The files of the game do not come. Please look at the connection'
/**
 * In milliseconds: how often we look; how long nothing moves before something should; the time to read
 * what has happened, and what is said while the game goes on; and how soon a file is wanted again.
 */
const [LOOK, LATE, READING, STAYS, AGAIN] = [200, 1500, 1000, 6000, 10_000]

const wordsOf = (error: unknown): string =>
  error instanceof NotLoaded
    ? NOTHING_COMES
    : error instanceof Error
      ? error.message
      : String(error)

export type Notes = ReturnType<typeof createNotes>

/** `update` has the words for a file that is not on the server, for that can be a new version. */
export function createNotes(
  line: Line,
  update: Pick<Update, 'arrives' | 'fail' | 'goOn'>,
  complain: (error: unknown, name: string) => void
) {
  const message = document.getElementById('message')!
  const loader = document.getElementById('loader')!
  /** What stands there, unless it is only about the line. */
  let told = ''
  let key: Key | undefined
  /** When that was said. */
  let since = 0
  /** The page tries it by itself then. */
  let timer: ReturnType<typeof setTimeout> | undefined
  /** The loader covers the page: nothing of the game has been seen yet, or it gets another look. */
  let covers = true
  /** When the player began to wait. */
  let start: number | undefined

  /** Says something until the next key, or takes it back. */
  function tell(text = '') {
    message.textContent = told = text
  }
  /** Says what does not work, and what a key does then. Without an error all is well again. */
  function fail(error?: unknown, does?: Key) {
    // Nothing goes on without what the page waits for, so its words stay
    if (error !== undefined && key && !does) return complain(error, 'page')
    clearTimeout(timer)
    timer = undefined
    key = does
    since = performance.now()
    if (error === undefined) {
      update.goOn()
      return tell()
    }
    complain(error, 'page')
    if (error instanceof NotLoaded && error.missing) {
      if (does && error.forGood) key = RESTARTS
      tell()
      return update.fail(does && press)
    }
    const words = wordsOf(error)
    tell(
      `${words}.${does && !isLine(error) ? hint() : ''}${does ? ` A key or a click ${does}.` : ''}`
    )
    // Nobody has to sit beside it
    if (isLine(error)) timer = setTimeout(press, AGAIN)
  }
  const isLine = (error: unknown) => key === TRIES && error instanceof NotLoaded && !error.missing

  /** To be said with an error that can be the fault of a mod. */
  function hint(): string {
    const mods = notes.mods()
    if (!mods.length) return ''
    return ` These mods run: ${mods.join(', ')}. With ?mods=off in the address it starts without them.`
  }

  function press() {
    if (key === RESTARTS) location.reload()
    else notes.press()
  }
  for (const name of ['keydown', 'pointerdown'])
    addEventListener(name, () => {
      // Whoever plays presses keys all the time, and should read it first
      if (performance.now() - since > (key ? READING : STAYS)) press()
    })
  addEventListener('online', () => {
    if (key === TRIES) press()
  })

  setInterval(() => {
    const waits = Boolean(timer) || (!key && (covers || notes.waits()))
    if (waits) start ??= performance.now()
    else start = undefined
    if (covers) loader.classList.toggle('still', !waits)
    const arrives = absent.size > 0 && waits && performance.now() - start! > LATE
    update.arrives = arrives
    // The card has a line of its own
    if (!covers) loader.hidden = !waits || arrives || performance.now() - start! < LATE
    if (told) return
    const text = waits && line.broken ? NO_LINE : ''
    if (message.textContent !== text) message.textContent = text
  }, LOOK)

  const notes = {
    tell,
    fail,
    hint,
    /** For a key or a click. */
    press: () => {},
    /** Names of the mods that run. */
    mods: (): readonly string[] => [],
    /** The player waits, and nothing moves. */
    waits: () => false,
    /** Tries it until it works. */
    async lasting<T>(get: () => Promise<T>): Promise<T> {
      for (;;) {
        try {
          return await get()
        } catch (error) {
          const { promise, resolve } = Promise.withResolvers<void>()
          notes.press = resolve
          fail(error, TRIES)
          await promise
          fail()
        }
      }
    },
    /** The loading picture lies over everything until the game shows something again. */
    cover() {
      if (covers) return
      covers = true
      loader.className = ''
      loader.hidden = false
    },
    /** The game shows something by itself. */
    begun() {
      if (!covers) return
      covers = false
      loader.className = 'late'
      loader.hidden = true
    },
  }
  return notes
}
