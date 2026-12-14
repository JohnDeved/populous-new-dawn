import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { inspectDragSource, dragSourceProfiles } from '../scripts/browser-performance/snapshot-drag-contract.mjs'
import { installSnapshotDragObserver } from '../scripts/browser-performance/snapshot-drag-observer.mjs'
import { RenderView } from '../app/render-view.ts'
const root = resolve(import.meta.dirname, '..')
const looseLogProfileId = 'owned-numeric-terrain-neutral-cursor-pick-paths-epoch-disposed-cpu-render-cpu-leases-loose-log-v1'
// Historical readers use pinned source data, not evolving live owners.
// A separate live-source check below keeps current unreviewed owners fail-closed.
// Literal inverse of PR1026's reviewed owned-Swamp drag latch, only for historical
// readers. Production admission never strips or normalizes candidate source.
const swampDragLatchDeltas = [
  ['app/scene-input-runtime.ts', `    // A camera drag remains a drag even if it returns to its press position.
    scene.pointerGesture.moved ||=
      Math.hypot(event.clientX - scene.down.x, event.clientY - scene.down.y) > 7
`, ``],
  ['app/scene.ts', `  pointerGesture: { pointerId: number; button: number; moved?: boolean } | null = null`,
    `  pointerGesture: { pointerId: number; button: number } | null = null`],
]
const historicalInputPath = 'app/scene-input-runtime.ts'
// Exact source from the accepted M11 base 38ab148fee076d53abea9d78229844cb242374a4.
// Only the historical readers use this fixture. Current-live checks and production
// admission continue to read the actual source and reject unreviewed owner changes.
const historicalInput = readFileSync(resolve(root,
  'tests/fixtures/snapshot-drag-pre-pointer-owner.ts.txt'), 'utf8')
assert.equal(createHash('sha256').update(historicalInput).digest('hex'),
  'a41ebebf99364537fdab6ba73c24f7dcd83e68f4e38b9f1f94d71f681c59b1c5')
// Exact pre-atlas-shape terrain producer from main 01c22b6. Pin it only
// in historical readers so live source admission still hashes the real owner.
const historicalTerrainPath = 'app/scene-terrain-runtime.ts'
const historicalTerrain = readFileSync(resolve(root,
  'tests/fixtures/snapshot-drag-pre-atlas-terrain-runtime.ts.txt'), 'utf8')
assert.equal(createHash('sha256').update(historicalTerrain).digest('hex'),
  '1deea6f19952acbc62e064a4b40c8ba21e85ef677b5e72062b8a3d310fdec012')
// Exact pre-Angel camera producer from 65e36654. Historical profiles keep
// their original source hashes; current-live admission still reads the real file.
const historicalCameraPath = 'app/scene-camera-runtime.ts'
const historicalCamera = readFileSync(resolve(root,
  'tests/fixtures/snapshot-drag-pre-angel-camera-runtime.ts.txt'), 'utf8')
assert.equal(createHash('sha256').update(historicalCamera).digest('hex'),
  '458fa0be8df6e0ab718c1006b0f54f4b703e877850afd2896249544b9dcddad8')
// Invert only HUD dispatch in historical readers. Historical readers still
// require the original tooltip-order digest from f66c00b6. Never adapt live input.
const tooltipPath = 'app/scene-tooltip-runtime.ts'
const shamanDispatch = `  const control = hud?.getAttribute('data-tooltip-hud') ?? null
  // 004a1170 and 0044b130 retain dwell for an empty model 7 slot, but reset
  // it on every visit while the local tribe hides the Shaman.
  const hiddenShaman =
    (control === 'shaman' || control === 'shaman-health') &&
    !!(scene.world.castingTribes[0].flags & 0x80000)
  const text = hiddenShaman ? '' : hudTooltipText(scene, control)
  if (hud && text !== null) {
    sample.route = 'hud'
    sample.hud = {
      owner: hudOwner(scene, hud),
      text,
      repeatable: !hiddenShaman,
      enabled: !hiddenShaman,`
const tabDispatch = `  const text = hud ? hudTooltipText(scene, hud.getAttribute('data-tooltip-hud')) : null
  if (hud && text !== null) {
    sample.route = 'hud'
    sample.hud = {
      owner: hudOwner(scene, hud),
      text,
      repeatable: true,
      enabled: true,`
const blastDispatch = `  if (hud?.getAttribute('data-tooltip-hud') === 'blast') {
    const player = scene.world.manaWorld.playerTribe,
      owner = scene.world.manaTribes[player]?.spellOwner ?? player,
      available =
        !!(scene.world.manaWorld.spells[owner]?.available & (1 << 2)) ||
        !!(scene.world.shots.blast & 15)
    sample.route = 'hud'
    sample.hud = {
      owner: hudOwner(scene, hud),
      text: available ? ((tooltipPalette.strings as Record<number, string>)[814] ?? '') : '',
      repeatable: true,
      enabled: true,`
function preShamanDispatch(source) {
  assert.equal(source.split(shamanDispatch).length, 2, 'exact Shaman dispatch boundary')
  return source.replace(shamanDispatch, tabDispatch)
}
function liveRead(path) {
  let source = path === historicalInputPath ? historicalInput
    : path === historicalTerrainPath ? historicalTerrain
    : path === historicalCameraPath ? historicalCamera : readFileSync(resolve(root, path), 'utf8')
  if (path === tooltipPath) {
    source = preShamanDispatch(source)
    assert.equal(source.split(tabDispatch).length, 2, 'exact HUD tab dispatch boundary')
    source = source.replace(tabDispatch, blastDispatch)
  }
  for (const [owner, current, previous] of swampDragLatchDeltas) if (path === owner) {
    assert.equal(source.split(current).length, 2, 'exact reviewed drag-latch inverse boundary')
    source = source.replace(current, previous)
  }
  return source
}
const preModalFixtures = JSON.parse(readFileSync(resolve(root,
  'tests/fixtures/snapshot-drag-pre-modal-scene.json'), 'utf8'))
function preModalRead(path) {
  const fixture = preModalFixtures[path]
  if (!fixture) return liveRead(path)
  assert.equal(createHash('sha256').update(fixture.source).digest('hex'), fixture.sha256)
  return fixture.source
}
// Exact already-admitted modal owners from public merge 6da6813d. Tests may
// supply these historical sources; the production reader remains unchanged.
const modalFixtures = JSON.parse(readFileSync(resolve(root,
  'tests/fixtures/snapshot-drag-modal-owners.json'), 'utf8'))
