/**
 * Puts the files of the last releases into a new one, so that pages which are still open find theirs.
 *
 *     node tools/keep.ts FOLDER LAST PROD    the new release, where the last one is, and what players get now
 *
 * PROD is another one than LAST after somebody has moved it back. It may hang or fail: then the files of LAST stay.
 *
 * Only files with their content in the name, as release.json lists them, see vite.config.ts. kept.json says since
 * when each is old. A tab can be open for a day, so they stay for two. A release brings about 30 new files with
 * 2 MB: with 30 releases in a day that is 1,800 files with 120 MB, and Cloudflare takes 20,000 files. Whatever goes
 * wrong here, the new release stays whole. If fewer files stay than should, it ends with an error.
 *
 * To take a file off the site at once, leave its name out here, and delete the old versions at Cloudflare.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { setTimeout } from 'node:timers/promises'

const [STAYS, MOST] = [2 * 24 * 3600_000, 10_000]
/** So many files come at once. All have so long in milliseconds, and the lists before them a part of it. */
const [AT_ONCE, LONGEST, LISTS] = [32, 60_000, 40_000]
/** One request has so long, for a list or for a file. So a server that never answers does not use up all of the time. */
const [LIST, FILE] = [4000, 15_000]
/** After each error it waits twice as long, from a quarter of a second to 16. LOOKS: if the file is not there, and at PROD. */
const [TRIES, LOOKS] = [8, 3]
/** Nothing else is ever written. */
const NAME = /^(assets|engine|packs)\/[\w-][\w.-]*$/

const [folder, last, prod] = process.argv.slice(2) as [string, string, string]
const [everything, lists] = [AbortSignal.timeout(LONGEST), AbortSignal.timeout(LISTS)]

/** Nothing: the server does not have it. */
async function get(
  address: string,
  name: string,
  longest = FILE,
  signal = everything
): Promise<Buffer | undefined> {
  for (let tries = 1; ; tries++) {
    try {
      const own = AbortSignal.timeout(longest)
      const answer = await fetch(`${address}/${name}`, { signal: AbortSignal.any([signal, own]) })
      // None of ours is a page: it is a login, or an error that says that all is well
      const isPage = answer.headers.get('content-type')?.startsWith('text/html')
      if (answer.ok && !isPage) return Buffer.from(await answer.arrayBuffer())
      if (answer.status === 404 && tries >= LOOKS) return undefined
      throw new Error(`the server says ${answer.status}${isPage ? ' with a page' : ''}`)
    } catch (error) {
      if (tries === (address === last ? TRIES : LOOKS) || signal.aborted)
        throw new Error(`${name}: ${error}`, { cause: error })
      await setTimeout(250 * 2 ** (tries - 1))
    }
  }
}

interface Release {
  name: string
  files: string[]
}
const NONE: Release = { name: 'nothing', files: [] }
/** The lists that say what stays. Without one the others count, but nobody shall overlook that of the last release. */
async function list<T>(address: string, name: string, none: T): Promise<T> {
  try {
    const content = await get(address, name, LIST, lists)
    if (content) return JSON.parse(String(content))
    // The first release that keeps something finds no list of what is kept
    if (none === NONE) throw new Error(`${name} is not there`)
  } catch (error) {
    console.log(`${address}: ${error}`)
    if (address === last) process.exitCode = 1
  }
  return none
}
const [before, seen, kept] = await Promise.all([
  list(last, 'release.json', NONE),
  list(prod, 'release.json', NONE),
  list<Record<string, number>>(last, 'kept.json', {}),
])
const now = Date.now()
for (const name of [...before.files, ...seen.files]) kept[name] = now
const wanted = Object.entries(kept)
  .filter(([name, since]) => now - since < STAYS && NAME.test(name))
  .filter(([name]) => !existsSync(join(folder, name)))
  .toSorted(([, one], [, other]) => other - one)
  .slice(0, MOST)

const here: Record<string, number> = {}
let bytes = 0
const left = [...wanted]
async function work() {
  for (let next = left.shift(); next; next = left.shift()) {
    const [name, since] = next
    try {
      const content = (await get(last, name)) ?? (await get(prod, name))
      if (!content) throw new Error(`${name} is not there`)
      mkdirSync(dirname(join(folder, name)), { recursive: true })
      writeFileSync(join(folder, name), content)
      here[name] = since
      bytes += content.length
    } catch (error) {
      console.log(String(error))
    }
  }
}
await Promise.all(Array.from({ length: AT_ONCE }, work))
writeFileSync(join(folder, 'kept.json'), JSON.stringify(here))
const stay = Object.keys(here).length
if (stay < wanted.length) process.exitCode = 1
const { name } = JSON.parse(readFileSync(join(folder, 'release.json'), 'utf8'))
console.log(
  `${name} after ${before.name}: ${stay} of ${wanted.length} old files stay, ${(bytes / 1e6).toFixed(1)} MB`
)
