/** A match from the records of the server: `?replay=ID`. `node server/matches.ts` gives the links. */
import type { MatchFile } from '../../bridge/match-file.ts'
import { fileOfKept } from '../../bridge/match-kept.ts'

const SERVER = 'https://match.stonehead.app/replay/'
/**
 * Where the last page with this version of the game is, see .github/workflows/preview-publish.yml. With another version
 * the same orders make another match.
 */
const pageWith = (version: string) => `https://m-${version}-stonehead.webtorrent.workers.dev/`

/** Nothing: the page goes to another one that has the right version. */
export async function loadKept(id: string): Promise<MatchFile | undefined> {
  const answer = await fetch(SERVER + encodeURIComponent(id))
  if (answer.status === 404)
    throw new Error('There is no such match, or it is more than 30 days old')
  if (!answer.ok) throw new Error(`The match could not be loaded: ${answer.status}`)
  const file = await fileOfKept(await answer.json())
  const own = import.meta.env.VITE_MATCH
  if (file.version === own || !/^[\da-f]{24}$/.test(file.version)) return file
  const place = pageWith(file.version)
  const isThere = await fetch(`${place}release.json`)
    .then(async one => one.ok && (await one.json()).game === file.version)
    .catch(() => false)
  // A version from before there were such places. The box says that it is another one
  if (!isThere) return file
  const address = new URL(place)
  address.search = location.search
  location.replace(address)
  return undefined
}
