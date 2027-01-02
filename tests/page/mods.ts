/**
 * Mods in the running page, with the example of mods/: switched on and off, added as a file, dropped, by
 * an address, broken, with a mission of their own, in saved games, and after the graphics card was lost.
 *
 *     node tests/page/mods.ts
 *
 * `pnpm run dev` has to run, or PAGE is the address of the page. Pictures go to work/mods-*.png.
 */
import { mkdirSync } from 'node:fs'
import type { Page } from 'playwright-core'
import type { Mods, Picture, Saves, Settings, Interface } from '../../app/parts.ts'
import type { Game } from '../../bridge/game.ts'
import { LOCKED, OPTIONS, PLAYING } from '../../bridge/situation.ts'
import { openBrowser } from '../../tools/browser.ts'
import { readPng } from '../png.ts'
import { zip } from '../zip.ts'

declare const game: Game
declare const mods: Mods & { running: readonly string[] }
declare const settings: Settings
declare const saves: Saves
declare const interfaces: Interface
declare const picture: Picture
declare const flow: { ready: boolean }

const PAGE = process.env.PAGE ?? 'http://localhost:5173/'
mkdirSync('work', { recursive: true })
const browser = await openBrowser()
let bad = 0
function report(good: boolean, what: string, value: unknown = '') {
  if (!good) bad++
  console.log(`${good ? '     ' : 'WRONG'} ${what} ${value === '' ? '' : JSON.stringify(value)}`)
}

const context = await browser.newContext({ viewport: { width: 960, height: 540 } })
let page = await context.newPage()
let asked: string[] = []
page.on('request', request => asked.push(request.url()))
let complaints: string[] = []
page.on('console', line => line.type() === 'error' && complaints.push(line.text().split('\n')[0]!))
page.on('pageerror', error => report(false, 'an error nobody has caught:', error.message))

const load = async (address: string) => {
  await page.goto(`${PAGE}${address}`)
  await page.waitForFunction('globalThis.drawn && flow.ready', undefined, { timeout: 90_000 })
}
const message = () => page.textContent('#message')
const running = () => page.evaluate(() => [...mods.running])
/** What of the example is there: element, keys, settings, hooks, cue, slots of the huts. */
const there = () =>
  page.evaluate(() => [
    interfaces.layouts.names().includes('example banner'),
    settings.all.some(({ name }) => name === 'example mana'),
    game.list('building_types', 'building_type')[3]!.slots,
  ])
/** Our settings over the game, on the page Mods. */
async function openList(on: Page) {
  await on.evaluate(number => {
    game.engine.call('open_pause_menu')
    game.engine.call('open_menu', number)
  }, OPTIONS)
  await on.waitForSelector('.pop-window', { timeout: 30_000 })
  await on.locator('nav button', { hasText: 'Mods' }).click()
}
async function closeList() {
  await page.locator('footer button', { hasText: 'Back' }).click()
  // The menu over the game is still there, and no turn runs
  await page.evaluate(() => void game.engine.call('leave_pause_menu'))
}
const gone = () => page.waitForSelector('.pop-window', { state: 'detached' })
const row = (name: string) => page.locator('.pop-row', { hasText: name }).first()

// Without mods -------------------------------------------------------------------------------

await load('?mission=1')
const extra = asked.filter(
  url => /\/mods\/|kit\.ts/.test(url) && !/mods\.ts|order\.ts|ask\.ts/.test(url)
)
report(extra.length === 0, 'without mods nothing of them is loaded', extra)
const plain = await there()
report(plain[0] === false, 'nothing of the example is there', plain)

// On and off ---------------------------------------------------------------------------------