function modalRead(path) {
  const fixture = modalFixtures[path]
  if (!fixture) return liveRead(path)
  assert.equal(createHash('sha256').update(fixture.source).digest('hex'), fixture.sha256)
  return fixture.source
}
// Historical modal owners plus exactly the forward PR1026 drag-latch delta.
function swampDragLatchRead(path) {
  if (path === historicalInputPath) return historicalInput
  let source = modalRead(path)
  for (const [owner, current, previous] of swampDragLatchDeltas) if (path === owner) {
    assert.equal(source.split(previous).length, 2, 'exact reviewed drag-latch forward boundary')
    source = source.replace(previous, current)
  }
  return source
}
// Literal inverse of PR831's reviewed resource route, only for historical fixtures.
// Production admission never strips or normalizes candidate source.
const looseLogDeltas = [
  ['app/scene-picking.ts', `    // Only live loose timber uses this sprite route. Other effects/decorations
    // remain non-pickable, and the shared painter stream still owns occlusion.
    if (!s.overviewActive)
      s.decorations.traverseVisible(group => {
        const { point: tree, sprite } = group.userData
        if (
          tree?.model !== 11 ||
          !Number.isInteger(tree.id) ||
          tree.id <= 0 ||
          !(tree.logs > 0) ||
          !s.world.trees.includes(tree) ||
          !(sprite instanceof THREE.Sprite) ||
          sprite.parent !== group ||
          !sprite.visible ||
          !sprite.material.visible
        )
          return
        const source = view.painter.source(sprite)
        if (!source) return
        const anchor = view.screen(sprite.getWorldPosition(new THREE.Vector3()), s.camera),
          scale = sprite.getWorldScale(new THREE.Vector3()),
          width = Math.trunc((scale.x * rect.width) / view.projection.width),
          height = Math.trunc((scale.y * rect.height) / view.projection.height),
          x = Math.trunc(((anchor.x + 1) * rect.width) / 2),
          y = Math.trunc(((1 - anchor.y) * rect.height) / 2)
        // Native type-1 header rectangles include all four edges and transparent
        // corners. Use current displayed size/anchor, not unported native scaling
        // or height offsets; odd widths intentionally use integer half-width.
        const bounds = { x: x - Math.trunc(width / 2), y: y - height, width, height }
        if (width <= 0 || height <= 0 || !inHitBounds(point, bounds)) return
        hits.push({
          kind: 'resource',
          id: tree.id,
          bounds,
          eligible: true,
          source,
          bucket: source.bucket,
          face: source.face,
        })
      })
`, ``],
  ['app/scene-picking.ts', `  lastKind: 'person' | 'model' | 'resource' | null = null`, `  lastKind: 'person' | 'model' | null = null`],
  ['app/world-picking.ts', `  | { kind: 'person' | 'resource'; id: number; bounds: HitBounds; eligible: boolean }`, `  | { kind: 'person'; id: number; bounds: HitBounds; eligible: boolean }`],
  ['app/world-picking.ts', `  let result: { kind: 'person' | 'model' | 'resource'; id: number } | null = null`, `  let result: { kind: 'person' | 'model'; id: number } | null = null`],
  ['app/world-picking.ts', `      case 'person':
      case 'resource':
        if (command.eligible && inHitBounds(point, command.bounds))
          result = { kind: command.kind, id: command.id }`, `      case 'person':
        if (command.eligible && inHitBounds(point, command.bounds))
          result = { kind: 'person', id: command.id }`],
 ]
function preLooseLogRead(path, read = preModalRead) {
  let source = read(path)
  for (const [owner, current, previous] of looseLogDeltas) if (path === owner) {
    assert.equal(source.split(current).length, 2, 'exact reviewed loose-log inverse boundary')
    source = source.replace(current, previous)
  }
  return source
}
const cpuProfileId = 'owned-numeric-terrain-neutral-cursor-pick-paths-epoch-disposed-cpu-v1'
// Exact inverse of the independently reviewed CPU-retirement delta. Never strip
// arbitrary guards or normalize candidate source before the admission hash.
const cpuRetirementDeltas = [
  ['app/scene.ts', `    this.dispatchNearbyFollowers(now)
    // Synchronous UI/audio callbacks may retire this scene before the frame ends.
    if (this.disposed) return`, `    this.dispatchNearbyFollowers(now)`],
  ['app/scene.ts', `    advanceGame(this.world, this.gameClock, dt, simulationMetrics)
    if (this.disposed) return`, `    advanceGame(this.world, this.gameClock, dt, simulationMetrics)`],
  ['app/scene.ts', `    this.playWorldSounds()
    if (this.disposed) return`, `    this.playWorldSounds()`],
  ['app/scene.ts', `    if (!cameraOwnsFrame) {
      const flying = this.updateFlyby(dt)
      if (this.disposed) return
      if (!flying) this.updateView()
    }`, `    if (!cameraOwnsFrame && !this.updateFlyby(dt)) this.updateView()`],
  ['app/scene.ts', `    this.updateHudFrame(now, dt)
    if (this.disposed) return`, `    this.updateHudFrame(now, dt)`],
  ['app/scene-terrain-runtime.ts', `  if (scene.disposed || !scene.terrainTextures) return`, `  if (!scene.terrainTextures) return`],
  ['app/scene-terrain-runtime.ts', `export function updateWater(scene: GameScene, metrics?: WaterUpdateMetrics) {
  if (scene.disposed) return`, `export function updateWater(scene: GameScene, metrics?: WaterUpdateMetrics) {`],
]
function preCpuRead(path, read = preLooseLogRead) {
  let source = read(path)
  for (const [owner, current, previous] of cpuRetirementDeltas) if (path === owner) {
    assert.equal(source.split(current).length, 2, 'exact reviewed inverse boundary')
    source = source.replace(current, previous)
  }
  return source
}

