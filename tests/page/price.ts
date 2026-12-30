/**
 * What does a picture cost the graphics card? Times each pass of frozen scenes, in the page.
 *
 *     node tests/page/price.ts                                     the page of this folder
 *     node tests/page/price.ts http://localhost:5173 http://localhost:5174    old and new code in turn
 *     node tests/page/price.ts --only day,storm --size 1800x978 --fine 2
 *     node tests/page/price.ts --software --size 640x360 --fine 1  without a card. Only the pictures count
 *
 * It takes the installed Chrome, in a window that has to stay in front. Plug the computer in and let nothing
 * else run. The scenes are made by tests/original/picture.py: `--all .tools/reference --only m1 m2 m5 m10 m18 globe-half`.
 *
 * Gives a table for each scene, the pictures in work/price, and how far they are from those of the first page.
 * A card with tiles, as Apple's, begins a pass before the last one has ended. So a pass costs the time from the end of
 * all before it to its own end, and the sum of them is the whole picture. Other programs only
 * add time, so a tenth of the pictures is quicker than what is shown. Trust the difference of two pages, not one number alone.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { chromium, type Page } from 'playwright-core'
import { createServer } from 'vite'
import { openBrowser } from '../../tools/browser.ts'
import { readPng, writePng } from '../png.ts'

const OUT = 'work/price'
const HD = '&set=2D-HD,world resolution:1'
const BEHIND = 'turn(c => ({ angle: c.angle + 1024 }));'
/** Address, and what is done before the picture stands still. */
const SCENES: Record<string, readonly [address: string, script: string]> = {
  day: [`?scene=m10${HD}`, ''],
  water: [
    `?scene=m10${HD}`,
    `picture.sky.hour = 17.9; turn(c => { const a = c.angle * Math.PI / 1024 + Math.PI
      return { angle: c.angle + 1024, x: c.x + 1400 * Math.sin(a), y: c.y + 1400 * Math.cos(a) } })`,
  ],
  close: [`?scene=m10${HD}`, 'camera.zoom.go(-0.8, 0)'],
  world: [`?scene=m10${HD}`, 'camera.zoom.go(2.65, 0)'],
  storm: [`?scene=m1${HD}`, "picture.change({ hdWeather: 'storm' }); picture.sky.hour = 11"],
  snow: [`?scene=m18${HD}`, "picture.change({ hdWeather: 'snow' })"],
  desert: [`?scene=m5${HD}`, `picture.sky.hour = 12; ${BEHIND}`],
  night: [`?scene=m2${HD}`, 'picture.sky.hour = 23'],
  normal: ['?scene=m10', ''],
  'normal-globe': ['?scene=globe-half', ''],
}
/**
 * Groups of pictures: until the card runs at full speed, and those that are measured, for each round and page.
 * The first of each group only wakes the card up: it counts for nothing.
 */
const GROUP = 3
const [WARM, COUNTED] = [15, 25]
/** Each page has its turn so often, because a warm computer gets slower. */
const ROUNDS = 6

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    only: { type: 'string' },
    size: { type: 'string', default: '1800x978' },
    fine: { type: 'string', default: '2' },
    software: { type: 'boolean' },
  },
})
const [width, height] = values.size.split('x').map(Number) as [number, number]
const [warm, counted, rounds, group] = values.software
  ? [0, 1, 1, 1]
  : [WARM, COUNTED, ROUNDS, GROUP]

