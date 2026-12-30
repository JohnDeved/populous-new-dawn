/** Fetches files over a line that can be slow, or break and come back. */
import type { Late } from '../parts.ts'

/** What somebody wants of a file. It can change while the file comes. */
export interface Wish {
  /** It gives way to all that somebody waits for. */
  later: boolean
}

export interface Line {
  /**
   * A file by its path. Its content goes on after a break where it ended. It fails if there is no
   * such file, or if nothing came for a while and somebody waits for it.
   */
  fetched(path: string, wish?: Wish): Promise<Response>
  /** Somebody waits for a file, and nothing comes. */
  readonly broken: boolean
  /** Bytes in a second so far, while there was something to fetch. */
  readonly speed: number
}

/** A file did not come. `missing`: the server does not have it, so nobody needs to try again. */
export class NotLoaded extends Error {
  readonly missing: boolean

  constructor(path: string, missing: boolean, cause: unknown) {
    super(`${path} could not be loaded: ${cause}`, { cause })
    this.missing = missing
  }
}

/** A line that gives nothing for so long is broken. All times are in milliseconds. */
const STALL = 12_000
/** Whoever waits hears of it after so long without a line. */
const PATIENCE = 30_000
/** From one try to the next, twice as long each time, and longer if nobody waits. */
const [FIRST, LONGEST, RARE] = [500, 3000, 60_000]
/** Of those that give way so many come at the same time, so that music does not wait for all effects. */
const AT_ONCE = 4
/** How often those that give way look whether it is their turn. */
const LOOK = 100
/** Servers say these when it can work a moment later. */
const NO_PART = 416
const COMES_BACK = [408, 425, 429, NO_PART]

const pause = (time: number) => new Promise<void>(done => setTimeout(done, time))

/** Until then, or until the browser says that the line is back, or `ends`. */
async function untilOnline(time: number, ends: () => boolean) {
  let until = performance.now() + time
  const hear = () => void (until = 0)
  globalThis.addEventListener?.('online', hear)
  while (!ends() && performance.now() < until) await pause(LOOK)
  globalThis.removeEventListener?.('online', hear)
}

/** All of a file. `arrayBuffer` and `json` would give an error of their own in Chromium. */
export async function readAll({ body }: Response): Promise<Uint8Array<ArrayBuffer>> {
  const reader = body!.getReader()
  const pieces: Uint8Array<ArrayBuffer>[] = []
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return new Uint8Array(await new Blob(pieces).arrayBuffer())
    pieces.push(value)
  }
}
export const readJson = async (file: Response) =>
  JSON.parse(new TextDecoder().decode(await readAll(file)))

/** `busy`: something else needs the line, such as a film. */
export function createLine(base: string, busy: () => boolean, load: typeof fetch = fetch): Line {
  /** All that come now, in the order they were wanted, and those of them that get nothing. */
  const [coming, stuck] = [new Set<Wish>(), new Set<Wish>()]
  let [bytes, spent, since] = [0, 0, 0]

  /** Those that give way come in their order, a few at once, while nobody waits for anything. */
  function isTurn(wish: Wish): boolean {
    if (!wish.later) return true
    const all = [...coming]
    return all.indexOf(wish) < AT_ONCE && !busy() && all.every(one => one.later)
  }
  function begin(wish: Wish) {
    if (!coming.size) since = performance.now()
    coming.add(wish)
  }
  function end(wish: Wish) {
    if (!coming.delete(wish)) return
    stuck.delete(wish)
    if (!coming.size) spent += performance.now() - since
  }

  async function fetched(path: string, wish: Wish = { later: false }): Promise<Response> {
    // Only names with a hash stay the same for good
    const lasts = path.endsWith('.pack')
    /** The server can begin in the middle. */
    let parts = lasts
    /** Bytes that have come, and those of the answer that we have already. */
    let [got, known] = [0, 0]
    let reader: ReadableStreamDefaultReader<Uint8Array<ArrayBuffer>> | undefined
    let control = new AbortController()

    async function open() {
      control = new AbortController()
      const { status, ok, body, headers } = await load(`${base}${path}`, {
        cache: lasts ? 'default' : 'no-cache',
        priority: wish.later ? 'low' : 'auto',
        signal: control.signal,
        ...(got && parts && { headers: { Range: `bytes=${got}-` } }),
      })
      if (!ok) {
        // There may be nothing after what we have
        parts &&= status !== NO_PART
        throw new NotLoaded(path, status < 500 && !COMES_BACK.includes(status), status)
      }
      // Without a part it begins again. What the server packs for the way has other numbers
      known = status === 206 && !headers.get('Content-Encoding') ? 0 : got
      reader = body!.getReader()
    }

    /** The next piece, or nothing at the end. */
    async function read(): Promise<Uint8Array<ArrayBuffer> | undefined> {
      if (!reader) await open()
      for (;;) {
        const { done, value } = await reader!.read()
        if (done) return undefined
        const fresh = value.subarray(known)
        known -= value.length - fresh.length
        if (fresh.length) return fresh
      }
    }

    /** As `read`, as long as it takes. */
    async function next(): Promise<Uint8Array<ArrayBuffer> | undefined> {
      let lost = 0
      for (let wait = FIRST; ; wait = Math.min(2 * wait, wish.later ? RARE : LONGEST)) {
        while (!isTurn(wish)) await pause(LOOK)
        const before = performance.now()
        const timer = setTimeout(() => control.abort(new Error('nothing comes')), STALL)
        try {
          const piece = await read()
          stuck.delete(wish)
          got += piece?.length ?? 0
          bytes += piece?.length ?? 0
          return piece
        } catch (error) {
          reader = undefined
          stuck.add(wish)
          if (error instanceof NotLoaded && error.missing) throw error
          if (!wish.later && lost > PATIENCE)
            throw error instanceof NotLoaded ? error : new NotLoaded(path, false, error)
        } finally {
          clearTimeout(timer)
        }
        const { later } = wish
        await untilOnline(wait, () => later && !wish.later)
        if (!wish.later) lost += performance.now() - before
      }
    }

    begin(wish)
    let first: Uint8Array<ArrayBuffer> | undefined
    try {
      first = await next()
    } catch (error) {
      end(wish)
      throw error
    }
    const content = new ReadableStream<Uint8Array<ArrayBuffer>>(
      {
        async pull(to) {
          try {
            const piece = first ?? (await next())
            first = undefined
            if (piece) return to.enqueue(piece)
            end(wish)
            to.close()
          } catch (error) {
            end(wish)
            to.error(error)
          }
        },
        cancel(reason) {
          end(wish)
          control.abort(reason)
        },
      },
      { highWaterMark: 0 }
    )
    return new Response(content)
  }

  return {
    fetched,
    get broken() {
      return [...stuck].some(wish => !wish.later)
    },
    get speed() {
      const time = spent + (coming.size ? performance.now() - since : 0)
      return time ? (1000 * bytes) / time : Infinity
    },
  }
}

/** A small file that every version of the page has. */
const SMALL = 'manifest.webmanifest'

/**
 * For program files that come later, such as those of the settings. A browser remembers one that did not
 * come, and does not ask for it again before the page is loaded anew. So the line has to work first. The
 * answer gives the file, and tries again after an error.
 */
export const createLate =
  (line: Line): Late =>
  load => {
    let file: ReturnType<typeof load> | undefined
    return () =>
      (file ??= line
        .fetched(SMALL)
        .then(readAll)
        .then(load)
        .catch((error: unknown) => {
          file = undefined
          throw error
        }))
  }
