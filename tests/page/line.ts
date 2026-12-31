/**
 * The page over a slow line, and over one that breaks and comes back. It must always show something
 * that moves, say what is wrong, and go on by itself.
 *
 *     pnpm exec vite build --mode game --outDir work/dist
 *     node tests/page/line.ts [Mbit/s] [address]     default: 1 and the title page
 *
 * Pictures go to work/line/. It breaks the line twice in the middle of a file. Then once before the
 * program itself is there, and once so that nobody hears of it. Then the host does not have the program: the
 * page must load again only once it is there, or once the host's page names another. At last a script of somebody else fails or
 * hangs, as with an ad blocker: the page must not load again for that.
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { createServer, type ServerResponse } from 'node:http'
import { gzipSync } from 'node:zlib'
import type { Page } from 'playwright-core'
import { openBrowser } from '../../tools/browser.ts'
import { readPng } from '../png.ts'

const [speed = '1', address = ''] = process.argv.slice(2)
const [DIST, OUT] = ['work/dist', 'work/line']
const TYPES: Record<string, string> = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  json: 'application/json',
  wasm: 'application/wasm',
}
/** Ten times in a second each open answer gets its share. */
const STEP = 100
const shareOf = (megabits: number) => (megabits * 1e6) / 8 / 10
let share = shareOf(Number(speed))