const combinedCpuProfileId = 'owned-numeric-terrain-neutral-cursor-pick-paths-epoch-disposed-cpu-render-cpu-leases-v1'
const renderCpuProfileId = 'owned-numeric-terrain-neutral-cursor-pick-paths-epoch-render-cpu-leases-v1'
// Literal inverse of the reviewed PR #789 RenderView delta. This reconstructs
// historical fixture reads only; production admission never normalizes source.
const renderCpuDeltas = [
  [`  private ordinaryPickScratch: OrdinaryPickScratch | null = null
  private ordinaryPickDepth = 0
  private pickOperationDepth = 0
  private ordinaryPickDisposed = false
  groundPickCache = new WeakMap<
`, `  private ordinaryPickScratch: OrdinaryPickScratch | null = null
  private ordinaryPickDepth = 0
  private ordinaryPickDisposed = false
  groundPickCache = new WeakMap<
`],
  [`  // for equivalent submissions even when an external producer rewrites the index.
  pickSubmissionKey(objects: THREE.Object3D[]) {
    if (this.ordinaryPickDepth === 0 && this.pickOperationDepth === 0)
      this.ordinaryPickDisposed = false
    this.ordinaryPickDepth++
    try {
      return this.collectPickSubmissionKey(objects)
    } finally {
      if (--this.ordinaryPickDepth === 0) this.ordinaryPickScratch?.clearPoints()
    }
  }

  private collectPickSubmissionKey(objects: THREE.Object3D[]) {
    const submissions = this.pickSubmissions,
      keys: string[] = []
    for (const root of objects)
      root.traverseVisible(object => {
`, `  // for equivalent submissions even when an external producer rewrites the index.
  pickSubmissionKey(objects: THREE.Object3D[]) {
    const keys: string[] = []
    for (const root of objects)
      root.traverseVisible(object => {
`],
  [`            object instanceof THREE.InstancedMesh ? object.instanceMatrix.version : -1,
          matrix = object.matrixWorld.elements.join(',')
        const cached = submissions.get(object)
        let same =
          !!cached &&
`, `            object instanceof THREE.InstancedMesh ? object.instanceMatrix.version : -1,
          matrix = object.matrixWorld.elements.join(',')
        const cached = this.pickSubmissions.get(object)
        let same =
          !!cached &&
`],
  [`        }
        const revision = same ? cached!.revision : (cached?.revision ?? 0) + 1
        if (!this.ordinaryPickDisposed)
          submissions.set(object, {
            revision,
            position,
            positionVersion,
            index,
            indexVersion: index?.version ?? -1,
            drawStart,
            drawCount,
            instances,
            instanceVersion,
            matrix,
            cells,
          })
        keys.push(\`\${object.id}:\${revision}\`)
      })
`, `        }
        const revision = same ? cached!.revision : (cached?.revision ?? 0) + 1
        this.pickSubmissions.set(object, {
          revision,
          position,
          positionVersion,
          index,
          indexVersion: index?.version ?? -1,
          drawStart,
          drawCount,
          instances,
          instanceVersion,
          matrix,
          cells,
        })
        keys.push(\`\${object.id}:\${revision}\`)
      })
`],
  [`    ordinaryMetrics?: OrdinaryTerrainMetrics
  ): ViewPickCandidate[] {
    if (this.ordinaryPickDepth === 0 && this.pickOperationDepth === 0)
      this.ordinaryPickDisposed = false
    this.ordinaryPickDepth++
    try {
`, `    ordinaryMetrics?: OrdinaryTerrainMetrics
  ): ViewPickCandidate[] {
    if (this.ordinaryPickDepth === 0) this.ordinaryPickDisposed = false
    this.ordinaryPickDepth++
    try {
`],
  [`    owned = false
  ): ViewPickCandidate[] {
    if (this.ordinaryPickDepth === 0 && this.pickOperationDepth === 0)
      this.ordinaryPickDisposed = false
    this.ordinaryPickDepth++
    try {
`, `    owned = false
  ): ViewPickCandidate[] {
    if (this.ordinaryPickDepth === 0) this.ordinaryPickDisposed = false
    this.ordinaryPickDepth++
    try {
`],
  [`            if (terrainCorners && firstCorner >= 0) terrainCorners[firstCorner] = i + 1
          }
          if (nativeEdges && !reuse && !this.ordinaryPickDisposed) {
            let entries = this.groundPickCache.get(object)
            if (!entries) this.groundPickCache.set(object, (entries = new Map()))
`, `            if (terrainCorners && firstCorner >= 0) terrainCorners[firstCorner] = i + 1
          }
          if (nativeEdges && !reuse) {
            let entries = this.groundPickCache.get(object)
            if (!entries) this.groundPickCache.set(object, (entries = new Map()))
`],
  [`    if (!runtimeTerrainPicking(this, terrain) || this.overview || this.ordinaryPickDepth !== 0)
      return this.pick(mouse, [terrain], camera, false, metrics)
    this.beginPickOperation()
    try {
      return this.pickOwnedTerrainQuery(mouse, terrain, camera, metrics)
    } finally {
      this.endPickOperation()
    }
  }

  private pickOwnedTerrainQuery(
    mouse: THREE.Vector2,
    terrain: THREE.Object3D,
    camera: THREE.Camera,
    metrics?: OrdinaryTerrainMetrics
  ) {
    const candidates = this.pickCandidateQuery(
      mouse,
`, `    if (!runtimeTerrainPicking(this, terrain) || this.overview || this.ordinaryPickDepth !== 0)
      return this.pick(mouse, [terrain], camera, false, metrics)
    const candidates = this.pickCandidateQuery(
      mouse,
`],
  [`  }

  private beginPickOperation() {
    if (this.ordinaryPickDepth === 0 && this.pickOperationDepth === 0)
      this.ordinaryPickDisposed = false
    this.pickOperationDepth++
    this.painter.beginCpuLease()
  }

  private endPickOperation() {
    this.pickOperationDepth--
    this.painter.endCpuLease()
  }

  resolvePickCandidates(candidates: ViewPickCandidate[]) {
    this.beginPickOperation()
    try {
      return this.resolveCandidates(candidates)
    } finally {
      this.endPickOperation()
    }
  }

  private resolveCandidates(candidates: ViewPickCandidate[]) {
    let best: ViewPickCandidate | null = null
    for (const candidate of candidates) {
`, `  }

  resolvePickCandidates(candidates: ViewPickCandidate[]) {
    let best: ViewPickCandidate | null = null
    for (const candidate of candidates) {
`],
  [`    camera: THREE.Camera,
    nativeEdges = false,
    ordinaryMetrics?: OrdinaryTerrainMetrics
  ) {
    this.beginPickOperation()
    try {
      return this.pickQuery(mouse, objects, camera, nativeEdges, ordinaryMetrics)
    } finally {
      this.endPickOperation()
    }
  }

  private pickQuery(
    mouse: THREE.Vector2,
    objects: THREE.Object3D[],
    camera: THREE.Camera,
    nativeEdges: boolean,
    ordinaryMetrics?: OrdinaryTerrainMetrics
  ) {
`, `    camera: THREE.Camera,
    nativeEdges = false,
    ordinaryMetrics?: OrdinaryTerrainMetrics
  ) {
`],
  [`    // Drop ownership without mutating any buffers an active reentrant call holds.
    this.ordinaryPickScratch = null
    this.groundPickCache = new WeakMap()
    this.pickSubmissions = new WeakMap()
    // Remaining instances/roots in this query must not reacquire ownership.
    // A later independent top-level query may initialize fresh storage.
    this.ordinaryPickDisposed = true
    this.boundsTexture.dispose()
    this.painter.dispose()
  }
}
`, `    // Drop ownership without mutating any buffers an active reentrant call holds.
    this.ordinaryPickScratch = null
    // Remaining instances/roots in this query must not reacquire ownership.
    // A later independent top-level query may initialize fresh storage.
    this.ordinaryPickDisposed = true
    this.boundsTexture.dispose()
    this.painter.texture.dispose()
  }
}
`],
]
function preRenderCpuRead(path, read = preLooseLogRead) {
  let source = read(path)
  if (path === 'app/render-view.ts') for (const [current, previous] of renderCpuDeltas) {
    assert.equal(source.split(current).length, 2, 'exact reviewed RenderView inverse boundary')
    source = source.replace(current, previous)
  }
  return source
}

const preBothCpuRead = path => preCpuRead(path, preRenderCpuRead)

test('Shaman and tab dispatch cannot inherit the historical tooltip-order admission', () => {
  const live = readFileSync(resolve(root, tooltipPath), 'utf8')
  for (const source of [live, preShamanDispatch(live)]) {
    const result = inspectDragSource(root, path => path === tooltipPath ? source : modalRead(path))
    assert.equal(result.status, 'unsupported-source-contract')
    assert.equal(result.profile, null)
    for (const profile of result.profiles) {
      const tooltip = profile.slices.find(slice => slice.id === 'tooltip-order')
      assert.equal(tooltip.reason, 'source-changed', profile.id)
      assert.ok(tooltip.actualSha256)
    }
  }
})

test('unreviewed live modal owners remain outside the historical source profile', () => {
  assert.deepEqual(Object.keys(modalFixtures).sort(),
    ['app/fps-graph.ts', 'app/scene-assets.ts', 'app/scene.ts'])
  const result = inspectDragSource(root)
  const profile = dragSourceProfiles.at(-1)
  const current = result.profiles.find(candidate => candidate.id === profile.id)
  const changed = Object.keys(modalFixtures).filter(path =>
    createHash('sha256').update(readFileSync(resolve(root, path), 'utf8')).digest('hex')
      !== modalFixtures[path].sha256)
  assert.ok(changed.length > 0, 'live owners are distinct from the reviewed historical fixture')
  assert.equal(current.status, 'unsupported-source-contract')
  assert.equal(result.status, 'unsupported-source-contract')
  assert.equal(result.profile, null)
  for (const path of changed) {
    const owner = profile.slices.find(slice => slice.path === path && slice.start === null)
    assert.ok(owner, path)
    const actual = current.slices.find(slice => slice.id === owner.id)
    assert.equal(actual.reason, 'source-changed', owner.id)
    assert.equal(actual.actualSha256,
      createHash('sha256').update(readFileSync(resolve(root, path), 'utf8')).digest('hex'), owner.id)
  }
})

