import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { frontendBackground, frontendScale } from '../app/frontend-composition.ts'

const source = readFileSync(new URL('../app/original-main-menu.tsx', import.meta.url), 'utf8')
const parsed = ts.createSourceFile('menu.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
const bytes = new Uint8Array(readFileSync(new URL('../public/original/frontend/composition.bin', import.meta.url)))
const handlers = new Map(), effects = []
function visit(node) {
  if (ts.isJsxAttribute(node) && ['onPointerMove', 'onPointerLeave'].includes(node.name.getText(parsed))) {
    const owner = node.parent.parent.tagName.getText(parsed)
    if (owner === 'dialog' || owner === 'div') handlers.set(node.name.getText(parsed), { owner, fn: node.initializer.expression })
  }
  if (ts.isCallExpression(node) && ['useEffect', 'useLayoutEffect'].includes(node.expression.getText(parsed))) effects.push(node.arguments[0])
  ts.forEachChild(node, visit)
}
visit(parsed)
function compile(node, context) {
  const code = ts.transpileModule(`return ${node.getText(parsed)}`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText
  return new Function(...Object.keys(context), code)(...Object.values(context))
}
function fixture(width, height, reduced = false, panel = 'main') {
  const scale = frontendScale(width, height), pending = new Map(), timers = new Map()
  const pointer = { current: { x: 320, y: 240 } }, pointerMode = { current: false }, animation = { current: 0 }, glowFrame = { current: 0 }
  let next = 0, draws = 0, hovered = 'Options'
  const context = {
    frame: { current: { getBoundingClientRect: () => ({ left: (width - 640 * scale) / 2, top: (height - 480 * scale) / 2 }) } },
    panel, scale, pointer, pointerMode, animation, glowFrame, trailerOpen: false,
    pointerDraw: { current: null }, glowStamp: { current: null },
    performance: { time: 0, now() { return this.time } },
    requestAnimationFrame: fn => { pending.set(++next, fn); return next },
    cancelAnimationFrame: id => pending.delete(id), draw: () => draws++, setHovered: value => { hovered = value },
    document: { hidden: false },
    window: {
      matchMedia: () => ({ matches: reduced }),
      setTimeout: (fn, delay) => {
        assert.equal(delay, 101)
        const id = ++next
        timers.set(id, () => { timers.delete(id); fn() })
        return id
      },
      clearTimeout: id => timers.delete(id),
    },
  }
  return { context, pending, timers, pointer, pointerMode, glowFrame, get draws() { return draws }, get hovered() { return hovered },
    move: compile(handlers.get('onPointerMove').fn, context), leave: compile(handlers.get('onPointerLeave').fn, context) }
}

test('full dialog owns pointer motion and exit, not the narrow artwork frame', () => {
  assert.equal(handlers.get('onPointerMove').owner, 'dialog')
  assert.equal(handlers.get('onPointerLeave').owner, 'dialog')
  assert.match(source, /<div ref={frame} className={styles.frame}>/)
})

test('center and both widescreen sides map to original artwork coordinates at resize and DPR', () => {
  for (const [width, height] of [[640,480], [1920,1080], [3440,1440], [2560,1440], [1365,767]]) {
    for (const dpr of [1, 1.25, 2]) {
      const f = fixture(width, height), scale = frontendScale(width, height)
      // PointerEvent client coordinates and DOM bounds are CSS pixels, regardless of DPR.
      f.context.window.devicePixelRatio = dpr
      for (const clientX of [20, width / 2, width - 20]) {
        f.move({ clientX, clientY: height / 2 })
        const expected = Math.floor((clientX - (width - 640 * scale) / 2) / scale)
        assert.deepEqual(f.pointer.current, { x: expected, y: 240 })
        assert.equal(f.pointerMode.current, true)
        assert.equal(f.pending.size, 1, 'motion coalesces, never stacks animation frames')
        const canvasWidth = Math.max(640, 2 * Math.ceil(width / (2 * scale)))
        const plain = frontendBackground(bytes, f.pointer.current, true, null, [], canvasWidth)
        const lit = frontendBackground(bytes, f.pointer.current, true, 0, [], canvasWidth)
        assert.notDeepEqual(lit, plain, 'glow reaches the mapped pointer, including side areas')
        assert.notDeepEqual(lit, frontendBackground(bytes, f.pointer.current, true, 1, [], canvasWidth), 'glow animates')
      }
    }
  }
})

test('keyboard mode, leave and repeated setup/cleanup retain one timer and no pending frame', () => {
  const timerEffect = effects.find(node => node.getText(parsed).includes('setTimeout'))
  for (const reduced of [false, true]) {
    const f = fixture(1920,1080,reduced), setup = compile(timerEffect, f.context)
    for (let cycle = 0; cycle < 3; cycle++) {
      const cleanup = setup()
      assert.equal(f.timers.size, reduced ? 0 : 1)
      f.move({ clientX: 10, clientY: 540 })
      f.pointerMode.current = false
      f.move({ clientX: 10, clientY: 540 })
      assert.equal(f.pointerMode.current, false, 'unchanged coordinates do not override keyboard mode')
      f.move({ clientX: 11, clientY: 540 })
      assert.equal(f.pointerMode.current, true)
      for (const tick of [...f.timers.values()]) {
        f.context.performance.time += 101
        f.glowFrame.current = 7; tick(); assert.equal(f.glowFrame.current, 0)
        f.context.document.hidden = true
        f.context.performance.time += 101
        const [hiddenTick] = f.timers.values()
        hiddenTick()
        assert.equal(f.glowFrame.current, 0)
        f.context.document.hidden = false
      }
      f.leave()
      assert.equal(f.pointerMode.current, false)
      assert.equal(f.hovered, null)
      assert.equal(f.pending.size, 0)
      f.move({ clientX: 12, clientY: 540 })
      cleanup()
      assert.equal(f.pending.size, 0, 'reduced-motion pointer frames also clean up')
      assert.equal(f.timers.size, 0)
    }
  }
})

test('pointer return takes one overdue frame, then holds through 100 ms', () => {
  const effect = effects.find(node => node.getText(parsed).includes('setTimeout'))
  const f = fixture(640, 480)
  const cleanup = compile(effect, f.context)()
  const render = (x = 120) => {
    f.move({ clientX: x, clientY: 260 })
    const [frame] = f.pending.values()
    f.pending.clear()
    frame()
  }
  const fire = () => {
    assert.equal(f.timers.size, 1)
    const [timer] = f.timers.values()
    timer()
    assert.equal(f.timers.size, 1)
  }
  f.context.performance.time = 100
  render()
  assert.equal(f.glowFrame.current, 0)
  f.context.performance.time = 101
  fire()
  assert.equal(f.glowFrame.current, 1)
  f.pointerMode.current = false
  f.context.performance.time = 517
  fire()
  render()
  assert.equal(f.pointerMode.current, false)
  assert.equal(f.glowFrame.current, 1)
  f.context.performance.time = 534
  render(121)
  assert.equal(f.glowFrame.current, 2)
  assert.equal(f.timers.size, 1)
  f.context.performance.time = 634
  render()
  assert.equal(f.glowFrame.current, 2)
  f.context.performance.time = 635
  fire()
  assert.equal(f.glowFrame.current, 3)
  cleanup()
  assert.equal(f.timers.size, 0)
})

test('the second clock read sets the next glow deadline across a millisecond rollover', () => {
  const effect = effects.find(node => node.getText(parsed).includes('setTimeout'))
  const f = fixture(640, 480)
  f.pointerMode.current = true
  const cleanup = compile(effect, f.context)()
  const clock = f.context.performance
  const reads = [101, 103]
  clock.now = () => reads.shift() ?? clock.time
  clock.time = 103
  const [tick] = f.timers.values()
  tick()
  assert.equal(f.glowFrame.current, 1)
  assert.equal(f.context.glowStamp.current, 103)
  clock.time = 203
  f.move({ clientX: 120, clientY: 260 })
  const [paint] = f.pending.values()
  paint()
  assert.equal(f.glowFrame.current, 1)
  clock.time = 204
  const [next] = f.timers.values()
  next()
  assert.equal(f.glowFrame.current, 2)
  cleanup()
  assert.equal(f.timers.size, 0)
})

test('resize listener has symmetric ownership across menu remounts', () => {
  const effect = effects.find(node => node.getText(parsed).includes("addEventListener('resize'"))
  const listeners = new Set(), states = []
  let opens = 0, closes = 0
  const window = { innerWidth: 1920, innerHeight: 1080,
    addEventListener: (name, fn) => { assert.equal(name, 'resize'); listeners.add(fn) },
    removeEventListener: (name, fn) => { assert.equal(name, 'resize'); listeners.delete(fn) } }
  const setup = compile(effect, { window, frontendScale, setViewport: state => states.push(state),
    dialog: { current: { showModal() { opens++ }, close() { closes++ } } } })
  for (let cycle = 0; cycle < 3; cycle++) {
    const cleanup = setup(); assert.equal(listeners.size, 1)
    window.innerWidth = 3440; window.innerHeight = 1440
    for (const resize of listeners) resize()
    assert.deepEqual(states.at(-1), { scale: 3, canvasWidth: 1148 })
    cleanup(); assert.equal(listeners.size, 0)
  }
  assert.equal(opens, closes)
})


test('Credits owns pointer motion and suspends the menu glow until returning to main', () => {
  const timerEffect = effects.find(node => node.getText(parsed).includes('setTimeout'))
  for (const reduced of [false, true]) {
    const f = fixture(1920, 1080, reduced)
    let cleanup = compile(timerEffect, f.context)()
    f.move({ clientX: 10, clientY: 540 })
    assert.equal(f.pending.size, 1)
    cleanup()
    assert.equal(f.pending.size, 0)
    assert.equal(f.timers.size, 0)

    // A panel change creates a new React closure; keep the same refs across renders.
    f.context.panel = 'credits'
    const moveCredits = compile(handlers.get('onPointerMove').fn, f.context)
    cleanup = compile(timerEffect, f.context)()
    f.pointerMode.current = false
    const pointer = { ...f.pointer.current }, draws = f.draws
    for (const clientX of [10, 960, 1910]) moveCredits({ clientX, clientY: 540 })
    assert.deepEqual(f.pointer.current, pointer, 'Credits motion must not update menu coordinates')
    assert.equal(f.pointerMode.current, false, 'Credits motion must not restore menu pointer mode')
    assert.equal(f.pending.size, 0, 'Credits motion must not request menu drawing')
    assert.equal(f.timers.size, 0, 'Credits must suspend the menu glow even without reduced motion')
    assert.equal(f.draws, draws)
    cleanup()

    f.context.panel = 'main'
    const moveMain = compile(handlers.get('onPointerMove').fn, f.context)
    cleanup = compile(timerEffect, f.context)()
    assert.equal(f.timers.size, reduced ? 0 : 1)
    moveMain({ clientX: 1910, clientY: 540 })
    assert.notDeepEqual(f.pointer.current, pointer)
    assert.equal(f.pointerMode.current, true)
    assert.equal(f.pending.size, 1)
    cleanup()
    assert.equal(f.pending.size, 0)
    assert.equal(f.timers.size, 0)
  }
})

test('the retained menu does not animate behind an open Coming Soon movie', () => {
  const timerEffect = effects.find(node => node.getText(parsed).includes('setTimeout'))
  const f = fixture(1920, 1080)
  f.context.trailerOpen = true
  const cleanup = compile(timerEffect, f.context)()
  assert.equal(f.timers.size, 0)
  cleanup()
  assert.equal(f.pending.size, 0)
})