await openList(page)
await row('Feast Day').locator('button').click()
await page.waitForFunction(() => mods.running.length === 1)
await page.waitForSelector('text=The Ring')
await page.screenshot({ path: 'work/mods-list.png' })
const on = await there()
report(
  on[0] === true && on[1] === true && on[2] === (plain[2] as number) + 1,
  'on, in the middle of a mission',
  on
)
await closeList()
await gone()
await load('?mission=1')
report((await running()).join() === 'Feast Day', 'it is on after a reload', await running())
report((await message()) === '', 'no message', await message())
await page.waitForFunction(() => game.state.turn > 60, undefined, { timeout: 60_000 })
await page.screenshot({ path: 'work/mods-mission.png' })
const items = () =>
  page.evaluate(
    () =>
      interfaces.layouts.get('example banner')?.(game, { width: 853, height: 480 } as never).length
  )
const shown = await items()
// The tour of the mission takes no input, nor does the box that comes a moment after it
for (let free = 0; free < 3; free++) {
  if (await page.evaluate(bit => game.globals.level_flags_1 & bit, LOCKED)) {
    free = 0
    await page.keyboard.press('Space')
    await page.keyboard.press('Enter')
  }
  await page.waitForTimeout(400)
}
await page.keyboard.press('Shift+N')
const hides = () =>
  !interfaces.layouts.get('example banner')!(game, { width: 853, height: 480 } as never).length
const hidden = await page.waitForFunction(hides, undefined, { timeout: 10_000 }).catch(() => false)
report(shown! > 0 && hidden !== false, 'its key hides its element')

// The graphics card goes -----------------------------------------------------------------------

const loseCard = () => {
  const { renderer } = picture.inside()!
  Reflect.set(globalThis, 'before', picture.inside())
  const { device, gl } = renderer.backend as unknown as {
    device?: { destroy(): void }
    gl: WebGL2RenderingContext
  }
  if (!device) return gl.getExtension('WEBGL_lose_context')!.loseContext()
  // This is not reported, because the program may do it itself
  device.destroy()
  renderer.onDeviceLost({ api: 'WebGPU', message: 'lost', reason: 'unknown', originalEvent: {} })
}
const newCard = async () => {
  await page.evaluate(loseCard)
  const isBack = () => picture.inside() !== Reflect.get(globalThis, 'before') && picture.works
  await page.waitForFunction(isBack, undefined, { timeout: 60_000 })
  await page.waitForTimeout(3000)
}
await newCard()
await page.screenshot({ path: 'work/mods-card.png' })
report((await running()).length === 1, 'it goes on with another graphics card (see mods-card.png)')

// A mission of its own, and saved games ----------------------------------------------------------

await openList(page)
await page.locator('.pop-row', { hasText: 'The Ring' }).locator('button').click()
await page.waitForFunction(() => flow.ready && game.globals.level_number === 200)
await page.waitForFunction(() => game.state.turn > 40, undefined, { timeout: 60_000 })
await page.screenshot({ path: 'work/mods-level.png' })
const people = () => page.evaluate(() => [game.globals.interface_state, game.player.people_count])
report(String(await people()) === `${PLAYING},7`, 'its mission plays', await people())
await page.evaluate(() => Reflect.get(globalThis, 'restart')())
await page.waitForFunction(() => flow.ready && game.state.turn < 30 && game.state.turn > 2)
report((await people())[1] === 7, 'and starts again', await people())
await page.evaluate(() => void saves.save(1, 'Ring'))
await page.waitForFunction(async () => (await saves.file(1)) !== undefined)
await load('?mission=2')
await page.evaluate(() => saves.load(1))
await page.waitForFunction(() => flow.ready && game.globals.level_number === 200, undefined, {
  timeout: 60_000,
})
report((await people())[1] === 7 && (await message()) === '', 'and is loaded', await message())

// Off
await openList(page)
await row('Feast Day').locator('button').click()
await page.waitForFunction(() => mods.running.length === 0)
await closeList()
await gone()
report(String(await there()) === String(plain), 'off: nothing of it is left', await there())
complaints = []
await load('?mission=1')
report(String(await there()) === String(plain) && !(await running()).length, 'also after a reload')
await page.evaluate(() => saves.load(1))
await page.waitForFunction(() => flow.ready && document.getElementById('message')!.textContent)
report(
  (await message()) === 'This game was saved with mods that are not on now: Feast Day 1.0.' &&
    (await page.evaluate(() => flow.ready && game.globals.level_number === 1)),
  'a saved game of its mission leaves on what is on, and says which mod is missing',
  complaints.splice(0).map(line => line.slice(0, 60))
)

