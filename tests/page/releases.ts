/** Two builds of the page, and a host that can give files of either. For release.ts and update.ts. */
import { execFile, execFileSync } from 'node:child_process'
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { firefox, webkit } from 'playwright-core'
import { openBrowser } from '../../tools/browser.ts'

export const ROOT = 'work/release'
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
}

/** For the match server: `first game` and `second game` do not play together. */
const gameOf = (name: string) => `${name} game`
/** A build with an engine of its own: some bytes more that nobody reads. `time`: a later one is newer. */
function build(name: string, time: number): void {
  const folder = join(ROOT, name)
  execFileSync(
    'pnpm',
    ['exec', 'vite', 'build', '--mode', 'game', '--outDir', folder, '--emptyOutDir'],
    {
      env: {
        ...process.env,
        VITE_VERSION: name,
        VITE_TIME: String(time),
        VITE_MATCH: gameOf(name),
      },
      stdio: 'pipe',
    }
  )
  const list = readFileSync(join(folder, 'release.json'), 'utf8')
  const engine = list.match(/engine\/engine\.\w+\.wasm/)![0]
  const own = `engine/engine.${name}.wasm`
  const section = Buffer.from([0, name.length + 1, name.length, ...Buffer.from(name)])
  writeFileSync(join(folder, own), Buffer.concat([readFileSync(join(folder, engine)), section]))
  rmSync(join(folder, engine))
  for (const file of ['release.json', list.match(/assets\/index-[\w-]+\.js/)![0]]) {
    const text = readFileSync(join(folder, file), 'utf8')
    writeFileSync(join(folder, file), text.replace(engine, own))
  }
}

/**
 * The old one, the new one, and the new one as the workflow uploads it, with the files of the old one. BUILT in the
 * environment takes those of the last run.
 */
export async function builds(): Promise<{ first: string; second: string; both: string }> {
  const [first, second, both] = ['first', 'second', 'both'].map(name => join(ROOT, name)) as [
    string,
    string,
    string,
  ]
  if (process.env.BUILT) return { first, second, both }
  rmSync(ROOT, { recursive: true, force: true })
  build('first', 1)
  build('second', 2)
  execFileSync('cp', ['-R', second, both])
  const last = await host(() => first)
  await new Promise<void>((done, fail) =>
    execFile(
      process.execPath,
      ['tools/keep.ts', both, ...Array<string>(2).fill(last.address.slice(0, -1))],
      (error, said) => {
        console.log(said.trim())
        if (error) fail(error)
        else done()
      }
    )
  )
  last.close()
  return { first, second, both }
}

/** The new one, but its matches are those of the old one. */
export function sameGame(both: string): string {
  const folder = join(ROOT, 'same')
  cpSync(both, folder, { recursive: true })
  const list = readFileSync(join(folder, 'release.json'), 'utf8')
  for (const file of ['release.json', list.match(/assets\/index-[\w-]+\.js/)![0]]) {
    const text = readFileSync(join(folder, file), 'utf8')
    writeFileSync(join(folder, file), text.replaceAll(gameOf('second'), gameOf('first')))
  }
  return folder
}

/** In place of a release: every file is a page that is not ours, as the login of a hotel gives it. */
export const HOTEL = 'hotel'
/** The same, but the host itself does not work now. */
export const BROKEN = 'broken'
/**
 * A host like Cloudflare. `pick` says from which release a file comes, and `wait` how long it takes. `loads`: the
 * browser loads the page.
 */
export type Site = Awaited<ReturnType<typeof host>>
export async function host(pick: (path: string, loads: boolean) => string) {
  const site = {
    pick,
    wait: (_path: string, _loads: boolean) => 0,
    missing: [] as string[],
    given: [] as string[],
    address: '',
    close: () => void server.close(),
  }
  const server = createServer(async (request, response) => {
    const path = decodeURIComponent(request.url!.split('?')[0]!).slice(1) || 'index.html'
    const loads = Boolean(request.headers.accept?.includes('text/html'))
    const folder = site.pick(path, loads)
    await setTimeout(site.wait(path, loads))
    if (folder === HOTEL)
      return void response.writeHead(200, { 'Content-Type': 'text/html' }).end('<h1>Hotel</h1>')
    if (folder === BROKEN) return void response.writeHead(503).end()
    const file = join(folder, path)
    const isThere = existsSync(file)
    ;(isThere ? site.given : site.missing).push(path)
    response.writeHead(isThere ? 200 : 404, {
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      // As in public/_headers, also if it is missing
      'Cache-Control': path.startsWith('assets/')
        ? 'public, max-age=3600'
        : 'public, max-age=0, must-revalidate',
    })
    response.end(isThere ? readFileSync(file) : '')
  }).listen(0)
  await new Promise(done => server.once('listening', done))
  site.address = `http://localhost:${(server.address() as AddressInfo).port}/`
  return site
}

export const open = (kind: string) =>
  kind === 'firefox' ? firefox.launch() : kind === 'webkit' ? webkit.launch() : openBrowser(true)
