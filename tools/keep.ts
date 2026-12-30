/**
 * Puts the files of the last releases into a new one, so that pages which are still open find theirs.
 *
 *     node tools/keep.ts FOLDER ADDRESS      the new release, and where the last one is
 *
 * Only files with their content in the name, as release.json lists them, see vite.config.ts. kept.json says since
 * when each is old. A tab can be open for a day, so they stay for two. A release brings about 30 new files with
 * 2 MB: with 30 releases in a day that is 1,800 files with 120 MB, and Cloudflare takes 20,000 files. Whatever goes
 * wrong here, the new release stays whole.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { setTimeout } from 'node:timers/promises'

const [STAYS, MOST] = [2 * 24 * 3600_000, 10_000]
/** So many files come at once, each has so many tries, and all of them have so long, in milliseconds. */
const [AT_ONCE, TRIES, LONGEST] = [32, 3, 60_000]
/** Nothing else is ever written. */
const NAME = /^(assets|engine|packs)\/[\w-][\w.-]*$/

const [folder, address] = process.argv.slice(2) as [string, string]
const signal = AbortSignal.timeout(LONGEST)

async function get(name: string): Promise<Buffer> {
  for (let tries = 1; ; tries++) {
    try {
      const answer = await fetch(`${address}/${name}`, { signal })
      if (!answer.ok) throw new Error(`the server says ${answer.status}`)
      return Buffer.from(await answer.arrayBuffer())
    } catch (error) {
      if (tries === TRIES || signal.aborted) throw new Error(`${name}: ${error}`, { cause: error })
      await setTimeout(1000)
    }
  }
}
const readJson = async (name: string) => JSON.parse(String(await get(name)))

const last: { name: string; files: string[] } = await readJson('release.json')
// The first release that keeps something has nothing to go on with
const kept: Record<string, number> = await readJson('kept.json').catch(() => ({}))
const now = Date.now()
for (const name of last.files) kept[name] = now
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
      const content = await get(name)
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
const { name } = JSON.parse(readFileSync(join(folder, 'release.json'), 'utf8'))
console.log(
  `${name} after ${last.name}: ${Object.keys(here).length} of ${wanted.length} old files stay, ${(bytes / 1e6).toFixed(1)} MB`
)