// Broken without an error of their own ---------------------------------------------------------

const WRONG: Record<string, [code: string, names: string]> = {
  nothing: ["api.layout.add('x', () => [null])", 'x'],
  nowhere: ["api.layout.add('x', () => [api.items.text('f00t3-0', 'abc', NaN, 8)])", 'x'],
  unknown: ["api.layout.add('x', () => [{ kind: 'dot', x: 1, y: 1, width: 9, height: 9 }])", 'x'],
  hook: ["api.layout.hook('panel.lower', { after: call => (call.result = 5) })", 'panel.lower'],
  land: ["api.picture.shade('land', () => {})", 'shade land'],
  world: ["api.picture.shade('world', () => 5)", 'shade world'],
}
/** Three items that cannot be drawn, each in a part of its own. */
const THREE = "...['a', 'b', 'c'].map(glide => api.items.text('f00t3-0', 'abc', NaN, 8, { glide }))"
const COUNTS = `const count = globalThis.count ??= {}
  api.layout.hook('panel.lower', { after() { count[api.info.id] = (count[api.info.id] ?? 0) + 1 } })`
const wrong = (id: string) => ({ id, name: id, version: '1.0', game: 1 })
const others = {
  ...Object.fromEntries(Object.entries(WRONG).map(([id, [code]]) => [id, code])),
  slow: 'return new Promise(() => {})',
  good: '',
  first: COUNTS,
  second: COUNTS,
  third: `api.layout.hook('panel.lower', { after(call) { call.result = [...call.result, ${THREE}] } })`,
  // Land and models are green, and at the end red and green change places
  shades: `for (const what of ['land', 'models'])
      api.picture.shade(what, (_, { tsl }) => tsl.vec3(0, 1, 0))
    api.picture.shade('world', colour => colour.yxz)`,
  // Three balls side by side: red in our light, green as it is, and violet in a group under half a blue one
  things: `api.picture.layer(({ kit, thing, add, onScreen }) => {
    const { vec3, vec4, uniform, positionGeometry: p } = kit.tsl
    const shape = new kit.SphereGeometry(250)
    const at = uniform(new kit.Vector4())
    const own = (colour, more) => {
      const material = Object.assign(new kit.NodeMaterial(), { fragmentNode: colour }, more)
      material.vertexNode = onScreen(vec3(at.x.add(p.x.mul(2)), at.y.add(p.z.mul(2)), at.z.add(p.y)))
      const mesh = new kit.Mesh(shape, material)
      mesh.frustumCulled = false
      mesh.renderOrder = more ? 5 : 2
      return mesh
    }
    const group = new kit.Group()
    group.add(own(vec4(1, 0, 1, 1)), own(vec4(0, 0, 1, 0.5), { transparent: true }))
    add(group)
    const balls = [
      thing(shape, 0xff0000).place,
      thing(shape, vec3(0, 1, 0)).place,
      (x, y, height) => at.value.set(x, y, height, 0),
    ]
    return { draw: ({ camera: { x, y, angle } }) => balls.forEach((place, i) => {
      const way = (i - 1) * 1200
      const turn = (angle * Math.PI) / 1024
      place(x + way * Math.cos(turn), y - way * Math.sin(turn), 700)
    }) }
  })`,
}
let breaks = 0
await page.route(`${PAGE}mods/**`, route => {
  const [id, file] = new URL(route.request().url()).pathname.split('/').slice(-2)
  if (file === 'index.json') {
    const list = Object.keys(others).map(one => [one, { info: wrong(one), files: ['main.js'] }])
    const number = { info: { ...wrong('number'), needs: { good: 1 } }, files: [] }
    // The page complains of it whenever it looks at the list
    const isAsked = page.url().includes('number')
    return route.fulfill({ json: { ...(isAsked && { number }), ...Object.fromEntries(list) } })
  }
  if (id === 'good' && breaks && breaks--) return route.abort()
  const code = others[id as keyof typeof others]
  return route.fulfill({
    contentType: 'text/javascript',
    body: `export default api => { ${code} }`,
  })
})
for (const [id, [, name]] of Object.entries(WRONG)) {
  complaints = []
  await load(`?mission=1&mods=${id}`)
  await page.waitForFunction(() => game.state.turn > 10, undefined, { timeout: 60_000 })
  const told = complaints.filter(line => line.startsWith(`${id}: ${name}: `))
  await page.screenshot({ path: `work/mods-wrong-${id}.png` })
  report(told.length === 1 && complaints.length === 1, `${id}: one complaint names it`, complaints)
}
complaints = []
await load('?mission=1&mods=first,second,third')
await page.waitForFunction(() => game.state.turn > 10, undefined, { timeout: 60_000 })
const counts = () => page.evaluate(() => ({ ...Reflect.get(globalThis, 'count') }))
const early = await counts()
await page.waitForTimeout(1000)
const late = await counts()
report(
  complaints.length === 1 &&
    complaints[0]!.startsWith('third: panel.lower') &&
    late.first > early.first &&
    late.second > early.second,
  'three wrong items of one mod are one complaint, and the hooks of others go on',
  [complaints, early, late]
)

