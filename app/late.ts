/**
 * Files of the program that are only needed later. A new release is on all servers of the host after about a
 * minute, and until then a file can be missing. So it is only "not there yet".
 */

/** So long a missing file may still come, in milliseconds. */
export const ARRIVES = 90_000
/** From one try to the next, and so long nothing more may come of an answer. */
const [AGAIN, STALLS] = [3000, 10_000]

/** What somebody waits for and is not there yet, for whoever tells the player. */
export const absent = new Set<string>()

/** A file did not come. `missing`: the server does not have it, also not after a while. */
export class NotLoaded extends Error {
  readonly missing: boolean

  constructor(path: string, missing: boolean, cause: unknown) {
    super(`${path} could not be loaded: ${cause}`, { cause })
    this.missing = missing
  }
}

/** Reads all of a file, or the browser does not keep it. The result is its status. */
async function read(file: string, cache: RequestCache): Promise<number> {
  const control = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const wait = () => {
    clearTimeout(timer)
    timer = setTimeout(() => control.abort(new Error('nothing comes')), STALLS)
  }
  wait()
  try {
    const { status, body } = await fetch(file, { cache, signal: control.signal })
    if (body) for (const reader = body.getReader(); !(await reader.read()).done;) wait()
    return status
  } catch (error) {
    throw new NotLoaded(file, false, error)
  } finally {
    clearTimeout(timer)
  }
}

/** These did not come after all of that time. From then on one look is enough. */
const gone = new Set<string>()

async function get(file: string): Promise<void> {
  const start = performance.now()
  try {
    // The browser may keep the answer that it is missing
    for (let cache: RequestCache = gone.has(file) ? 'reload' : 'default'; ; cache = 'reload') {
      const status = await read(file, cache)
      if (status < 400) return
      const missing = status < 500
      if (missing && performance.now() - start > ARRIVES) gone.add(file)
      if (!missing || gone.has(file)) throw new NotLoaded(file, missing, status)
      absent.add(file)
      await new Promise(done => setTimeout(done, AGAIN))
    }
  } finally {
    absent.delete(file)
  }
}

/** Does it once for each file. After an error the next call tries again. */
function once(work: (file: string) => Promise<void>, known?: string) {
  const files = new Map(known === undefined ? [] : [[known, Promise.resolve()]])
  return (file: string): Promise<void> => {
    let done = files.get(file)
    if (!done) {
      files.set(file, (done = work(file)))
      done.catch(() => files.delete(file))
    }
    return done
  }
}

/** Over when a file of the program is in the browser's store, by its whole address. This one is there. */
export const arrived = once(get, import.meta.url)

const dress = once(
  href =>
    new Promise((done, fail) => {
      const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href })
      link.addEventListener('load', () => done())
      link.addEventListener('error', () => {
        link.remove()
        fail(new NotLoaded(href, false, 'no style'))
      })
      document.head.append(link)
    })
)

/**
 * The build puts this around every import(), see vite.config.ts. A browser remembers a file that did not come,
 * and does not ask for it again before the page is loaded anew. So all come before: `names` has the file, those
 * that it imports in turn and their styles, as seen from the file `from`.
 */
export async function bring<T>(load: () => Promise<T>, names: string[], from: string): Promise<T> {
  const files = names.map(name => new URL(name, from).href)
  await Promise.all(files.map(arrived))
  await Promise.all(files.filter(file => file.endsWith('.css')).map(dress))
  return load()
}

/** Gets something once, when it is needed: `late(() => import('./page.tsx'))`. After an error the next call tries again. */
export function late<T>(load: () => Promise<T>): () => Promise<T> {
  let file: Promise<T> | undefined
  return () =>
    (file ??= load().catch((error: unknown) => {
      file = undefined
      throw error
    }))
}
