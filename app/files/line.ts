/** Fetches files over a line that can be slow, or break and come back. */
import { absent, ARRIVES, NotLoaded } from '../late.ts'

export { NotLoaded }

/** What somebody wants of a file. It can change while the file comes. */
export interface Wish {
  /** It gives way to all that somebody waits for. */
  later: boolean
}

export interface Line {
  /**
   * A file by its path. Its content goes on after a break where it ended. It fails if there is no
   * such file, also not after a while, or if nothing came for a while and somebody waits for it.
   */
  fetched(path: string, wish?: Wish): Promise<Response>
  /** Somebody waits for a file, and nothing comes. */
  readonly broken: boolean
  /** Bytes in a second so far, while there was something to fetch. */
  readonly speed: number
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

/**
 * `busy`: something else needs the line, such as a film. `names`: files that have another name here than the
 * program knows, because it holds their content, see vite.config.ts.
 */
export function createLine(
  base: string,
  busy: () => boolean,
  names: Record<string, string> = {},
  load: typeof fetch = fetch
): Line {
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
    if (!coming.size) spent += performance.now() - since
  }

  async function fetched(path: string, wish: Wish = { later: false }): Promise<Response> {
    // Only names with a hash stay the same for good
    const lasts = path.endsWith('.pack') || path in names
    /** The server can begin in the middle. */
    let parts = lasts
    /** Bytes that have come, and those of the answer that we have already. */
    let [got, known] = [0, 0]
    let reader: ReadableStreamDefaultReader<Uint8Array<ArrayBuffer>> | undefined
    let control = new AbortController()

    async function open() {
      control = new AbortController()
      const { status, ok, body, headers } = await load(`${base}${names[path] ?? path}`, {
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
      /** So long somebody has waited, and so long it was missing. */
      let [lost, gone] = [0, 0]
      for (let wait = FIRST; ; wait = Math.min(2 * wait, wish.later ? RARE : LONGEST)) {
        while (!isTurn(wish)) await pause(LOOK)
        const before = performance.now()
        let missing = false
        const timer = setTimeout(() => control.abort(new Error('nothing comes')), STALL)
        try {
          const piece = await read()
          forget()
          got += piece?.length ?? 0
          bytes += piece?.length ?? 0
          return piece
        } catch (error) {
          reader = undefined
          forget()
          missing = error instanceof NotLoaded && error.missing
          if (!missing) stuck.add(wish)
          else if (!wish.later) absent.add(path)
          if (missing ? gone > ARRIVES : !wish.later && lost > PATIENCE)
            throw error instanceof NotLoaded ? error : new NotLoaded(path, false, error)
        } finally {
          clearTimeout(timer)
        }
        const { later } = wish
        await untilOnline(wait, () => later && !wish.later)
        const passed = performance.now() - before
        if (!wish.later) lost += passed
        // Whoever begins to wait has all of the time
        gone = missing && later === wish.later ? gone + passed : 0
      }
    }

    const forget = () => {
      stuck.delete(wish)
      absent.delete(path)
    }
    const finish = () => {
      forget()
      end(wish)
    }

    begin(wish)
    let first: Uint8Array<ArrayBuffer> | undefined
    try {
      first = await next()
    } catch (error) {
      finish()
      throw error
    }
    const content = new ReadableStream<Uint8Array<ArrayBuffer>>(
      {
        async pull(to) {
          try {
            const piece = first ?? (await next())
            first = undefined
            if (piece) return to.enqueue(piece)
            finish()
            to.close()
          } catch (error) {
            finish()
            to.error(error)
          }
        },
        cancel(reason) {
          finish()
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