test('source-owner admission selects one exact bounded route; projection kernel remains changeable', () => {
  const read = modalRead
  const admitted = inspectDragSource(root, read)
  assert.equal(admitted.status, 'admitted'); assert.equal(admitted.version, 2)
  assert.equal(admitted.profiles.filter(profile => profile.status === 'admitted').length, 1)
  const profile = dragSourceProfiles.find(profile => profile.id === admitted.profile)
  assert.ok(profile); assert.equal(profile.slices.length, ["owned-numeric-terrain-neutral-cursor-pick-paths-epoch-disposed-cpu-render-cpu-leases-loose-log-modal-render-demand-v1", "owned-numeric-terrain-neutral-cursor-pick-paths-epoch-disposed-cpu-render-cpu-leases-loose-log-modal-render-demand-swamp-drag-latch-v1"].includes(profile.id) ? 22 : profile.id === "owned-numeric-terrain-chronological-camera-disposed-cpu-render-cpu-leases-loose-log-post-drain-retirement-tooltip-retirement-bookmark-retirement-hud-focus-boundary-modal-input-freeze-modal-sprite-sync-overview-gate-publication-v1" ? 23 : profile.id === looseLogProfileId ? 19 : [renderCpuProfileId, combinedCpuProfileId].includes(profile.id) ? 18 : ['owned-numeric-terrain-neutral-cursor-v1', 'owned-numeric-terrain-neutral-cursor-pick-paths-v1', 'owned-numeric-terrain-neutral-cursor-pick-paths-epoch-v1', cpuProfileId].includes(profile.id) ? 17 : 16)
  for (const slice of profile.slices) {
    const changed = inspectDragSource(root, path => {
      if (path !== slice.path) return read(path)
      if (slice.absentFile) return ''
      if (slice.absentMarker) return `${read(path)}\n${slice.absentMarker}`
      return slice.start === null ? `${read(path)}\n`
        : read(path).replace(slice.start, `${slice.start}\n/* changed admission */`)
    })
    assert.equal(changed.status, 'unsupported-source-contract', slice.id)
    assert.equal(changed.profile, null)
    assert.ok(changed.profiles.find(p => p.id === profile.id).slices.find(s => s.id === slice.id).reason)
  }
  const boundary = profile.slices.find(s => s.id === 'query-inputs')
  for (const replacement of ['', `${boundary.start}\n${boundary.start}`, ' '.repeat(1024 * 1024 + 1),
    `${read(boundary.path)}\n${boundary.end}`]) {
    assert.equal(inspectDragSource(root, path => path === boundary.path ? replacement : read(path)).status, 'unsupported-source-contract')
  }
  assert.equal(inspectDragSource(root, path => path !== boundary.path ? read(path)
    : read(path).replace(boundary.end, `${boundary.end}\n          // reviewable projection kernel change`)).status, 'admitted')
})

test('atomic route profiles cache both source reads and failures; only ENOENT establishes helper absence', () => {
  const calls = new Map(), helper = 'app/runtime-terrain-picking.ts'
  const read = modalRead
  const result = inspectDragSource(root, path => { calls.set(path, (calls.get(path) ?? 0) + 1); return read(path) })
  assert.equal(result.status, 'admitted'); assert.ok([...calls.values()].every(count => count === 1))
  assert.equal(calls.size, new Set(dragSourceProfiles.flatMap(p => p.slices.map(s => s.path))).size)
  for (const replacement of [() => '', () => undefined, () => ' '.repeat(1024 * 1024 + 1),
    () => { throw Object.assign(new Error('unreadable'), { code: 'EACCES' }) }, () => { throw new Error('unknown failure') }]) {
    let failures = 0
    const changed = inspectDragSource(root, path => {
      if (path !== helper) return read(path)
      failures++; return replacement()
    })
    assert.equal(changed.status, 'unsupported-source-contract'); assert.equal(failures, 1)
  }
  // A failed RenderView read cannot establish the absence of an owned method.
  assert.equal(inspectDragSource(root, path => {
    if (path === 'app/render-view.ts') throw Object.assign(new Error('missing'), { code: 'ENOENT' })
    return read(path)
  }).status, 'unsupported-source-contract')
})

test('route admission binds numeric lease gates, actual constructor order and helper lifecycle, not just query signatures', () => {
  const read = modalRead
  assert.equal(inspectDragSource(root, read).status, 'admitted')
  const checks = [
    ['app/render-view.ts', '          const scratch =\n            !nativeEdges &&', '          const scratch =\n            nativeEdges &&'],
    ['app/scene.ts', '    this.cursor.visible = false\n    this.range.visible = false', '    this.range.visible = false\n    this.cursor.visible = false'],
    ['app/scene-input-runtime.ts', 'export function pick(', 'export function pick(\n/* altered public dispatch */'],
    ['app/neutral-cursor.ts', '!scene.pointerButtons &&', 'true &&'],
    ['app/scene.ts', '    this.updatePointerFrame(now, pointerMetrics)\n    this.neutralCursor?.update()', '    this.neutralCursor?.update()\n    this.updatePointerFrame(now, pointerMetrics)'],
  ]
  if (['owned-numeric-terrain-v1', 'owned-numeric-terrain-neutral-cursor-v1', 'owned-numeric-terrain-neutral-cursor-pick-paths-v1', 'owned-numeric-terrain-neutral-cursor-pick-paths-epoch-v1', cpuProfileId, renderCpuProfileId, combinedCpuProfileId].includes(inspectDragSource(root, read).profile)) checks.push(
    ['app/render-view.ts', 'owned && scratch && runtimeTerrainPicking(this, object)', 'owned && scratch'],
    ['app/runtime-terrain-picking.ts', 'if (released.has(scene.view)) return', 'if (false) return'],
    ['app/scene-terrain-runtime.ts', '    rebindRuntimeTerrainPicking(scene)', '    /* omitted rebind */'])
  for (const [path, before, after] of checks) {
    assert.equal(read(path).split(before).length, 2)
    assert.equal(inspectDragSource(root, name => name === path ? read(name).replace(before, after) : read(name)).status,
      'unsupported-source-contract', path)
  }
})


