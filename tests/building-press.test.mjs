import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import test from 'node:test'
import { bindHudPress } from '../app/hud-press.ts'

// Decoded RGBA hashes from the independently replayed HFX frame groups
// and the +18 sprites in normal atlas order followed by Guard Post.
const images = [
  [
    'building-button-normal',
    24,
    24,
    '017a670399123e91ea1e3f581105d78af212735910403c89deb2bab70d34eed6',
  ],
  [
    'building-button-hover',
    24,
    24,
    '78431b0da92e93dae8322a98166102c81336818f29d1294a84202944f5c1a16c',
  ],
  [
    'building-button-pressed',
    24,
    24,
    '63541ab0228b24d9016717ee8f88dbfb3335f01d780108a49256a49ad47637fe',
  ],
  [
    'building-icons-pressed',
    336,
    47,
    'dab1493de33d4dbd8f8472d749fd98d158df79bac5170fa13cf7eb402311a1ab',
  ],
]
test('delivered Buildings frame and press images retain every imported pixel', () => {
  for (const [name, w, h, digest] of images) {
    const png = readFileSync(new URL('../public/original/' + name + '.png', import.meta.url))
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[24], png[25]], [w, h, 8, 6])
    // import-original.png writes one IDAT with unfiltered rows.
    assert.equal(png.toString('ascii', 37, 41), 'IDAT')
    const data = inflateSync(png.subarray(41, 41 + png.readUInt32BE(33)))
    const stride = w * 4 + 1
    assert.equal(data.length, stride * h)
    const hash = createHash('sha256')
    for (let i = 0; i < data.length; i += stride) {
      assert.equal(data[i], 0)
      hash.update(data.subarray(i + 1, i + stride))
    }
    assert.equal(hash.digest('hex'), digest, name)
  }
})

test('building press tracks only the initiating pointer and clears on exit, cancel, blur and teardown', t => {
  class Button extends EventTarget {
    dataset = {}
    disabled = false
    closest(selector) {
      assert.equal(selector, 'button')
      return this
    }
  }
  const panel = new Button()
  const win = new EventTarget()
  const previous = { Element: globalThis.Element, window: globalThis.window }
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
  })
  globalThis.Element = Button
  globalThis.window = win
  const changes = []
  const unmount = bindHudPress(panel, button => changes.push(button))
  function send(type, button = 0, pointerId = 7, isPrimary = true) {
    const event = Object.assign(new Event(type), { button, pointerId, isPrimary })
    if (type === 'pointerup' || type === 'pointercancel') win.dispatchEvent(event)
    panel.dispatchEvent(event)
    return Object.hasOwn(panel.dataset, 'held')
  }
  panel.disabled = true
  assert.equal(send('pointerdown'), false)
  panel.disabled = false
  panel.ariaDisabled = 'true'
  assert.equal(send('pointerdown'), false)
  assert.deepEqual(changes, [])
  panel.ariaDisabled = 'false'
  assert.equal(send('pointerdown', 1), false)
  assert.equal(send('pointerdown', 0, 8, false), false)
  for (const side of [0, 2]) {
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave']) {
      assert.equal(send('pointerdown', side), true)
      assert.equal(send('pointerup', side, 8), true)
      assert.equal(send(end, side), false)
      assert.equal(send('pointerenter', side), false)
      assert.deepEqual(changes.splice(0), [panel, null])
    }
  }
  assert.equal(send('pointerdown'), true)
  // A modal intercepts the release before the panel sees it.
  win.dispatchEvent(Object.assign(new Event('pointerup'), { pointerId: 7 }))
  assert.equal(Object.hasOwn(panel.dataset, 'held'), false)
  assert.equal(send('pointerdown'), true)
  win.dispatchEvent(new Event('blur'))
  assert.equal(Object.hasOwn(panel.dataset, 'held'), false)
  assert.equal(send('pointerdown'), true)
  unmount()
  assert.deepEqual(changes, [panel, null, panel, null, panel, null])
  assert.equal(Object.hasOwn(panel.dataset, 'held'), false)
  assert.equal(send('pointerdown'), false)
})
