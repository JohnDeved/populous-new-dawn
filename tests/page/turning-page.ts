/**
 * What the graphics card makes of the pictures of tests/original/turning.py: does it show models and ground
 * where tests/original/turning.ts paints them? Needs the page running (`pnpm run dev`), and that both have run before.
 *
 *     node tests/page/turning-page.ts                                all pictures of work/turning
 *     node tests/page/turning-page.ts m1 --only 5.9 --size 1280x720  some, in a wide window
 *     node tests/page/turning-page.ts m1 --look exact --webgl        an exact picture, the other backend
 *
 * The page draws the ground green and closed faces red. Things that are half transparent are left out.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { screenOf } from '../../app/screen.ts'
import { openBrowser } from '../../tools/browser.ts'
import { readPng } from '../png.ts'
import {
  change,
  GROUND,
  inFront,
  MODEL,
  nameOf,
  Ours,
  painted,
  turned,
} from '../original/turned.ts'

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    from: { type: 'string', default: 'work/turning' },
    only: { type: 'string' },
    size: { type: 'string', default: '640x480' },
    look: { type: 'string', default: '' },
    webgl: { type: 'boolean' },
    draw: { type: 'string' },
  },
})
const [width, height] = values.size.split('x').map(Number) as [number, number]
/** Pixels along the edges that may differ, at 640 x 480. */
const EDGES = 12

/** Runs in the page: only two colours from now on. PASS in stage.ts has the numbers. */
const PLAIN = `(async () => {
  const { name } = performance.getEntriesByType('resource').find(one => one.name.includes('three_tsl'))
  const { vec4 } = await import(name)
  const { renderer } = picture.inside()
  const { render } = renderer
  const scene = await new Promise(found => {
    renderer.render = function (scene, camera) {
      found(scene)
      return render.call(this, scene, camera)
    }
  })
  renderer.render = render
  for (const { material, renderOrder } of scene.children) {
    const colour = { 2: [0, 1, 0, 1], 3: [1, 0, 0, 1] }[renderOrder] ?? [0, 0, 0, 0]
    material.fragmentNode = vec4(...colour)
    material.needsUpdate = true
  }
})()`
const FRAMES = `new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))))`

if (values.draw) mkdirSync(values.draw, { recursive: true })
const browser = await openBrowser()
const total = { pictures: 0, bad: 0, holes: 0, expected: 0 }
for (const { scene, pictures } of turned(values.from, positionals, values.only)) {
  const ours = new Ours(scene)
  const screen = screenOf({ width, height, ratio: 1 }, { panel: ours.panel })
  const edges = EDGES * screen.scale ** 2
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', error => console.log(`${scene}: ${error.message}`))
  await page.goto(
    `${process.env.PAGE ?? 'http://localhost:5173/'}?scene=${scene}&part=${ours.part}&world&${values.look}${values.webgl ? '&webgl' : ''}`
  )
  await page.waitForFunction('globalThis.drawn', undefined, { timeout: 90_000 })
  await page.evaluate(PLAIN)
  for (const picture of pictures) {
    await page.evaluate(`(async () => {
      globalThis.before = (${change})(game.engine.bytes, ${JSON.stringify(picture.changed)}, globalThis.before ?? [])
      await picture.mission()
    })()`)
    await page.evaluate(FRAMES)
    const shot = await page.screenshot()
    const { data } = readPng(shot)
    const exact = values.look === 'exact'
    const list = ours.triangles(picture, screen, exact, !exact).filter(({ soft }) => !soft)
    const [here, truth] = [painted(list, screen), inFront(list, screen)]
    let [missing, more, holes, expected] = [0, 0, 0, 0]
    const isGround = (i: number) => !data[3 * i] && data[3 * i + 1] === 255
    const isModel = (i: number) => data[3 * i] === 255 && !data[3 * i + 1]
    const isMissing = (i: number) => here[i] === MODEL && isGround(i)
    const isMore = (i: number) => here[i] === GROUND && isModel(i)
    // Single pixels along an edge are rounding
    const isWide = (is: (i: number) => boolean, i: number) =>
      is(i) && is(i + 1) && is(i + width) && is(i + width + 1)
    here.forEach((what, i) => {
      if (isWide(isMissing, i)) missing++
      if (isWide(isMore, i)) more++
      if (truth[i] === MODEL && isGround(i)) holes++
      if (truth[i] === MODEL && what === GROUND) expected++
    })
    const wrong = Math.max(missing, more) > edges
    total.pictures++
    if (wrong) total.bad++
    if (holes > edges) total.holes++
    if (expected > edges) total.expected++
    if (!wrong && holes <= edges) continue
    const name = nameOf(scene, picture)
    console.log(
      `${wrong ? 'BAD ' : '    '}${name}: ${missing} pixels of ground in the model, ${more} the other way, ` +
        `holes ${holes} pixels, expected ${expected}`
    )
    if (values.draw) writeFileSync(`${values.draw}/${name}.page.png`, shot)
  }
  await page.close()
}
await browser.close()
console.log(
  `${total.pictures} pictures, ${total.bad} differ. With holes: ${total.holes}, expected ${total.expected}`
)
process.exitCode = total.bad || !total.pictures ? 1 : 0