test('pick-path and recording-epoch admission preserve exact historical source contracts', () => {
  const read = preBothCpuRead
  const oldId = 'owned-numeric-terrain-neutral-cursor-v1'
  const newId = 'owned-numeric-terrain-neutral-cursor-pick-paths-v1'
  const epochId = 'owned-numeric-terrain-neutral-cursor-pick-paths-epoch-v1'
  const historical = dragSourceProfiles.find(profile => profile.id === oldId)
  const candidate = dragSourceProfiles.find(profile => profile.id === newId)
  const epoch = dragSourceProfiles.find(profile => profile.id === epochId)
  assert.deepEqual(dragSourceProfiles.map(profile => profile.id), [
    'generic-terrain-v1', 'owned-numeric-terrain-v1', oldId, newId, epochId, cpuProfileId, renderCpuProfileId, combinedCpuProfileId, looseLogProfileId,
    "owned-numeric-terrain-chronological-camera-disposed-cpu-render-cpu-leases-loose-log-post-drain-retirement-tooltip-retirement-bookmark-retirement-hud-focus-boundary-modal-input-freeze-modal-sprite-sync-overview-gate-publication-v1",
    "owned-numeric-terrain-neutral-cursor-pick-paths-epoch-disposed-cpu-render-cpu-leases-loose-log-modal-render-demand-v1",
    "owned-numeric-terrain-neutral-cursor-pick-paths-epoch-disposed-cpu-render-cpu-leases-loose-log-modal-render-demand-swamp-drag-latch-v1",
  ])
  assert.equal(historical.slices.length, 17)
  assert.equal(candidate.slices.length, 17)
  assert.equal(epoch.slices.length, 17)
  for (let i = 0; i < historical.slices.length; i++) {
    const previous = historical.slices[i], next = candidate.slices[i]
    if (previous.id !== 'query-inputs') assert.deepEqual(next, previous)
    else {
      assert.equal(previous.sha256, '766eeb9c4c381ce38f1e718e13f8ba9cf79ae912bd1b0031fae36dbcb10c2a0e')
      assert.equal(next.sha256, 'c3b43f1239d7f441378bca9466f092fa70425e3b2e85e4805d097b31b9f0485c')
      assert.deepEqual({ ...next, sha256: previous.sha256 }, previous, 'all boundaries remain exact')
    }
  }
  for (let i = 0; i < candidate.slices.length; i++) {
    const previous = candidate.slices[i], next = epoch.slices[i]
    if (previous.id !== 'pointer-callback') assert.deepEqual(next, previous)
    else {
      assert.equal(previous.sha256, '8f0549696e9474b1573436a41a7040e553e44c79c7b3bb8e4c2a18a060518c0c')
      assert.equal(next.sha256, '741e838886ad865d30e675158c627bb1056b0d4b0c04ee32f0b15296bd2b1895')
      assert.deepEqual({ ...next, sha256: previous.sha256 }, previous, 'all epoch boundaries remain exact')
    }
  }
  const current = inspectDragSource(root, read)
  assert.equal(current.profile, epochId)
  assert.equal(current.profiles.filter(profile => profile.status === 'admitted').length, 1)
  // Undo exactly the reviewed recording argument to recover PR640's full route.
  const inputPath = 'app/scene-input-runtime.ts'
  const epochArgument = '      scene.fpsGraph?.interactionRecording,\n'
  assert.equal(read(inputPath).split(epochArgument).length, 2)
  const preEpochInput = read(inputPath).replace(epochArgument, '      scene.fpsGraph,\n')
  const preEpochRead = path => path === inputPath ? preEpochInput : read(path)
  const preEpoch = inspectDragSource(root, preEpochRead)
  assert.equal(preEpoch.profile, newId)
  assert.equal(preEpoch.profiles.filter(profile => profile.status === 'admitted').length, 1)
  // Reconstruct only the independently reviewed inverse delta. Admission still
  // hashes the complete resulting prefix, not a normalized instrumentation shape.
  let oldSource = read('app/render-view.ts')
  const inverse = [
    [`            else if (nativeMetrics.cacheRepresentationChanged !== undefined)
              nativeMetrics.cacheRepresentationChanged++`,
     `            // Version 1 has no representation-only reason; do not report a
            // changed key when only packed/sparse storage eligibility changed.`],
    [`          // Observe the selected representation once per admitted instance, never
          // re-read eligibility inputs or add work inside vertex/triangle loops.
          const paths = ordinary?.paths
          if (paths) paths[numeric ? 'numeric' : packedTerrain ? 'packedVector' : 'sparseVector']++
`, ''],
  ]
  for (const [before, after] of inverse) {
    assert.equal(oldSource.split(before).length, 2)
    oldSource = oldSource.replace(before, after)
  }
  const old = inspectDragSource(root, path => path === 'app/render-view.ts' ? oldSource : preEpochRead(path))
  assert.equal(old.profile, oldId)
  assert.equal(old.profiles.filter(profile => profile.status === 'admitted').length, 1)
  // New epoch input plus pre-counter query inputs is not a reviewed whole route.
  const mixed = inspectDragSource(root, path => path === 'app/render-view.ts' ? oldSource : read(path))
  assert.equal(mixed.status, 'unsupported-source-contract')
  assert.equal(mixed.profile, null)
  // Neither an unknown observer variant nor modified eligibility/lifecycle is admitted.
  for (const [path, before, after] of [
    [inputPath, epochArgument, '      scene.fpsGraph?.samples,\n'],
    ['app/render-view.ts', "const paths = ordinary?.paths", "const paths = undefined"],
    ['app/render-view.ts', 'owned && scratch && runtimeTerrainPicking(this, object)', 'owned && scratch'],
    ['app/runtime-terrain-picking.ts', 'if (released.has(scene.view)) return', 'if (false) return'],
  ]) {
    assert.equal(read(path).split(before).length, 2)
    const rejected = inspectDragSource(root, name => name === path ? read(name).replace(before, after) : read(name))
    assert.equal(rejected.status, 'unsupported-source-contract')
    assert.equal(rejected.profile, null)
  }
})


test('RenderView CPU lease admission is additive, atomic and binds the new helper', () => {
  const read = preCpuRead
  const current = inspectDragSource(root, read), previous = inspectDragSource(root, preBothCpuRead)
  assert.equal(current.profile, renderCpuProfileId)
  assert.equal(previous.profile, 'owned-numeric-terrain-neutral-cursor-pick-paths-epoch-v1')
  for (const result of [current, previous]) {
    assert.equal(result.status, 'admitted')
    assert.equal(result.profiles.filter(profile => profile.status === 'admitted').length, 1)
  }
  const oldProfile = dragSourceProfiles.find(profile => profile.id === previous.profile)
  const next = dragSourceProfiles.find(profile => profile.id === current.profile)
  const changed = ['submission-key', 'query-entry', 'owned-terrain-entry']
  assert.equal(oldProfile.slices.length, 17)
  assert.equal(next.slices.length, 18)
  for (const [i, oldSlice] of oldProfile.slices.entries()) {
    assert.deepEqual({ ...next.slices[i], sha256: oldSlice.sha256 }, oldSlice)
    assert.equal(next.slices[i].sha256 !== oldSlice.sha256, changed.includes(oldSlice.id), oldSlice.id)
  }
  const historicalHashes = {
    'submission-key': '5e18c8d895f34b4b0f161c08993932ab41be6a4f53fe585d77641921e5c9c67a',
    'query-entry': '5344885e512cc204ccbd721fb5210977eb9b16efa7dc55de39ee72b235cb1bb8',
    'owned-terrain-entry': 'c69ef62767a9417c736a1cc6636fdfba48ee81e305a995d0001d06d760741e86',
  }
  for (const [id, hash] of Object.entries(historicalHashes))
    assert.equal(oldProfile.slices.find(slice => slice.id === id).sha256, hash)
  const helper = next.slices.at(-1)
  assert.equal(helper.id, 'pick-operation-leases')
  const sliceText = (source, spec) => source.slice(source.indexOf(spec.start), source.indexOf(spec.end))
  const path = 'app/render-view.ts', source = read(path), historical = preBothCpuRead(path)
  // Every nonempty proper mixture of the three old/new call sites is unreviewed.
  for (let mask = 1; mask < 7; mask++) {
    let mixed = source
    for (let i = 0; i < changed.length; i++) if (mask & (1 << i)) {
      const spec = next.slices.find(slice => slice.id === changed[i])
      mixed = mixed.replace(sliceText(source, spec), sliceText(historical, spec))
    }
    const result = inspectDragSource(root, name => name === path ? mixed : read(name))
    assert.equal(result.status, 'unsupported-source-contract')
    assert.equal(result.profile, null)
  }
  for (const [before, after] of [
    ['    this.pickOperationDepth++', '    this.pickOperationDepth += 2'],
    ['    this.painter.beginCpuLease()', '    /* missing painter lease */'],
    ['    this.painter.endCpuLease()', '    /* missing painter release */'],
    ['      return this.resolveCandidates(candidates)', '      return null'],
  ]) {
    assert.equal(source.split(before).length, 2)
    const result = inspectDragSource(root, name => name === path ? source.replace(before, after) : read(name))
    assert.equal(result.status, 'unsupported-source-contract')
    assert.ok(result.profiles.find(profile => profile.id === renderCpuProfileId).slices.find(slice => slice.id === helper.id).reason)
  }
})

