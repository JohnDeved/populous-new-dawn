/**
 * A new release while pages are open. For about a minute some servers of Cloudflare still have the last one, and
 * later nobody has its files. The page must wait for what is missing, go on by itself, and never mix two releases.
 *
 *     node tests/page/release.ts [chromium | firefox | webkit]
 *
 * It needs the engine and the packs, and makes two builds in work/release/. All pages are open at the same time, for
 * two minutes. What it says at the end of a line: how often the page was loaded, and how many files were missing.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'
import { firefox, type Page, webkit } from 'playwright-core'
import type { Game } from '../../bridge/game.ts'
import { OPTIONS, TITLE_PAGE } from '../../bridge/situation.ts'
import type { Settings } from '../../app/parts.ts'
import { openBrowser } from '../../tools/browser.ts'

declare const [game, settings]: [Game, Settings]
declare const reports: { open(): void }
declare const play: (mission: number) => Promise<void>

const [kind = 'chromium'] = process.argv.slice(2)
const ROOT = 'work/release'
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
}
/** In milliseconds: a file may be missing for so long, and nothing here takes longer than that. */
const [ARRIVES, LONGEST] = [90_000, 140_000]

/** A build with an engine of its own: some bytes more that nobody reads. */
function build(name: string): string {
  const folder = join(ROOT, name)
  execFileSync(
    'pnpm',
    ['exec', 'vite', 'build', '--mode', 'game', '--outDir', folder, '--emptyOutDir'],
    {
      env: { ...process.env, VITE_VERSION: name },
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
  return folder
}

rmSync(ROOT, { recursive: true, force: true })
const [first, second] = [build('first'), build('second')]
/** The second release as the workflow makes it, with the files of the first. */
const both = join(ROOT, 'both')
execFileSync('cp', ['-R', second, both])

/** A host like Cloudflare. `pick` says from which release a file comes. */
async function host(pick: (path: string) => string) {
  const site = { pick, missing: [] as string[], given: [] as string[], address: '' }
  const server = createServer((request, response) => {
    const path = decodeURIComponent(request.url!.split('?')[0]!).slice(1) || 'index.html'
    const file = join(site.pick(path), path)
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

const last = await host(() => first)
console.log(execFileSync(process.execPath, ['--version'], { encoding: 'utf8' }).trim(), kind)
const { execFile } = await import('node:child_process')
await new Promise<void>((done, fail) =>
  execFile(process.execPath, ['tools/keep.ts', both, last.address.slice(0, -1)], (error, said) => {
    console.log(said.trim())
    if (error) fail(error)
    else done()
  })
)

const browser = await (kind === 'firefox'
  ? firefox.launch()
  : kind === 'webkit'
    ? webkit.launch()
    : openBrowser(true))
let bad = 0
const start = performance.now()
const seconds = () => ((performance.now() - start) / 1000).toFixed(0)

/** One page at one host. The script says what has to be true. */
async function run(
  name: string,
  site: Awaited<ReturnType<typeof host>>,
  script: (
    page: Page,
    check: (good: boolean, what: string) => void,
    says: string[]
  ) => Promise<void>,
  address = ''
) {
  const context = await browser.newContext({ viewport: { width: 640, height: 480 } })
  const page = await context.newPage()
  page.setDefaultTimeout(LONGEST)
  let loads = 0
  page.on('framenavigated', () => loads++)
  page.on('pageerror', error => check(false, `an error: ${error.message}`))
  /** All that stood on the page, and what the console complained about. */
  const says: string[] = []
  page.on('console', message => message.type() === 'error' && says.push(message.text()))
  await page.exposeFunction('told', (text: string) => says.push(text))
  await page.addInitScript(() =>
    setInterval(() => {
      const text = document.getElementById('message')?.textContent
      if (!text || text === Reflect.get(globalThis, 'before')) return
      Reflect.set(globalThis, 'before', text)
      Reflect.get(globalThis, 'told')(text)
    }, 100)
  )
  const check = (good: boolean, what: string) => {
    if (!good) bad++
    console.log(
      `${good ? '    ' : 'BAD '}${seconds()} s ${name}: ${what} (${loads} loads, ${site.missing.length} missing)`
    )
  }
  try {
    await page.goto(site.address + address, { waitUntil: 'commit' })
    await script(page, check, says)
    // Nobody but the player loads a page that has begun
    if (loads > 1 && name !== 'servers in turn' && name !== 'no program yet')
      check(false, 'it was loaded again')
  } catch (error) {
    check(false, String(error))
    console.log(says)
  }
  await context.close()
}
const begins = (page: Page) => page.waitForFunction('globalThis.drawn && flow.ready')
const errors = (says: string[]) =>
  says.filter(text => !/arriving|Failed to load resource/.test(text))
const ARRIVING = /just arriving/

/** From the first one on for so long. */
const during = (time: number) => {
  let begin: number | undefined
  return () => performance.now() - (begin ??= performance.now()) < time
}
const [mixes, stands, turns] = [during(25_000), during(15_000), during(25_000)]
let turn = 0

await Promise.all([
  run(
    'no program yet',
    await host(path => (path !== 'index.html' && mixes() ? first : second)),
    async (page, check, says) => {
      await begins(page)
      check(
        errors(says).every(text => /connection is gone/.test(text)),
        `a new page at old servers goes on, says ${JSON.stringify(errors(says))}`
      )
    }
  ),
  run(
    'servers in turn',
    await host(() => (turns() && turn++ % 2 ? first : second)),
    async (page, check) => {
      await begins(page)
      await page.evaluate(() => reports.open())
      await page.waitForSelector('.pop-window, textarea')
      check(true, 'the game and a window')
    }
  ),
  (async () => {
    const site = await host(path => (/^(engine|packs)/.test(path) && stands() ? first : second))
    await run('another engine', site, async (page, check, says) => {
      await begins(page)
      check(
        says.some(text => ARRIVING.test(text)),
        'it says that something arrives'
      )
      const engines = site.given.filter(path => path.endsWith('.wasm'))
      check(String(engines) === 'engine/engine.second.wasm', `its own engine: ${engines}`)
    })
  })(),
  (async () => {
    const site = await host(() => first)
    await run('one release later', site, async (page, check, says) => {
      await begins(page)
      site.pick = () => both
      await page.evaluate(() => {
        settings.set('2d-hd', 'high')
        settings.set('smooth edges', 'smaa')
        reports.open()
      })
      await page.waitForSelector('.pop-window')
      await page.evaluate(() => play(2))
      await page.waitForFunction(() => game.state.turn > 5)
      check(
        !site.missing.length && !errors(says).length,
        `an old page finds all: ${site.missing} ${errors(says)}`
      )
      const given = ['page', 'hd', 'SMAANode', 'finer-worker', 'details-worker', 'parts']
      const absent = given.filter(file => !site.given.some(path => path.includes(`/${file}-`)))
      check(!absent.length, `all kinds of files were asked for, but ${absent}`)
    })
  })(),
  (async () => {
    const site = await host(() => first)
    await run('many releases later', site, async (page, check, says) => {
      await begins(page)
      await page.evaluate(() => play(1))
      site.pick = () => second
      const before = performance.now()
      await page.evaluate(() => settings.set('2d-hd', 'high'))
      await page.waitForFunction(
        from => game.state.turn > from + 20,
        await page.evaluate(() => game.state.turn)
      )
      await page.screenshot({ path: `${ROOT}/${kind}-waits.png` })
      check(!errors(says).length, 'an old page wants another look, and the game goes on meanwhile')
      while (!errors(says).length && performance.now() - before < LONGEST)
        await page.waitForTimeout(500)
      check(
        errors(says)[0]!.startsWith('2D-HD') && performance.now() - before > ARRIVES,
        `after a while it gives up: ${errors(says)}`
      )
      await page.evaluate(() => play(2))
      await page.waitForFunction(() => game.globals.level_number === 2 && game.state.turn > 5)
      check(true, 'the next mission, in the old look')
    })
  })(),
  (async () => {
    // The page of the settings is one of these
    const site = await host(path => (path.startsWith('assets/page-') ? 'nowhere' : second))
    await run('no settings', site, async (page, check, says) => {
      await begins(page)
      await page.waitForFunction(menu => game.globals.menu === menu, TITLE_PAGE)
      await page.evaluate(menu => void game.engine.call('open_menu', menu), OPTIONS)
      await page.waitForFunction(() =>
        /The settings do not come/.test(document.getElementById('message')!.textContent)
      )
      check(true, `after a while it says so: ${errors(says).at(-1)}`)
    })
  })(),
  run(
    'no engine',
    await host(path => (path.startsWith('engine/') ? 'nowhere' : second)),
    async (page, check, says) => {
      await page.waitForFunction(() =>
        /is missing/.test(document.getElementById('message')!.textContent)
      )
      check(
        ARRIVING.test(says.find(text => !/Failed to load/.test(text))!) &&
          Number(seconds()) > ARRIVES / 1000,
        'it waits, and says so at the end'
      )
    }
  ),
])
await browser.close()
console.log(bad ? `BAD ${bad} times` : 'Files are never missing for long')
process.exit(bad ? 1 : 0)
