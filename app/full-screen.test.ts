// Who is told about the full screen, and what the browser is asked for.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { beforeEach, test } from 'node:test'
import { hideAdvice, isFull, mayFill, offer, setFull, toggleFull } from './full-screen.ts'

const [byKey, onHomeScreen] = [{ matches: false }, { matches: false }]
let asked: string[] = []
const ask = (what: string) => async () => void asked.push(what)
const refuse = async () => Promise.reject(new Error('NotSupportedError'))

const set = (name: string, value: object) =>
  Object.defineProperty(globalThis, name, { configurable: true, value })

function open(can: { page?: boolean; phone?: object; lock?: () => Promise<void> } = {}) {
  asked = []
  byKey.matches = onHomeScreen.matches = false
  const { page = true, phone = {}, lock = ask('landscape') } = can
  const own = { requestFullscreen: ask('in') }
  set('document', {
    documentElement: page ? own : {},
    exitFullscreen: ask('out'),
    fullscreenElement: null,
    fullscreenEnabled: page || undefined,
  })
  set('navigator', page ? { keyboard: { lock: ask('Escape') }, ...phone } : phone)
  set('screen', { orientation: { lock } })
  set('sessionStorage', { getItem: () => null, setItem() {} })
}
Object.assign(globalThis, {
  matchMedia: (query: string) => (query.includes('fullscreen') ? byKey : onHomeScreen),
})
beforeEach(() => open())

test('the button shows while the page is not full, whoever has filled the screen', () => {
  assert.deepEqual([isFull(), offer()], [false, 'button'])
  byKey.matches = true
  assert.deepEqual([isFull(), offer()], [true, undefined])
  byKey.matches = false
  Object.assign(document, { fullscreenElement: {} })
  assert.deepEqual([isFull(), offer()], [true, undefined])
  // By Esc or a gesture
  Object.assign(document, { fullscreenElement: null })
  onHomeScreen.matches = true
  assert.deepEqual([isFull(), offer()], [false, undefined])
})

test('Esc stays the key of the menu, and a phone lies on its side', async () => {
  await setFull(true)
  assert.deepEqual(asked, ['in', 'Escape', 'landscape'])
  // A desktop does not turn, and a browser may refuse everything
  open({ lock: refuse })
  await setFull(true)
  assert.deepEqual(asked, ['in', 'Escape'])
  Object.assign(document, { exitFullscreen: refuse })
  await setFull(false)
})

test('an iPhone is told about its home screen, until the next tap', () => {
  open({ page: false, phone: { standalone: false } })
  assert.equal(offer(), 'button')
  assert.equal(mayFill(), false)
  toggleFull()
  assert.equal(offer(), 'advice')
  toggleFull()
  assert.equal(offer(), 'button')
  toggleFull()
  hideAdvice()
  assert.equal(offer(), 'button')
  open({ page: false, phone: { standalone: true } })
  assert.equal(offer(), undefined)
  // Another browser that cannot do it
  open({ page: false })
  assert.equal(offer(), undefined)
})

test('the page can be put on the home screen, and starts full there', () => {
  const { display, orientation, icons } = JSON.parse(
    readFileSync('public/manifest.webmanifest', 'utf8')
  ) as Record<string, unknown> & { icons: { src: string; sizes: string }[] }
  assert.deepEqual([display, orientation], ['fullscreen', 'landscape'])
  assert.equal(icons.length, 2)
  // tools/pack.ts makes them of the original program
  for (const { src, sizes } of icons.filter(icon => existsSync(icon.src))) {
    const file = readFileSync(src)
    assert.equal(sizes, `${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`)
  }
})