test('disposed CPU source admission is a new atomic route, not a historical hash replacement', () => {
  const read = preRenderCpuRead
  const current = inspectDragSource(root, read), previous = inspectDragSource(root, preBothCpuRead)
  assert.equal(current.profile, cpuProfileId)
  assert.equal(previous.profile, 'owned-numeric-terrain-neutral-cursor-pick-paths-epoch-v1')
  for (const result of [current, previous]) {
    assert.equal(result.status, 'admitted')
    assert.equal(result.profiles.filter(profile => profile.status === 'admitted').length, 1)
  }
  const oldProfile = dragSourceProfiles.find(profile => profile.id === previous.profile)
  const newProfile = dragSourceProfiles.find(profile => profile.id === current.profile)
  assert.equal(newProfile.slices.length, 17)
  const changed = ['frame-order', 'terrain-producers']
  for (const [i, oldSlice] of oldProfile.slices.entries()) {
    const next = newProfile.slices[i]
    assert.deepEqual({ ...next, sha256: oldSlice.sha256 }, oldSlice, 'same exact slice boundaries')
    assert.equal(next.sha256 !== oldSlice.sha256, changed.includes(oldSlice.id), oldSlice.id)
  }
  assert.equal(oldProfile.slices.find(slice => slice.id === 'frame-order').sha256,
    '27ed72fea09df7d40a3e632ca56da9aa487a2df73dc950655f74bf1bb7b93adf')
  assert.equal(oldProfile.slices.find(slice => slice.id === 'terrain-producers').sha256,
    'dc14566b740986371148d787257891351a3ca0f7ea236cda730cba542f50a3ad')
  // Neither partial route is reviewed, even though each owner was seen before.
  for (const owner of ['app/scene.ts', 'app/scene-terrain-runtime.ts']) {
    const mixed = inspectDragSource(root, path => path === owner ? preBothCpuRead(path) : read(path))
    assert.equal(mixed.status, 'unsupported-source-contract'); assert.equal(mixed.profile, null)
  }
  // Omitting any single new boundary does not accidentally admit a historical route.
  for (const [owner, currentText, previousText] of cpuRetirementDeltas) {
    assert.equal(read(owner).split(currentText).length, 2)
    const missing = inspectDragSource(root, path => path === owner ? read(path).replace(currentText, previousText) : read(path))
    assert.equal(missing.status, 'unsupported-source-contract'); assert.equal(missing.profile, null)
  }
})

test('combined CPU admission preserves both siblings and composes exact historical readers', () => {
  const read = preLooseLogRead
  const epochId = 'owned-numeric-terrain-neutral-cursor-pick-paths-epoch-v1'
  for (const [reader, id] of [[read, combinedCpuProfileId], [preCpuRead, renderCpuProfileId],
    [preRenderCpuRead, cpuProfileId], [preBothCpuRead, epochId],
    [path => preRenderCpuRead(path, preCpuRead), epochId]]) {
    const result = inspectDragSource(root, reader)
    assert.equal(result.status, 'admitted'); assert.equal(result.profile, id)
    assert.equal(result.profiles.filter(profile => profile.status === 'admitted').length, 1)
  }
  const combined = dragSourceProfiles.find(profile => profile.id === combinedCpuProfileId)
  const render = dragSourceProfiles.find(profile => profile.id === renderCpuProfileId)
  const cpu = dragSourceProfiles.find(profile => profile.id === cpuProfileId)
  assert.equal(combined.slices.length, 18)
  for (const [i, slice] of combined.slices.entries()) {
    const sibling = ['frame-order', 'terrain-producers'].includes(slice.id) ? cpu : render
    assert.deepEqual(slice, sibling.slices[i], 'reuse the exact reviewed sibling boundary')
  }
  const changed = ['frame-order', 'terrain-producers', 'submission-key', 'query-entry', 'owned-terrain-entry']
  const part = (source, spec) => spec.start === null ? source
    : source.slice(source.indexOf(spec.start), source.indexOf(spec.end))
  // Test every five-slice old/new combination. Whole sibling groups stay valid;
  // partial groups do not. Old call sites with an unused new helper retain their
  // existing historical admission. This does not tighten that known boundary.
  for (let mask = 0; mask < 32; mask++) {
    const replacements = new Map()
    for (const [i, id] of changed.entries()) if (mask & (1 << i)) {
      const spec = combined.slices.find(slice => slice.id === id)
      const source = replacements.get(spec.path) ?? read(spec.path)
      replacements.set(spec.path, source.replace(part(read(spec.path), spec), part(preBothCpuRead(spec.path), spec)))
    }
    const result = inspectDragSource(root, path => replacements.get(path) ?? read(path))
    const expected = { 0: combinedCpuProfileId, 3: renderCpuProfileId, 28: cpuProfileId, 31: epochId }[mask]
    assert.equal(result.profile, expected ?? null, `mixed-route mask ${mask}`)
    assert.equal(result.status, expected ? 'admitted' : 'unsupported-source-contract', `mixed-route mask ${mask}`)
    if (expected) assert.equal(result.profiles.filter(profile => profile.status === 'admitted').length, 1)
    if (mask === 28 || mask === 31)
      assert.ok(replacements.get('app/render-view.ts').includes('  private beginPickOperation()'))
  }
})

function observer() {
  const callbacks = new Map(), events = new Map(); let id = 0
  const recorder = { recentCount: 1, timestamp: 20 }, view = new RenderView()
  view.update(1240, 1000, { x: -107, z: -101 }, 0, 0, false, 1440)
  const scene = { fpsGraph: { samples: recorder }, view, cameraPosition: { x: 40192, y: 23808, angle: 0 },
    viewPoint: { x: -107, z: -101 }, cameraBearing: 0, viewZoom: 0, viewPreset: 0,
    pointerScreen: { clientX: 820, clientY: 380 }, pointerButtons: 2,
    world: { paused: true, turn: 70, inputMask: 0, flyby: { flags: 0 } }, modalSuspended: false, viewTransition: null,
    overviewActive: false, overviewStage: null, globeMorph: { active: false }, keys: new Set(), cameraMotion: { active: 0 }, resultCamera: { active: 0 },
    cameraVelocity: { turn: 0, forward: 0, side: 0 }, navigationButtons: () => 0, pointerGesture: { pointerId: 1, button: 2 },
    hoveredObject: null, tooltipInput: { picked: 54 } }
  const witness = Array(113).fill(0); witness[10] = 1; witness[19] = 22032
  const window = { __pndSnapshotGeometry: { witnessWidth: 113, writeWitness(buffer, offset) { for (let i = 0; i < 113; i++) buffer[offset + i] = witness[i] } }, testSceneRef: { current: scene },
    addEventListener: (name, fn, options) => { assert.equal(options.capture, true); events.set(name, fn) }, removeEventListener: name => events.delete(name) }
  const context = vm.createContext({ window, performance: { now: () => 45 }, Float64Array,
    requestAnimationFrame: fn => { callbacks.set(++id, fn); return id }, cancelAnimationFrame: i => callbacks.delete(i) })
  vm.runInContext(`(${installSnapshotDragObserver.toString()})()`, context)
  const api = window.__pndSnapshotObserver
  const input = (event = {}) => events.get('pointermove')({ type: 'pointermove', clientX: 821, clientY: 380, buttons: 2, isTrusted: true, ...event })
  const tick = (serial, now = serial * 20) => { recorder.recentCount = serial; recorder.timestamp = now
    const list = [...callbacks.values()]; callbacks.clear(); list.forEach(fn => fn(now)) }
  const move = () => { scene.cameraPosition.angle = 1; scene.cameraBearing = Math.PI / 1024; scene.pointerScreen.clientX = 821
    view.update(1240, 1000, scene.viewPoint, scene.cameraBearing, 0, false, 1440); witness[10] = 2; witness[19] = 21636 }
  return { context, window, api, witness, scene, recorder, input, tick, move, callbacks, events, arm: () => api.arm({ geometryWitness: [...witness], type: 'pointermove', x: 821, y: 380, buttons: 2 }) }
}

