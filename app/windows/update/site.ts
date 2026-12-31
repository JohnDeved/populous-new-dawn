/** Looks whether a newer release is on the site, and whether all of it is there. */

/** The file release.json, see vite.config.ts. */
interface Release {
  name: string
  /** Of its commit, in seconds. While servers have different releases this says which one is newer. */
  time: number
  /** What players of a match need the same of, see `gameVersion` in bridge/built.ts. */
  game: string
  /** All that hold their content in the name. */
  files: string[]
}

export type Site = ReturnType<typeof createSite>

/**
 * It takes about a minute until all servers have a release, and each question can come to another one. So all of
 * it has to be there so often, and so long after each other.
 */
const [ENOUGH, ROUND] = [3, 30_000]
/** Else it looks so often, and also when somebody comes back or opens a menu, but not sooner than this. */
const [EVERY, SOON] = [5 * 60_000, 60_000]
/** So long an answer may take. */
const PATIENCE = 10_000
/** In each page of the game: its main program. While we work on it, this has its plain name. */
const OURS = /assets\/index-|app\/main\.tsx/

/** `own`: the release of this page. */
export function createSite(own: Omit<Release, 'files'>, load: typeof fetch = fetch) {
  /** Our main program. Its name is in the page that loads it. */
  const main = import.meta.url.split('/').at(-1)!
  /** Files that this release has too, so they are there. */
  let known = new Set<string>()
  let newer: Release | undefined
  let good = 0
  let last = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let looks = false

  const ask = (path: string, method = 'GET') =>
    load(new URL(path, document.baseURI), {
      method,
      cache: 'no-store',
      signal: AbortSignal.timeout(PATIENCE),
    })
  /** The page of the game. An error if none comes, or that of somebody else, such as the login of a hotel. */
  async function fetchPage(): Promise<string> {
    const page = await ask('./')
    if (!page.ok) throw new Error(`the server says ${page.status}`)
    const text = await page.text()
    if (!OURS.test(text)) throw new Error('it is not the game')
    return text
  }
  /** Whether the server gives another page of the game than this one now. If not, all is counted anew. */
  async function isOther(): Promise<boolean> {
    const isThere = !(await fetchPage()).includes(main)
    if (!isThere) good = 0
    return isThere
  }
  async function isWhole({ files }: Release): Promise<boolean> {
    // One after the other, because somebody may play
    if (good < ENOUGH)
      for (const file of files) if (!known.has(file) && !(await ask(file, 'HEAD')).ok) return false
    return isOther()
  }

  async function look(): Promise<void> {
    try {
      const found = (await (await ask('release.json')).json()) as Release
      if (found.name === own.name) known = new Set(found.files)
      if (found.name !== newer?.name) good = 0
      newer = found.time > own.time ? found : undefined
      if (newer) good = (await isWhole(newer)) ? good + 1 : 0
    } catch {
      // Without a line all stays as it is
    }
  }
  async function again() {
    clearTimeout(timer)
    if (looks) return
    if (!document.hidden) {
      looks = true
      last = performance.now()
      await look()
      looks = false
    }
    timer = setTimeout(again, good && good < ENOUGH ? ROUND : EVERY)
  }
  const soon = () => {
    if (timer && !document.hidden && performance.now() - last > SOON) void again()
  }

  return {
    look,
    fetchPage,
    isOther,
    /** There is a newer release. */
    get isOld() {
      return newer !== undefined
    },
    /** And all of it is there. */
    get isReady() {
      return good >= ENOUGH
    },
    /** It plays a match in another way than this page. */
    get isOtherGame() {
      return newer !== undefined && newer.game !== own.game
    },
    /** From now on it looks by itself. `atOnce`: the player waits for it. */
    watch(atOnce = false) {
      last = performance.now()
      timer = setTimeout(again, atOnce ? 0 : ROUND)
      document.addEventListener('visibilitychange', soon)
    },
    /** A good moment. */
    soon,
  }
}