/** Runs before the page: each pass writes when it begins and ends. */
const WATCH = `(() => {
  const own = globalThis.price = { on: false, passes: [] }
  const ask = GPUAdapter.prototype.requestDevice
  GPUAdapter.prototype.requestDevice = async function (wish = {}) {
    const extra = this.features.has('timestamp-query') ? ['timestamp-query'] : []
    own.timed = extra.length > 0
    const wanted = new Set([...(wish.requiredFeatures ?? []), ...extra])
    return own.device = await ask.call(this, { ...wish, requiredFeatures: [...wanted] })
  }
  const view = GPUTexture.prototype.createView
  GPUTexture.prototype.createView = function (wish) {
    const made = view.call(this, wish), by = wish?.baseMipLevel ?? 0
    made.own = Math.max(this.width >> by, 1) + 'x' + Math.max(this.height >> by, 1) + ' ' + this.format +
      (this.sampleCount > 1 ? ' x' + this.sampleCount : '')
    return made
  }
  const MOST = 512
  const begin = GPUCommandEncoder.prototype.beginRenderPass
  GPUCommandEncoder.prototype.beginRenderPass = function (wish) {
    const at = own.passes.length
    if (!own.on || !own.timed || at >= MOST) return begin.call(this, wish)
    own.set ??= own.device.createQuerySet({ type: 'timestamp', count: 2 * MOST })
    const timestampWrites = { querySet: own.set, beginningOfPassWriteIndex: 2 * at, endOfPassWriteIndex: 2 * at + 1 }
    const views = [...wish.colorAttachments].map(one => one?.view?.own ?? 'window')
    own.passes.push(views.join(' + ') || 'depth ' + wish.depthStencilAttachment?.view?.own)
    return begin.call(this, { ...wish, timestampWrites })
  }
  /** The times of the passes of the last picture, in milliseconds. */
  own.read = async () => {
    const { device, set, passes } = own, size = 16 * passes.length
    if (!size) return []
    const { QUERY_RESOLVE, COPY_SRC, COPY_DST, MAP_READ } = GPUBufferUsage
    const from = device.createBuffer({ size, usage: QUERY_RESOLVE | COPY_SRC })
    const to = device.createBuffer({ size, usage: MAP_READ | COPY_DST })
    const encoder = device.createCommandEncoder()
    encoder.resolveQuerySet(set, 0, 2 * passes.length, from, 0)
    encoder.copyBufferToBuffer(from, 0, to, 0, size)
    device.queue.submit([encoder.finish()])
    await to.mapAsync(GPUMapMode.READ)
    const times = [...new BigInt64Array(to.getMappedRange())].map(one => Number(one) / 1e6)
    from.destroy(); to.destroy()
    return times
  }
})()`

/** Time, wind, weather and clouds stand still. So two pictures of the same code are equal. */
const freeze = (script: string) => `(async () => {
  const { draw } = picture
  let moved = {}
  picture.draw = moment => {
    const { camera } = moment
    draw.call(picture, globalThis.moment = { ...moment, dt: 0, camera: { ...camera, ...moved } })
  }
  globalThis.turn = how => void (moved = how(globalThis.moment.camera))
  const frames = async count => { while (count--) await new Promise(requestAnimationFrame) }
  await frames(2)
  picture.sky.runs = false
  picture.sky.hour = 9
  picture.change({ hdWeather: 'clear' })
  ${script}
  const { hd } = picture.inside().stage
  if (hd) {
    hd.clouds.mission(7)
    hd.clouds.risen = 0
    if (hd.heaven.stars) hd.heaven.stars.time.value = 0
  }
  await frames(8)
})()`

/** Draws the same picture again and again, without a break, or the card would slow down. */
const MEASURE = `(async ([warm, counted, group]) => {
  const { price } = globalThis, { draw } = picture, { moment } = globalThis
  picture.draw = () => {}
  const all = [], processor = []
  for (let i = 0; i < warm + counted; i++) {
    price.passes = []
    price.on = true
    const [from, starts] = [performance.now(), []]
    for (let k = 0; k < group; k++) {
      starts.push(price.passes.length)
      draw.call(picture, moment)
    }
    const took = (performance.now() - from) / group
    price.on = false
    const times = await price.read()
    if (i < warm) continue
    processor.push(took)
    let last = 0
    starts.forEach((start, k) => {
      const found = {}, seen = {}
      for (let pass = start; pass < (starts[k + 1] ?? price.passes.length); pass++) {
        const name = price.passes[pass], same = seen[name] = (seen[name] ?? 0) + 1
        const [begins, ends] = [times[2 * pass], times[2 * pass + 1]]
        found[same > 1 ? name + ', ' + same : name] = Math.max(ends - Math.max(begins, last), 0)
        last = Math.max(last, ends)
      }
      if (k || group === 1) all.push(found)
    })
  }
  picture.draw = draw
  return { all, processor }
})`

interface Times {
  /** Of each picture: its passes by name, without those that it has left out. */
  all: Record<string, number>[]
  processor: number[]
}

/** A tenth of the numbers is smaller. */
const tenth = (numbers: number[]) =>
  numbers.toSorted((a, b) => a - b)[Math.floor(numbers.length / 10)] ?? Number.NaN