test('separate held-drag observer binds synchronous old input, exact next sample and all effective projection values', () => {
  const o = observer(); o.arm(); o.input(); o.move()
  for (let i = 2; i <= 5; i++) o.tick(i)
  const block = o.api.finish(4)
  assert.equal(block.event.timestampMs, 45); assert.equal(block.frames[0].timestampMs, 40)
  assert.equal(block.event.beforePose[2], 0); assert.equal(block.event.geometryWitness[19], 22032)
  for (const frame of block.frames) { assert.equal(frame.pose.length, 72); assert.equal(frame.pose[2], 1); assert.equal(frame.pose[27], 54); assert.equal(frame.geometryWitness[19], 21636) }
  assert.notDeepEqual(block.event.beforePose.slice(55, 64), block.frames[0].pose.slice(55, 64))
  assert.equal(o.api.stop().error, null); assert.equal(o.events.size, 0); assert.equal(o.callbacks.size, 0)
})

test('held-drag observer never accepts stale pre-input geometry, duplicate input, missing first sample or changed later prefix', () => {
  for (const change of [o => { o.witness[10]++; o.input() }, o => { o.input({ buttons: 0 }) },
    o => { o.input(); o.input() }, o => { o.input(); o.tick(3) },
    o => { o.input(); o.move(); o.tick(2); o.witness[10]++; o.tick(3) },
    o => { o.input(); o.scene.fpsGraph.samples = { ...o.recorder }; o.tick(2) }, o => { o.input(); o.tick(1200) }]) {
    const o = observer(); o.arm(); change(o); assert.throws(() => o.api.ready(4)); assert.ok(o.api.stop().error)
  }
})

test('projection shape changes fail admission without traversing extra fields on every RAF', () => {
  const o = observer(); o.scene.view.projection.extra = 1; assert.throws(() => o.arm(), /projection input shape/); o.api.stop()
})

test('a last-move projection expansion is rejected outside selected callbacks, not silently truncated', () => {
  for (const mutate of [p => { p.extra = 1 }, p => p.matrix.push(1), p => p.bounds.push(1)]) {
    const o = observer(); o.arm(); o.input(); o.move(); mutate(o.scene.view.projection)
    for (let serial = 2; serial <= 5; serial++) o.tick(serial)
    assert.throws(() => o.api.finish(4), /projection input shape/); o.api.stop()
  }
})

test('production held-right pointer callback calls native object query before ordinary terrain and leaves settled callbacks idle', async t => {
  const { tooltipCallerFixture } = await import('./support/tooltip-scene.mjs')
  const { scene, point } = await tooltipCallerFixture(t)
  const { updatePointerFrame, pointerMove } = await import('../app/scene-input-runtime.ts')
  const { createPointerFrameMetrics } = await import('../app/pointer-frame-metrics.ts')
  const unit = scene.world.units.find(person => person.hp > 0)
  assert.ok(unit)
  const calls = []; let prefix = 'old'
  // Supplied leaf queries expose caller order, not browser or geometry parity.
  scene.picking.pick = () => { calls.push(['native', prefix]); return unit.id }
  scene.pick = () => { calls.push(['ordinary', prefix]); prefix = 'new'; return null }
  scene.pointerScreen = { ...point }; scene.pointerButtons = 2; scene.pointerState = ''
  scene.cameraPosition = { x: 40192, y: 23808, angle: 0 }; scene.cameraVelocity = { turn: 0, forward: 0, side: 0 }
  // GameScene always owns the press origin that pointerDown records; the drag latch reads it.
  scene.down = { x: point.clientX, y: point.clientY, button: 2, unit: undefined, extend: false }
  scene.pointerGesture = { pointerId: 1, button: 2, moved: false }; scene.dragLast = { x: point.clientX, y: point.clientY }
  scene.cameraMotion = { active: 0 }; scene.captureCamera = () => {}; scene.updateView = () => {}
  pointerMove(scene, { pointerId: 1, buttons: 2, clientX: point.clientX + 1, clientY: point.clientY })
  assert.equal(scene.cameraPosition.angle, 1); assert.deepEqual(scene.cameraVelocity, { turn: 0, forward: 0, side: 0 })
  const first = createPointerFrameMetrics(true); updatePointerFrame(scene, 100, first)
  assert.deepEqual(calls, [['native', 'old'], ['ordinary', 'old']]); assert.equal(prefix, 'new')
  assert.equal(scene.hoveredObject, null); assert.equal(scene.tooltipInput.picked, unit.id)
  assert.equal(first.objectPickCalls, 1); assert.equal(first.terrainPickCalls, 1)
  const settled = createPointerFrameMetrics(true); updatePointerFrame(scene, 120, settled)
  assert.equal(calls.length, 2); assert.equal(settled.objectPickCalls, 0); assert.equal(settled.terrainPickCalls, 0)
})

test('only comparative runner opt-in retains completed stable phases after the final added capture fails', async () => {
  const { retainStablePhasesAfterDragFailure } = await import('../scripts/browser-performance/snapshot-capture.mjs')
  const make = () => ({ shard: 'world', status: 'incomplete', phases: [
    { name: 'native-hover', status: 'passed', summaryFile: 'native.json' },
    { name: 'ordinary-hover', status: 'passed', summaryFile: 'ordinary.json' },
    { name: 'native-view-drag-warm', status: 'incomplete', rawFile: 'failed-raw.json', failure: 'first callback missing' },
  ] })
  const report = make(), prior = structuredClone(report.phases)
  assert.equal(retainStablePhasesAfterDragFailure(report, true), true)
  assert.equal(report.status, 'passed-with-incomplete-drag'); assert.deepEqual(report.phases, prior)
  for (const modify of [r => { r.phases[0].status = 'incomplete' }, r => { r.phases.pop() },
    r => { r.shard = 'recovery' }, r => { r.phases[2].name = 'ordinary-hover' }]) {
    const value = make(); modify(value); const before = JSON.stringify(value)
    assert.equal(retainStablePhasesAfterDragFailure(value, true), false); assert.equal(JSON.stringify(value), before)
  }
  const smoke = make(); assert.equal(retainStablePhasesAfterDragFailure(smoke, false), false)
  assert.equal(smoke.status, 'incomplete')
})

test('observer stop records absolute epoch and rejects replacement or reset even before a subsequent RAF', () => {
  const valid = observer(); valid.arm(); valid.input(); valid.move()
  for (let serial = 2; serial <= 5; serial++) valid.tick(serial)
  const result = valid.api.stop()
  assert.deepEqual(JSON.parse(JSON.stringify(result.recorder)), { startSerial: 1, startTimestampMs: 20, endSerial: 5, endTimestampMs: 100 })
  for (const change of [o => { o.scene.fpsGraph.samples = { ...o.recorder } }, o => { o.recorder.recentCount = 0 }]) {
    const value = observer(); change(value); assert.equal(value.api.stop().error, 'Recorder epoch changed')
  }
})