type Is = (red: number, green: number, blue: number) => boolean
/** How much of the picture has each of these colours. */
async function shares(name: string, ...colours: Is[]) {
  const { data } = readPng(await page.screenshot({ path: `work/mods-${name}.png` }))
  const found = colours.map(() => 0)
  for (let at = 0; at < data.length; at += 3)
    colours.forEach((is, i) => is(data[at]!, data[at + 1]!, data[at + 2]!) && found[i]!++)
  return found.map(count => count / (data.length / 3))
}
const red = async () => (await shares('shades', (r, g, b) => r > 250 && g < 5 && b < 5))[0]!
await load('?mission=1&mods=shades')
await page.waitForFunction(() => game.state.turn > 10, undefined, { timeout: 60_000 })
await page.waitForTimeout(1000)
const shadedBefore = await red()
await newCard()
const shadedAfter = await red()
report(shadedBefore > 0.2 && shadedAfter > 0.2, 'another graphics card has the shades too', [
  shadedBefore,
  shadedAfter,
])

complaints = []
await load('?mission=1&mods=things&set=2d-hd:low')
// 2D-HD makes strong colours paler
const BALLS: Is[] = [
  (r, g, b) => r > 90 && r > 2.2 * Math.max(g, b),
  (r, g, b) => g > 150 && g > 1.8 * Math.max(r, b),
  (r, g, b) => b > 150 && b > 1.2 * r && r > 1.2 * g,
]
const things: number[][] = []
for (const hd of [undefined, 'off', 'low'] as const) {
  if (hd) await page.evaluate(level => picture.change({ hd: level }), hd)
  await page.waitForTimeout(500)
  await page.waitForFunction(() => !picture.changes && !picture.dresses, undefined, {
    timeout: 60_000,
  })
  await page.waitForTimeout(1000)
  things.push(await shares(`things-${things.length}`, ...BALLS))
}
report(
  things.flat().every(share => share > 0.01) && !complaints.length,
  'things of a mod, a group and what is half transparent are in 2D-HD, without it, and in it again',
  [things, complaints]
)

breaks = 2
await load('?mission=1&mods=good')
report(
  (await running()).join() === 'good' && (await message()) === '' && !breaks,
  'its files come over a line that breaks'
)
await page.evaluate(() => {
  const { tick } = game
  game.tick = () => {
    game.tick = tick
    throw new Error('unreachable')
  }
})
await page.waitForSelector('.pop-window h1')
const stopped = await page.textContent('.pop-window')
report(
  /has stopped.*Mods are on.*: good .*mods=off/.test(stopped!),
  'if the engine breaks the window for a report names the mods',
  stopped
)

