/**
 * Files of the program that are only needed later. A new release is on all servers of the host after about a
 * minute, and until then a file can be missing. So it is only "not there yet".
 */

/** So long a missing file may still come, in milliseconds. */
export const ARRIVES = 90_000
/** From one try to the next, twice as long each time. The third one comes before the player hears of it. */
const [FIRST, LONGEST] = [400, 3000]
/** So long nothing more may come of an answer. */
const STALLS = 10_000

/** What somebody waits for and is not there yet, for whoever tells the player. */
export const absent = new Set<string>()

/**
 * A file did not come. `missing`: the server does not have it, also not after a while. `forGood`: this page cannot
 * get it any more, only one that is loaded anew.
 */
export class NotLoaded extends Error {
  readonly missing: boolean
  readonly forGood: boolean

  constructor(path: string, missing: boolean, cause: unknown, forGood = false) {
    super(`${path} could not be loaded: ${cause}`, { cause })
    this.missing = missing
    this.forGood = forGood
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
    const { status, body, headers } = await fetch(file, { cache, signal: control.signal })
    // Such as the login of a hotel
    if (headers.get('Content-Type')?.startsWith('text/html') && status < 400)
      throw new Error('a page came in its place')
    if (body) for (const reader = body.getReader(); !(await reader.read()).done;) wait()
    return status
  } catch (error) {
    throw new NotLoaded(file, false, error)
  } finally {
    clearTimeout(timer)
  }
}

/** Asked for before, so what the browser keeps may be wrong: also the answer that it is missing. */
const asked = new Set<string>()
/** These did not come after all of that time. From then on one look is enough. */
const gone = new Set<string>()

async function get(file: string): Promise<void> {
  const start = performance.now()
  try {
    for (let wait = FIRST; ; wait = Math.min(2 * wait, LONGEST)) {
      const cache = asked.has(file) ? 'reload' : 'default'
      asked.add(file)
      const status = await read(file, cache)
      if (status < 400) return
      const missing = status < 500
      if (missing && performance.now() - start > ARRIVES) gone.add(file)
      if (!missing || gone.has(file)) throw new NotLoaded(file, missing, status)
      absent.add(file)
      await pause(wait)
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

const dress = once(async href => {
  for (let wait = FIRST; !(await link(href)); wait *= 2) {
    // It was there a moment ago, but see `bring`
    if (wait > LONGEST) throw new NotLoaded(href, true, 'no style')
    await pause(wait)
  }
})
/** Whether the style is there. */
const link = (href: string) =>
  new Promise<boolean>(done => {
    const element = Object.assign(document.createElement('link'), { rel: 'stylesheet', href })
    element.addEventListener('load', () => done(true))
    element.addEventListener('error', () => {
      element.remove()
      done(false)
    })
    document.head.append(element)
  })
const pause = (time: number) => new Promise<void>(done => setTimeout(done, time))

/** What the browsers say when the file of an import() does not come. There is no other sign of it. */
const NO_MODULE = /dynamically imported module|importing a module script failed|MIME type/i

/**
 * The build puts this around every import(), see vite.config.ts. A browser remembers a file that did not come,
 * and does not ask for it again before the page is loaded anew. So all come before: `names` has the file, those
 * that it imports in turn and their styles, as seen from the file `from`. A browser that keeps no files, such as
 * Safari in a private window, asks once more all the same. Then it can still fail. Only for a style we can ask again.
 * An error that the file itself throws is passed on as it is.
 */
export async function bring<T>(load: () => Promise<T>, names: string[], from: string): Promise<T> {
  const files = names.map(name => new URL(name, from).href)
  await Promise.all(files.map(arrived))
  await Promise.all(files.filter(file => file.endsWith('.css')).map(dress))
  return load().catch((error: unknown) => {
    const isMissing = error instanceof TypeError && NO_MODULE.test(error.message)
    throw isMissing ? new NotLoaded(names[0]!, true, error, true) : error
  })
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