test('two fixed six-input observers retain one absolute recorder epoch and never select a later first callback', () => {
  const o = observer(), sequences = []
  let serial = 1
  for (let sequence = 0; sequence < 2; sequence++) {
    const api = o.window.__pndSnapshotObserver
    for (let step = 0; step < 6; step++) {
      const angle = (step + 1) % 2, x = 820 + angle
      api.arm({ geometryWitness: [...o.witness], type: 'pointermove', x, y: 380, buttons: 2 })
      o.input({ clientX: x }); o.scene.cameraPosition.angle = angle; o.scene.cameraBearing = angle * Math.PI / 1024
      o.scene.pointerScreen.clientX = x
      o.scene.view.update(1240, 1000, o.scene.viewPoint, o.scene.cameraBearing, 0, false, 1440)
      o.witness[10]++; o.witness[19] = angle ? 21636 : 22032
      for (let i = 0; i < 4; i++) o.tick(++serial)
      const block = api.finish(4)
      assert.equal(block.event.sequence, step + 1)
      assert.equal(block.frames[0].serial, sequence * 24 + step * 4 + 2)
      assert.equal(block.frames[0].serial, block.event.anchorSerial + 1)
    }
    sequences.push(api.stop())
    if (sequence === 0) vm.runInContext(`(${installSnapshotDragObserver.toString()})()`, o.context)
  }
  assert.equal(sequences[0].recorder.endSerial, 25); assert.equal(sequences[1].recorder.startSerial, 25)
  assert.equal(sequences[0].recorder.endTimestampMs, sequences[1].recorder.startTimestampMs)
  assert.equal(o.recorder.recentCount, 49); assert.equal(o.scene.cameraPosition.angle, 0)
  for (const result of sequences) { assert.equal(result.error, null); assert.equal(result.events.length, 6); assert.equal(result.frames.length, 24) }
})


test('loose-log source admission is additive and binds the exact shared queue owner', () => {
  const read = preModalRead
  const current = inspectDragSource(root, read), previous = inspectDragSource(root, preLooseLogRead)
  assert.equal(current.profile, looseLogProfileId)
  assert.equal(previous.profile, combinedCpuProfileId)
  for (const result of [current, previous]) {
    assert.equal(result.status, 'admitted')
    assert.equal(result.profiles.filter(profile => profile.status === 'admitted').length, 1)
  }
  const oldProfile = dragSourceProfiles.find(profile => profile.id === combinedCpuProfileId)
  const profile = dragSourceProfiles.find(profile => profile.id === looseLogProfileId)
  assert.equal(oldProfile.slices.length, 18)
  assert.equal(profile.slices.length, 19)
  for (const [i, oldSlice] of oldProfile.slices.entries()) {
    assert.deepEqual({ ...profile.slices[i], sha256: oldSlice.sha256 }, oldSlice)
    assert.equal(profile.slices[i].sha256 !== oldSlice.sha256, oldSlice.id === 'native-route')
  }
  assert.equal(oldProfile.slices.find(slice => slice.id === 'native-route').sha256,
    '80d43ac8561bb04fbc6f4491ad9a8d0e91395cb63bf08ce1997173298bb3ccc9')
  assert.equal(profile.slices.at(-1).id, 'resource-queue-owner')
  for (const helper of [preLooseLogRead('app/world-picking.ts'), `${read('app/world-picking.ts')}\n`, '']) {
    const result = inspectDragSource(root, path => path === 'app/world-picking.ts' ? helper : read(path))
    assert.equal(result.status, 'unsupported-source-contract')
    assert.equal(result.profile, null)
  }
  // A new resource route is not admitted with any historical CPU-owner mixture.
  for (const reader of [preCpuRead, preRenderCpuRead, preBothCpuRead]) {
    const result = inspectDragSource(root, path => path === 'app/scene-picking.ts' || path === 'app/world-picking.ts'
      ? read(path) : reader(path))
    assert.equal(result.status, 'unsupported-source-contract')
    assert.equal(result.profile, null)
  }
  // Preserve the historical boundary: an unused new helper was not hashed there.
  assert.equal(inspectDragSource(root, path => path === 'app/scene-picking.ts'
    ? preLooseLogRead(path) : read(path)).profile, combinedCpuProfileId)
})


test('modal render demand admission preserves historical routes and binds every new owner atomically', () => {
  const read = modalRead
  const old = dragSourceProfiles.find(profile => profile.id === looseLogProfileId)
  // The modal route keeps its exact historical position; PR1026's latch is a later sibling.
  const next = dragSourceProfiles.at(-2)
  assert.equal(next.id, looseLogProfileId.replace(/-v1$/, '-modal-render-demand-v1'))
  assert.equal(inspectDragSource(root, read).profile, next.id)
  assert.equal(inspectDragSource(root, preModalRead).profile, old.id)
  assert.equal(next.slices.length, old.slices.length + 3)
  for (let i = 0; i < old.slices.length; i++) {
    const before = old.slices[i], after = next.slices[i]
    if (['frame-order', 'view-facade'].includes(before.id)) {
      assert.notEqual(after.sha256, before.sha256)
      assert.deepEqual({ ...after, sha256: before.sha256 }, before)
    } else assert.deepEqual(after, before)
  }
  assert.deepEqual(next.slices.slice(-3).map(slice => [slice.id, slice.path]), [
    ['modal-scene-owner', 'app/scene.ts'],
    ['modal-texture-revision-owner', 'app/scene-assets.ts'],
    ['modal-gpu-poll-owner', 'app/fps-graph.ts'],
  ])
  for (const owner of next.slices.slice(-3)) {
    const changed = inspectDragSource(root, path => path === owner.path ? `${read(path)}\n` : read(path))
    assert.equal(changed.status, 'unsupported-source-contract', owner.id)
    const missing = inspectDragSource(root, path => {
      if (path === owner.path) throw Object.assign(new Error('missing'), { code: 'ENOENT' })
      return read(path)
    })
    assert.equal(missing.status, 'unsupported-source-contract', owner.id)
  }
  for (const id of ['frame-order', 'view-facade']) {
    const slice = old.slices.find(owner => owner.id === id)
    const historic = preModalRead(slice.path), current = read(slice.path)
    const oldPart = historic.slice(historic.indexOf(slice.start), historic.indexOf(slice.end))
    const currentPart = current.slice(current.indexOf(slice.start), current.indexOf(slice.end))
    const mixed = current.replace(currentPart, oldPart)
    assert.notEqual(mixed, current)
    assert.equal(inspectDragSource(root, path => path === slice.path ? mixed : read(path)).status,
      'unsupported-source-contract', `mixed historical ${id}`)
  }
})


test('owned-Swamp drag latch admission is additive and binds both changed owners atomically', () => {
  const modalId = looseLogProfileId.replace(/-v1$/, '-modal-render-demand-v1')
  const modal = dragSourceProfiles.find(profile => profile.id === modalId)
  const next = dragSourceProfiles.at(-1)
  assert.equal(next.id, modalId.replace(/-v1$/, '-swamp-drag-latch-v1'))
  assert.equal(inspectDragSource(root, swampDragLatchRead).profile, next.id)
  assert.equal(inspectDragSource(root, modalRead).profile, modal.id)
  assert.equal(next.slices.length, modal.slices.length)
  for (let i = 0; i < modal.slices.length; i++) {
    const before = modal.slices[i], after = next.slices[i]
    if (['input-move', 'modal-scene-owner'].includes(before.id)) {
      assert.notEqual(after.sha256, before.sha256)
      assert.deepEqual({ ...after, sha256: before.sha256 }, before)
    } else assert.deepEqual(after, before)
  }
  // Mixed routes (latched input with historical gesture field, or the reverse) are not admitted.
  for (const historical of ['app/scene-input-runtime.ts', 'app/scene.ts']) {
    const mixed = inspectDragSource(root, path => path === historical ? modalRead(path) : swampDragLatchRead(path))
    assert.equal(mixed.status, 'unsupported-source-contract', historical)
    assert.equal(mixed.profile, null)
  }
  for (const id of ['input-move', 'modal-scene-owner']) {
    const slice = next.slices.find(owner => owner.id === id)
    const changed = inspectDragSource(root, path => path !== slice.path ? swampDragLatchRead(path)
      : slice.start === null ? `${swampDragLatchRead(path)}\n`
        : swampDragLatchRead(path).replace(slice.start, `${slice.start}\n/* changed admission */`))
    assert.equal(changed.status, 'unsupported-source-contract', id)
  }
})