await load('?mission=1&mods=slow,number,good')
report(
  (await running()).join() === 'good' && /slow: did not start.*20 seconds/.test((await message())!),
  'a mod that never gets ready is off, and the game starts',
  await message()
)
await page.evaluate(() => mods.set('slow', true))
await page.waitForTimeout(500)
await page.evaluate(() => (mods.set('slow', false), mods.set('good', false)))
await page.waitForFunction(() => !mods.running.length, undefined, { timeout: 5000 })
report(true, 'one that still starts can be switched off, and others do not wait')
await load('?mission=1&mods=number,good')
report(
  (await running()).join() === 'good' && /mods\/number: .*`needs`/.test((await message())!),
  'a wrong mod.json is named, and the others run',
  await message()
)
await page.unroute(`${PAGE}mods/**`)
await load('?mission=1')
complaints = []

// Files, addresses and errors ------------------------------------------------------------------

const info = (id: string, name: string, more = {}) =>
  JSON.stringify({ id, name, version: '1.0', game: 1, ...more })
const BROKEN = `export default api => {
  let count = 0
  for (const name of ['add_mana', 'step_person', 'step_animations'])
    api.hook(name, { before() { throw new Error('error ' + ++count) } })
  api.layout.add('broken', () => [])
}`
const QUESTION = 'h1:has-text("Add this mod?")'
async function answer(word: string) {
  await page.locator('.pop-window footer button', { hasText: word }).last().click()
  await page.waitForSelector(QUESTION, { state: 'detached' })
}
async function pick(files: Record<string, string>) {
  await page.locator('input[type=file][accept]').setInputFiles({
    name: 'mod.zip',
    mimeType: 'application/zip',
    buffer: Buffer.from(zip(files)),
  })
  await page.waitForSelector(QUESTION)
}
await openList(page)
await pick({ 'x/mod.json': info('breaks', 'Breaks'), 'x/main.js': BROKEN })
await page.screenshot({ path: 'work/mods-ask.png' })
await answer('No')
report(await page.evaluate(() => mods.all.length === 1), 'a No adds nothing')
await pick({ 'x/mod.json': info('breaks', 'Breaks'), 'x/main.js': BROKEN })
await answer('Add')
await page.waitForFunction(() => mods.all.some(({ info: { name } }) => name === 'Breaks'))
await closeList()
await gone()
await page.waitForFunction(() => mods.all.some(({ problem }) => problem), undefined, {
  timeout: 30_000,
})
report(
  (await message())!.startsWith('Breaks: switched off after three errors, the last one: error 3'),
  'three errors:',
  await message()
)
const turn = await page.evaluate(() => game.state.turn)
// The box after the tour of the mission stops the game until a key
while ((await page.evaluate(() => game.state.turn)) <= turn + 10) {
  await page.keyboard.press('Enter')
  await page.waitForTimeout(400)
}
report(true, 'the game goes on')
report(
  complaints.filter(line => line.startsWith('Breaks: ')).length === 3,
  'the console names mod and function',
  complaints.splice(0).map(line => line.slice(0, 60))
)
await load('?mission=1')
report(!(await running()).length, 'it stays off')

// A file that is dropped, without any code
await page.evaluate(
  ([content]) => {
    const data = new DataTransfer()
    data.items.add(new File([Uint8Array.from(content!)], 'songs.zip'))
    dispatchEvent(new DragEvent('drop', { dataTransfer: data }))
  },
  [[...zip({ 'mod.json': info('songs', 'Songs'), 'files/Data/New.dat': 'abc' })]]
)
await page.waitForSelector(QUESTION)
report(await page.locator('text=It has no program').isVisible(), 'a mod without code says so')
await answer('Add')
await page.waitForFunction(() => mods.running.includes('Songs'))
report((await page.evaluate(() => mods.all.length)) === 3, 'dropped, and on')

