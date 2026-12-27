/** What the page says and shows by itself: that something loads, and what does not work. */
import { type Line, NotLoaded } from './files/line.ts'

/** What a key or a click does after an error. */
export const [TRIES, GOES_BACK, GIVES_UP, RESTARTS] = [
  'tries again',
  'brings back the last save',
  'leads to the title page. An older saved game may work',
  'loads the page again',
] as const
export type Key = typeof TRIES | typeof GOES_BACK | typeof GIVES_UP | typeof RESTARTS

const NO_LINE = 'The connection is gone. The game tries again by itself.'
const MISSING =
  'A file of the game is missing. There may be a new version, so please load the page again'
const NOTHING_COMES = 'The files of the game do not come. Please look at the connection'
/**
 * In milliseconds: how often we look; how long nothing moves before something should; the time to read
 * what has happened, and what is said while the game goes on; and how soon a file is wanted again.
 */
const [LOOK, LATE, READING, STAYS, AGAIN] = [200, 1500, 1000, 6000, 10_000]

const wordsOf = (error: unknown): string =>
  error instanceof NotLoaded
    ? error.missing
      ? MISSING
      : NOTHING_COMES
    : error instanceof Error
      ? error.message
      : String(error)

export type Notes = ReturnType<typeof createNotes>

export function createNotes(line: Line, complain: (error: unknown, name: string) => void) {
  const message = document.getElementById('message')!
  const loader = document.getElementById('loader')!
  /** What stands there, unless it is only about the line. */
  let told = ''
  let key: Key | undefined
  /** When that was said. */
  let since = 0
  /** The page tries it by itself then. */
  let timer: ReturnType<typeof setTimeout> | undefined
  /** Nothing of the game has been seen yet, so the loader covers the page. */
  let fresh = true
  /** When the player began to wait. */
  let start: number | undefined

  /** Says something until the next key, or takes it back. */
  function tell(text = '') {
    message.textContent = told = text
  }
  /** Says what does not work, and what a key does then. Without an error all is well again. */
  function fail(error?: unknown, does?: Key) {
    clearTimeout(timer)
    timer = undefined
    key = does
    since = performance.now()
    if (error === undefined) return tell()
    complain(error, 'page')
    const words = wordsOf(error)
    const isRules = does === GOES_BACK || does === GIVES_UP
    const what = isRules ? `The game has stopped because of an error (${words})` : words
    tell(
      `${what}.${does && !isLine(error) ? hint() : ''}${does ? ` A key or a click ${does}.` : ''}`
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
    const waits = Boolean(timer) || (!key && (fresh || notes.waits()))
    if (waits) start ??= performance.now()
    else start = undefined
    if (fresh) loader.classList.toggle('still', !waits)
    else loader.hidden = !waits || performance.now() - start! < LATE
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
    /** The loading picture of the original in place of the first words. */
    paint(picture: HTMLCanvasElement) {
      loader.querySelector('b')?.replaceWith(picture)
    },
    /** The game shows something by itself. */
    begun() {
      if (!fresh) return
      fresh = false
      loader.className = 'late'
      loader.hidden = true
    },
  }
  return notes
}