let works = true
/** Requests stay open without an answer, as if the line had gone without a word. */
let hangs = false
/** The host puts a script of somebody else into the page. */
let isForeign = false
const FOREIGN = 'https://foreign.invalid/script.js'
/** The host does not have the program. */
let isGone = false
/** What it answers then, also in place of the page itself. */
let gives: 'nothing' | 'a page of others' = 'nothing'
const OTHERS = '<!doctype html>We will be back'
/** So often it was asked for the page. The first time it has it. */
let pages = 0
/** The program has another name now, as after a release. */
let isNewer = false
const PROGRAM = readFileSync(`${DIST}/index.html`, 'utf8').match(/assets\/(index-[^"]+\.js)/)![1]!
const NEWER = PROGRAM.replace('index-', 'newer-')
/** Answers under way: what is left of each. */
const answers = new Map<ServerResponse, Buffer>()
const begun: string[] = []
const server = createServer((request, response) => {
  if (!works) return request.socket.destroy()
  if (hangs) return
  const path = decodeURIComponent(request.url!.split('?')[0]!)
  const file = `${DIST}${path === '/' ? '/index.html' : path.replace(NEWER, PROGRAM)}`
  const isMissing = isGone && path.endsWith(`/${PROGRAM}`)
  // As our host says it. The browser may keep it
  if (isMissing && gives === 'nothing')
    return response.writeHead(404, { 'Cache-Control': 'public, max-age=3600' }).end()
  const isSecond = path === '/' && ++pages > 1
  if (isMissing || (isSecond && isGone && gives === 'a page of others'))
    return response.writeHead(200, { 'Content-Type': 'text/html' }).end(OTHERS)
  if (!existsSync(file)) return response.writeHead(404).end()
  // As hosts do it
  const isPacked = /\.(js|css|json|wasm)$/.test(file)
  const isText = /\.(html|js)$/.test(file)
  const old = readFileSync(file)
  const read = isNewer && isText ? Buffer.from(old.toString().replaceAll(PROGRAM, NEWER)) : old
  const content =
    isForeign && file.endsWith('.html')
      ? Buffer.concat([read, Buffer.from(`<script defer src="${FOREIGN}"></script>`)])
      : read
  const whole = isPacked ? gzipSync(content) : content
  const from = isPacked ? 0 : Number(request.headers.range?.match(/bytes=(\d+)-/)?.[1] ?? 0)
  begun.push(`${path}${from ? ` from ${from}` : ''}`)
  response.writeHead(from ? 206 : 200, {
    'Content-Type': TYPES[file.split('.').at(-1)!] ?? 'application/octet-stream',
    'Content-Length': whole.length - from,
    'Cache-Control': 'no-store',
    ...(isPacked && { 'Content-Encoding': 'gzip' }),
    ...(from && { 'Content-Range': `bytes ${from}-${whole.length - 1}/${whole.length}` }),
  })
  answers.set(response, whole.subarray(from))
  response.on('close', () => answers.delete(response))
})
setInterval(() => {
  let left = share
  // A browser that does not read any more gets nothing
  const open = [...answers].filter(([response]) => !response.writableNeedDrain)
  for (const [i, [response, rest]] of open.entries()) {
    const part = rest.subarray(0, Math.ceil(left / (open.length - i)))
    left -= part.length
    if (part.length === rest.length) {
      answers.delete(response)
      response.end(part)
    } else {
      answers.set(response, rest.subarray(part.length))
      response.write(part)
    }
  }
}, STEP)
server.listen(0)
const { port } = server.address() as { port: number }
const root = `http://localhost:${port}/${address}`
function cut() {
  works = false
  server.closeAllConnections()
}

mkdirSync(OUT, { recursive: true })
const browser = await openBrowser()
let bad = 0
const check = (good: boolean, what: string) => {
  if (!good) bad++
  console.log(`${good ? '    ' : 'BAD '}${what}`)
}
const say = (page: Page) =>
  page
    .evaluate(() => {
      const flow = Reflect.get(globalThis, 'flow')
      const text = document.getElementById('message')!.textContent
      return { text, ready: Boolean(flow?.ready), drawn: Reflect.has(globalThis, 'drawn') }
    })
    .catch(() => ({ text: 'a new page', ready: false, drawn: false }))

/** Looks until the game is there. Two pictures, a moment apart, must never be the same. */
async function look(page: Page, name: string, events: Record<number, () => void>) {
  const start = performance.now()
  const passed = () => (performance.now() - start) / 1000
  let [still, last, before] = [0, '', Buffer.alloc(0)]
  for (let shot = 0; passed() < 150; shot++) {
    for (const [time, event] of Object.entries(events))
      if (passed() > Number(time)) {
        event()
        delete events[Number(time)]
        console.log(`    ${passed().toFixed(1)} s: ${event.name}`)
      }
    const { text, ready, drawn } = await say(page)
    const path = `${OUT}/${name}-${passed().toFixed(0)}.png`
    const { data } = readPng(await page.screenshot({ path }))
    still = before.equals(data) ? still + 1 : 0
    before = Buffer.from(data)
    if (still === 4) check(false, `${name}: nothing moves at ${passed().toFixed(1)} s`)
    const now = `${ready ? 'the game runs' : 'loading'}${text ? `, "${text}"` : ''}`
    if (now !== last) console.log(`    ${passed().toFixed(1)} s: ${now}`)
    last = now
    if (ready && drawn && !Object.keys(events).length)
      return check(true, `${name}: ready after ${passed().toFixed(1)} s`)
    await page.waitForTimeout(400)
  }
  check(false, `${name}: not ready`)
}

const back = () => {
  works = true
  hangs = false
}
const hang = () => {
  hangs = true
  answers.clear()
}
const tests: [string, Record<number, () => void>][] = [
  ['slow', {}],
  ['breaks', { 6: cut, 14: back, 18: cut, 58: back }],
  ['program', { 0.2: cut, 8: back }],
  ['hangs', { 0.2: hang, 10: back }],
]
for (const [name, events] of tests) {
  begun.length = 0
  works = true
  const page = await browser.newPage({ viewport: { width: 640, height: 480 } })
  page.on('pageerror', error => console.log('ERROR', error.message))
  await page.goto(root, { waitUntil: 'commit' })
  await look(page, name, events)
  console.log(`    ${begun.join(' ')}`)
  await page.close()
}

isForeign = true
// On a slow line the page would not load again before the end
share = shareOf(100)
/** Longer than app/start/start.ts waits for the program. */
const WAITS = 30_000
await Promise.all(
  ['fails', 'hangs'].map(async how => {
    const page = await browser.newPage({ viewport: { width: 640, height: 480 } })
    let loads = 0
    page.on('framenavigated', () => loads++)
    // Without an answer it hangs
    await page.route(FOREIGN, route =>
      how === 'fails' ? route.abort('blockedbyclient') : undefined
    )
    await page.goto(root, { waitUntil: 'commit' })
    await page.waitForTimeout(WAITS)
    const { ready, drawn } = await say(page)
    check(
      loads === 1 && ready && drawn,
      `a script of somebody else ${how}: ${loads} loads, the game ${ready && drawn ? 'runs' : 'does not run'}`
    )
    await page.close()
  })
)
isForeign = false
/** The page asks for the program several times in this time. */
const ASKS = 14_000
for (const [answer, how, repair] of [
  ['nothing', 'it is there again', () => (isGone = false)],
  ['a page of others', 'it is there again', () => (isGone = false)],
  ['nothing', 'it has another name', () => (isNewer = true)],
] as const) {
  const page = await browser.newPage({ viewport: { width: 640, height: 480 } })
  let loads = 0
  page.on('framenavigated', () => loads++)
  isGone = true
  gives = answer
  pages = 0
  await page.goto(root, { waitUntil: 'commit' })
  await page.waitForTimeout(ASKS)
  const without = loads
  repair()
  await page.waitForTimeout(ASKS)
  const { ready, drawn } = await say(page)
  check(
    without === 1 && loads === 2 && ready && drawn,
    `${answer} comes for the program, then ${how}: ${without} loads, then ${loads}, the game ${ready && drawn ? 'runs' : 'does not run'}`
  )
  await page.close()
}
await browser.close()
server.close()
console.log(bad ? `BAD ${bad} times` : 'It always goes on')
process.exit(bad ? 1 : 0)