// One that still starts is replaced, and another is taken away
const start = (code: string) => `export default () => ${code}`
async function drop(files: Record<string, string>) {
  await page.evaluate(
    ([content]) => {
      const data = new DataTransfer()
      data.items.add(new File([Uint8Array.from(content!)], 'mod.zip'))
      dispatchEvent(new DragEvent('drop', { dataTransfer: data }))
    },
    [[...zip(files)]]
  )
  await page.waitForSelector(QUESTION)
  await answer('Add')
}
const waits = start('new Promise(() => (globalThis.begun = (globalThis.begun ?? 0) + 1))')
await drop({ 'mod.json': info('mine', 'Mine'), 'main.js': waits })
await page.waitForFunction(() => Reflect.get(globalThis, 'begun') === 1)
await drop({ 'mod.json': info('mine', 'Mine', { version: '1.1' }), 'main.js': start('{}') })
await page.waitForFunction(() => mods.running.includes('Mine'))
await drop({ 'mod.json': info('away', 'Away'), 'main.js': waits })
await page.waitForFunction(() => Reflect.get(globalThis, 'begun') === 2)
await page.evaluate(() => mods.remove('away'))
await page.waitForTimeout(500)
const entries = await page.evaluate(() => localStorage.getItem('mods'))
report(
  (await message()) === '' && /"mine":true/.test(entries!) && !entries!.includes('away'),
  'a mod that still starts can be replaced or taken away, and that is no error',
  [await message(), entries]
)
await page.evaluate(() => mods.remove('mine'))
await page.waitForFunction(() => !mods.running.includes('Mine'))

// A folder
await openList(page)
await page.locator('input[webkitdirectory]').setInputFiles('mods/example')
await page.waitForSelector(QUESTION)
await answer('No')
report(true, 'a folder is read too')

// By an address: the player's own copy takes the place of the page's
await page.locator('.pop-field').fill(`${PAGE}mods/example/mod.json`)
await page.locator('button', { hasText: 'Add address' }).click()
await page.waitForSelector(QUESTION)
await answer('Add')
await page.waitForFunction(() => mods.running.includes('Feast Day'), undefined, { timeout: 30_000 })
report(
  await page.evaluate(() => mods.all.find(({ info: { id } }) => id === 'example')!.added),
  'by its address'
)
await page.locator('.pop-field').fill('https://localhost:1/mod.json')
await page.locator('button', { hasText: 'Add address' }).click()
await page.waitForSelector('text=does not answer')
report(true, 'an address without an answer says so')
await page.screenshot({ path: 'work/mods-address.png' })
for (const name of ['Feast Day', 'Songs', 'Breaks'])
  await page.locator('button', { hasText: `Remove ${name}` }).click()
await page.waitForFunction(() => !mods.running.length)
await page.waitForTimeout(500)
await load('?mission=1')
await page.evaluate(() => mods.look())
const left = await page.evaluate(() => mods.all.map(({ info: { id }, added }) => `${id} ${added}`))
report(left.join() === 'example false', 'removed for good, and the one of the page is back', left)

// A start that never came to its end
await page.evaluate(() => {
  localStorage.setItem('mods', '{"example":true}')
  localStorage.setItem('mods start', 'yes')
})
await load('?mission=1')
report(
  !(await running()).length && /did not come to its end/.test((await message())!),
  'after a start without an end all are off',
  await message()
)
await load('?mission=1')
report((await running()).length === 1, 'and the next one tries again')
// Two tabs at once: the mark belongs to the first one
await page.close({ runBeforeUnload: false })
const tabs = [await context.newPage(), await context.newPage()]
await tabs[0]!.goto(`${PAGE}?mission=1`, { waitUntil: 'commit' })
await tabs[0]!.waitForFunction(() => localStorage.getItem('mods start'))
await tabs[1]!.goto(`${PAGE}?mission=1`)
for (const tab of tabs) {
  await tab.waitForFunction('globalThis.drawn && flow.ready', undefined, { timeout: 90_000 })
  report((await tab.evaluate(() => mods.running.length)) === 1, 'it runs in both of two tabs')
}
await tabs[1]!.close()
page = tabs[0]!
await load('?mission=1&mods=off')
report(!(await running()).length, '?mods=off')
await load('?scene=m1')
report(!(await running()).length, 'scenes of the judge have none')

await browser.close()
process.exitCode = bad ? 1 : 0