const inMs = (time: number) => time.toFixed(3).padStart(8)
const WHOLE = 'WHOLE PICTURE'

/** All rounds together, for each pass and in whole. A pass of every second picture counts half. */
function rowsOf(rows: Times[]): Map<string, number> {
  const found = new Map<string, number>()
  const all = rows.flatMap(one => one.all)
  for (const name of new Set(all.flatMap(one => Object.keys(one)))) {
    const times = all.flatMap(one => one[name] ?? [])
    found.set(name, (tenth(times) * times.length) / all.length)
  }
  found.set(
    WHOLE,
    [...found.values()].reduce((sum, one) => sum + one, 0)
  )
  found.set('processor', tenth(rows.flatMap(one => one.processor)))
  return found
}

/** How far two pictures are from each other, of 255, and the share of pixels that are off by more than 8. */
function apart(one: Buffer, two: Buffer, name: string): string {
  const [a, b] = [readPng(one), readPng(two)]
  if (a.data.length !== b.data.length) return 'pictures of other sizes'
  const data = new Uint8Array(a.data.length)
  let [sum, far] = [0, 0]
  for (let i = 0; i < data.length; i += 3) {
    let most = 0
    for (let k = i; k < i + 3; k++) {
      const off = Math.abs(a.data[k]! - b.data[k]!)
      sum += off
      most = Math.max(most, off)
      data[k] = Math.min(8 * off, 255)
    }
    if (most > 8) far++
  }
  writeFileSync(`${OUT}/${name}-difference.png`, writePng({ ...a, data }))
  return `pictures: ${(sum / data.length).toFixed(3)} apart, ${((300 * far) / data.length).toFixed(2)} % of the pixels clearly`
}

const server = positionals.length ? undefined : await createServer({ server: { open: false } })
await server?.listen()
const pages = positionals.length ? positionals : [server!.resolvedUrls!.local[0]!]
const browser = values.software
  ? await openBrowser()
  : await chromium.launch({
      channel: 'chrome',
      headless: false,
      // Else times are only good to a tenth of a millisecond
      args: ['--enable-unsafe-webgpu', '--disable-dawn-features=timestamp_quantization'],
    })
mkdirSync(OUT, { recursive: true })

for (const name of values.only?.split(',') ?? Object.keys(SCENES)) {
  const [address, script] = SCENES[name]!
  const open: Page[] = []
  const shots: Buffer[] = []
  for (const [i, url] of pages.entries()) {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: Number(values.fine),
    })
    page.on('pageerror', error => console.log(name, error.message))
    await page.addInitScript(WATCH)
    await page.goto(new URL(address, url).href)
    await page.waitForFunction('globalThis.drawn', undefined, { timeout: 200_000 })
    await page.evaluate(freeze(script))
    const shot = await page.screenshot({ path: `${OUT}/${name}-${i + 1}.png`, timeout: 200_000 })
    shots.push(shot)
    open.push(page)
  }
  const times: Times[][] = open.map(() => [])
  for (let round = 0; round < rounds; round++)
    for (const [i, page] of open.entries()) {
      await page.bringToFront()
      times[i]!.push(await page.evaluate<Times>(`${MEASURE}([${warm}, ${counted}, ${group}])`))
    }
  const tables = times.map(rowsOf)
  console.log(`\n${name}, milliseconds${pages.length > 1 ? ' of each page' : ''}`)
  const most = (row: string) => Math.max(...tables.map(table => table.get(row) ?? 0))
  const names = new Set(tables.flatMap(table => [...table.keys()]))
  for (const row of [...names].toSorted((a, b) => most(b) - most(a))) {
    const numbers = tables.map(table => (table.has(row) ? inMs(table.get(row)!) : '       -'))
    const [first, last] = [tables[0]!.get(row), tables.at(-1)!.get(row)]
    const less =
      first && last && open.length > 1 ? `${((last / first - 1) * 100).toFixed(0)} %` : ''
    console.log(numbers.join(''), less.padStart(7), '', row)
  }
  for (let i = 1; i < shots.length; i++)
    console.log(apart(shots[0]!, shots[i]!, `${name}-${i + 1}`))
  for (const page of open) await page.close()
}
await browser.close()
await server?.close()
