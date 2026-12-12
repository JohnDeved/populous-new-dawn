import assert from 'node:assert/strict'
import test from 'node:test'
import { loadSceneFixture } from './support/bloodlust-scene.mjs'

const { createWorld, nativePosition } = await loadSceneFixture()
const { GlobeRenderer } = await import('../app/globe-renderer.ts')

// Real mission follower + real drawMarkers. Isolate that follower and record the
// integer canvas rectangles, not WebGL pixels, native x86 or an entire globe.
function draw(mission, id, expectedKind, width, height, { hidden = false, offscreen = false, spy } = {}) {
  const w = createWorld(mission), unit = w.units.find(u => u.id === id)
  assert.equal(unit?.kind, expectedKind)
  if (spy) {
    unit.kind = 'spy'
    unit.team = spy.team
    unit.native = spy.disguise === null ? null : { ...unit.native, model: 5, disguise: spy.disguise }
    if (spy.entry) {
      unit.entry = { person: unit.native }
      unit.native = null
    }
    w.turn = spy.turn
    w.manaWorld.playerTribe = spy.player
  }
  const pos = nativePosition(w, unit), cx = width >> 1, cy = height - (height >> 1)
  const grid = Array.from({ length: 8 }, () => Array(8).fill('.'))
  const rects = [], arcs = [], paths = [], arcColors = []
  let path, circle
  const ctx = {
    clearRect() {}, closePath() {}, stroke() {},
    beginPath() { path = []; circle = false },
    moveTo(x, y) { path.push(x - cx, y - cy) },
    lineTo(x, y) { path.push(x - cx, y - cy) },
    fill() {
      const col = Number(this.fillStyle.match(/^rgb\((\d+),0,0\)$/)[1])
      if (circle) arcColors.push(col)
      else paths.push([path, col])
    },
    arc(x, y, r) { circle = true; arcs.push([x - cx, y - cy, r]) },
    fillRect(x, y, w, h) {
      const col = Number(this.fillStyle.match(/^rgb\((\d+),0,0\)$/)[1])
      rects.push(col)
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const row = y + j - cy + 4, column = x + i - cx + 4
        assert.ok(row >= 0 && row < 8 && column >= 0 && column < 8)
        grid[row][column] = col === 172 ? '#' : '+'
      }
    },
  }
  const renderer = {
    canvas: { width, height, getContext: () => ctx },
    buildingIcons: new Set(), icons: { complete: false }, effects: { complete: false },
    markers: { material: { map: {} } }, drawEffects: GlobeRenderer.prototype.drawEffects,
  }
  const palette = new Uint8Array(1024)
  for (let i = 0; i < 256; i++) palette[i * 4] = i
  GlobeRenderer.prototype.drawMarkers.call(renderer,
    { x: pos.x + (offscreen ? 32768 : 0), y: pos.y, width, height },
    { ...w, land: { ...w.land, flags: new Uint32Array(16384) },
      trees: [], buildings: [], units: [hidden ? { ...unit, inside: 1 } : unit] },
    { palette })
  return { rows: grid.map(row => row.join('')), rects, arcs, paths, arcColors }
}

const pre = ['..####..','..#++#..','########','#+#++#+#','#+#++#+#','########','..#++#..','..####..']
const fire = ['########', ...Array(6).fill('#++++++#'), '########']
for (const [mission, id, kind, color, shape, fills, outlines] of [
  [5, 56, 'preacher', 244, pre, 2, 8], [10, 9, 'firewarrior', 227, fire, 1, 4],
]) {
  test('globe: authored ' + kind + ' has original two-tone rectangle marker', () => {
    for (const [width, height] of [[640, 480], [321, 241]]) {
      const actual = draw(mission, id, kind, width, height)
      assert.deepEqual(actual.rows, shape)
      assert.deepEqual(actual.rects, [...Array(fills).fill(color), ...Array(outlines).fill(172)])
      assert.deepEqual(actual.arcs, [])
    }
    for (const options of [{ hidden: true }, { offscreen: true }]) {
      const { arcs, rects } = draw(mission, id, kind, 640, 480, options)
      assert.deepEqual([arcs, rects], [[], []])
    }
  })
}
test('globe: ordinary Brave still uses the existing marker', () => {
  const { arcs, rects } = draw(1, 13, 'brave', 640, 480)
  assert.deepEqual(arcs, [[0, 0, 3]])
  assert.deepEqual(rects, [])
})

test('globe: Spy marker separates the player countdown from the opposing Brave disguise', () => {
  for (const [owner, team] of ['blue', 'red', 'yellow', 'green'].entries())
    for (const player of [0, 1, 2, 3])
      for (const left of [0, 1, 63])
        for (const turn of [0, 1, 2, 3]) {
          const owned = owner === player, target = (owner + 1) % 4
          const { paths, arcs, arcColors } = draw(1, 13, 'brave', 321, 241, {
            spy: { team, turn, player, disguise: (target << 6) | left },
          })
          const color = [220, 244, 236, 227][left && (!owned || turn >= 2) ? owner : target]
          assert.deepEqual(paths, owned ? [[[-4, 4, 0, -4, 4, 4], color]] : [])
          assert.deepEqual(arcs, owned ? [] : [[0, 0, 3]])
          assert.deepEqual(arcColors, owned ? [] : [color])
        }
})

test('globe: narrow, hidden, offscreen and missing-person Spy controls', () => {
  const spy = { team: 'blue', turn: 1, player: 0, disguise: 64 }
  for (const options of [{ hidden: true }, { offscreen: true }]) {
    const { arcs, paths } = draw(1, 13, 'brave', 640, 480, { ...options, spy })
    assert.deepEqual([arcs, paths], [[], []])
  }
  assert.deepEqual(draw(1, 13, 'brave', 320, 240, { spy }).arcColors, [220])
  assert.deepEqual(draw(1, 13, 'brave', 640, 480, { spy: { ...spy, team: 'yellow', disguise: null } }).arcColors, [236])
})

test('globe: approaching a Tower keeps the active Spy disguise on the entry person', () => {
  for (const left of [0, 7]) {
    const spy = { team: 'red', turn: 1, player: 0, disguise: (2 << 6) | left, entry: true }
    const opponent = draw(1, 13, 'brave', 640, 480, { spy })
    assert.deepEqual(opponent.arcColors, [left ? 244 : 236])
    const own = draw(1, 13, 'brave', 640, 480, { spy: { ...spy, player: 1 } })
    assert.deepEqual(own.paths, [[[-4, 4, 0, -4, 4, 4], 236]])
  }
})
