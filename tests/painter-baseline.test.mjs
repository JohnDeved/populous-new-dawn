// Portable check of the browser baseline loader: no git, browser, Vite or Three.
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { installPainterBaseline } from '../scripts/painter-baseline.mjs'

const page = { evaluate: (callback, arg) => callback(structuredClone(arg)) }
const moduleUrl = source => `data:text/javascript,${encodeURIComponent(source)}`

// Stand-in for the retained class: no render; afterRender body as at e3c6cdb.
const historicalPainter = moduleUrl(`
  export class Painter {
    transparentMeshes = []
    afterRenderCalls = 0
    constructor(view) {
      this.view = view
      this.texture = {}
    }
    afterRender() {
      this.afterRenderCalls++
      while (this.transparentMeshes.length) {
        const { mesh, material, groups } = this.transparentMeshes.pop()
        mesh.material = material
        mesh.geometry.groups = groups
      }
    }
  }
`)

class LivePainter {
  texture = {}
  render() {
    throw new Error('live painter rendered a baseline frame')
  }
  afterRender() {}
}

function installScene() {
  const live = new LivePainter()
  const view = { painter: live, uniforms: { nativePainter: { value: live.texture } } }
  globalThis.window = { testScene: { view, world: { land: { flags: [] }, objectCells: [] } } }
  // As render-view.ts:1155 wires it: cleanup follows the selected painter.
  const scene = { onAfterRender: () => view.painter.afterRender() }
  return { live, view, scene }
}

afterEach(() => {
  delete globalThis.window
})

test('baseline gets a forwarding render and the live painter is untouched', async () => {
  const { live, view, scene } = installScene()
  const liveKeys = Object.keys(live)
  await installPainterBaseline(page, historicalPainter)
  const [baseline, optimized] = window.painters
  assert.equal(optimized, live)
  assert.equal(baseline.view, view)
  assert.deepEqual(Object.keys(live), liveKeys)
  assert.equal(live.render, LivePainter.prototype.render)
  assert.equal(Object.getPrototypeOf(baseline).render, undefined)

  window.selectPainter(false)
  assert.equal(view.painter, baseline)
  assert.equal(view.uniforms.nativePainter.value, baseline.texture)
  const camera = {}
  const renderer = {
    calls: [],
    render(...args) {
      this.calls.push(args)
    },
  }
  view.painter.render(renderer, scene, camera)
  assert.equal(renderer.calls.length, 1)
  assert.equal(renderer.calls[0].length, 2)
  assert.equal(renderer.calls[0][0], scene)
  assert.equal(renderer.calls[0][1], camera)
})

test('historic cleanup runs once per frame via scene.onAfterRender', async () => {
  const { view, scene } = installScene()
  await installPainterBaseline(page, historicalPainter)
  window.selectPainter(false)
  const baseline = view.painter
  const mesh = { material: 'edited', geometry: { groups: ['edited'] } }
  const groups = ['original']
  baseline.transparentMeshes.push({ mesh, material: 'original', groups })
  // Three calls scene.onAfterRender at the end of a successful render.
  view.painter.render({ render: s => s.onAfterRender() }, scene, {})
  assert.equal(mesh.material, 'original')
  assert.equal(mesh.geometry.groups, groups)
  assert.equal(baseline.afterRenderCalls, 1)

  // Renderer failures propagate; the modern finally-cleanup is not copied.
  const failing = {
    render() {
      throw new Error('render failed')
    },
  }
  assert.throws(() => view.painter.render(failing, scene, {}), /render failed/)
  assert.equal(baseline.afterRenderCalls, 1)
})

test('a baseline that already has render keeps its own', async () => {
  installScene()
  const withRender = moduleUrl(`
    export class Painter {
      texture = {}
      render() {}
      afterRender() {}
    }
  `)
  await installPainterBaseline(page, withRender)
  const [baseline] = window.painters
  assert.equal(Object.hasOwn(baseline, 'render'), false)
})
