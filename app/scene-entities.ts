import { cursorRosterSelected } from './neutral-cursor.ts'
import { sharedFlameMaterial, templeWorldMaterial } from './temple-art.ts'
import {
  directFireFrame,
  directWaitFrame,
  queuedTimberPerson,
  timberDrawFrames,
  unitRenderAnimationSource,
} from './unit-animation-source.ts'
import { boatWorkPoint } from './live-boat-workshop.ts'
import { hutSmokeState } from './hut-smoke-runtime.ts'
import type { SecondaryEffect } from './secondary-effects.ts'
import type { GameScene } from './scene.ts'
import * as THREE from 'three'
import {
  texture,
  geometry,
  effectFrame,
  nativeModel,
  nativeModels,
  updateModelLighting,
} from './scene-assets.ts'
import {
  buildingObject,
  buildingModel,
  buildingPose,
  buildingStage,
  nativePosition,
  maxHp,
  unitAnimation,
  unitInvisibleToPlayer,
  unitInvisibilityRenderFlag,
  canPickUnit,
  browserPosition,
  type Unit,
  type Building,
  type Vehicle,
  type Shrine,
} from './model'
import { terrainPointHeight } from './native-terrain.ts'
import { guardPostCell, guardPostCellCentre } from './guard-posts.ts'
import { buildingSocketPoint } from './building-shapes.ts'
import {
  observeHutOccupancy,
  hutOccupancySmokeLayer,
  hutOccupancySmokeSocket,
  type HutOccupancySmokeState,
} from './hut-occupancy-smoke.ts'
import { unitHealthGauge } from './unit-health.ts'
import {
  followerGroupDigitArt,
  followerGroupDigitPlacement,
  followerGroupDigits,
  followerGroupDisplayActive,
} from './follower-group-display.ts'
import {
  spriteDirection,
  spriteCoordinate,
  spriteBucket,
  spriteShadow,
  selectionArrow,
} from './projection.ts'
import { morphCoordinate } from './morph.ts'
import { modelHighlight } from './model-lighting.ts'
import { spriteAtlasOrigin, spriteLayers } from './sprite-layers.ts'
import { fallbackFramesPerSecond } from './animation.ts'
import nativeUnits from './original-units.json'
import { nativeUnitDraw } from './unit-kinds.ts'
import { originalVehicleMesh, originalVehicleUV } from './vehicle-appearance.ts'
import { initializeStoneHead, stoneHeadFrame, stoneHeadPositions } from './stone-head-animation.ts'
import { stoneHeadAngle } from './stone-head-orientation.ts'
import { shrineRiseOffset } from './stone-head-rise.ts'
import { stoneHead149Model } from './stone-head-149-model.ts'
import { originalTrainingHutObject } from './training-hut-appearance.ts'
import { shamanAppearance, shamanNativeDirections } from './shaman-appearance.ts'
import { followerNativeDirections, nativeSpriteHidden } from './follower-appearance.ts'
import nativeEffects from './original-effects.json'
import rules from './original-rules.json'
import { animationTeam, teamForTribe, tribeForTeam, vehicleApparentTribe } from './world-types.ts'
import {
  vaultKnowledgeAppearance,
  vaultKnowledgeFrame,
  vaultKnowledgePlacement,
  vaultKnowledgeVisible,
} from './vault-appearance.ts'
import { makeVaultWorldPresentation, drawVaultWorldPresentation } from './scene-vault-knowledge.ts'
import { animateVaultKnowledgeMarker, makeVaultKnowledgeMarker } from './scene-effects.ts'

const unitAtlasOrigins = nativeUnits.pieces.map((piece, index) =>
  spriteAtlasOrigin(piece, index, nativeUnits)
)

type UnitDirections = { frames: number[]; flip: boolean; source?: number }[]
type UnitAnimationTable = Record<string, UnitDirections>

// Preserve a matching legacy source only when the native catalog has no entry.
// Imported animation tables have no runtime writers; retain their first source match.
const unitDirectionsBySource = new WeakMap<
  UnitAnimationTable,
  Map<number | undefined, UnitDirections>
>()

function legacyFollowerDirections(animations: UnitAnimationTable, source: number) {
  if (Number.isNaN(source)) return undefined
  let sources = unitDirectionsBySource.get(animations)
  if (!sources) {
    sources = new Map()
    for (const directions of Object.values(animations))
      if ('source' in directions[0] && !sources.has(directions[0].source))
        sources.set(directions[0].source, directions)
    unitDirectionsBySource.set(animations, sources)
  }
  return sources.get(source)
}

// Derived only for the current frame; weak ownership follows the Scene lifetime.
const unitFrameIds = new WeakMap<GameScene, Set<number>>()
const unitFrameSelectedIds = new WeakMap<GameScene, Set<number>>()
const unitFrameBuildingsById = new WeakMap<GameScene, Map<Unit['work'], Building>>()
const unitFrameShrineGroups = new WeakMap<
  GameScene,
  { byId: Map<Unit['work'], Shrine[]>; buckets: Shrine[][] }
>()
const vehicleFrameIds = new WeakMap<GameScene, Set<number>>()
const vehicleFrameViews = new WeakMap<GameScene, Vehicle[]>()
const planFrameIds = new WeakMap<GameScene, Set<number>>()
const planFrameViews = new WeakMap<GameScene, Building[]>()
const buildingFrameIds = new WeakMap<GameScene, Set<number>>()
const shrineFrameIds = new WeakMap<GameScene, Set<number>>()
const hutPuffFrames = new WeakMap<
  GameScene,
  {
    puffs: Extract<SecondaryEffect, { kind: 'hutPuff' | 'guardPostSmoke' }>[]
    serials: Set<number>
  }
>()

function makeUnit(u: Unit) {
  const g = new THREE.Group()
  const shield = new THREE.Mesh(
    geometry('magic-shield', () => new THREE.SphereGeometry(1, 12, 8)),
    new THREE.MeshBasicMaterial({
      color: 0x8fd7ff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      wireframe: true,
    })
  )
  shield.name = 'magic-shield'
  shield.position.y = 0.9
  shield.visible = false
  g.add(shield)
  const bloodlust = new THREE.Mesh(
    geometry('bloodlust-aura', () => new THREE.TorusGeometry(0.48, 0.08, 6, 12)),
    new THREE.MeshBasicMaterial({
      color: 0xff3d18,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    })
  )
  bloodlust.name = 'bloodlust-aura'
  bloodlust.rotation.x = Math.PI / 2
  bloodlust.position.y = 0.12
  bloodlust.visible = false
  g.add(bloodlust)
  const shadow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture('effects'),
      alphaTest: 0.5,
      depthWrite: false,
      toneMapped: false,
    })
  )
  effectFrame(shadow, nativeEffects.animations.unitShadow[0])
  shadow.visible = false
  g.add(shadow)
  const selection = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture('selection').clone(),
      alphaTest: 0.5,
      depthWrite: false,
      toneMapped: false,
    })
  )
  selection.visible = false
  g.add(selection)
  // Six native rectangles share one atlas quad; transparent ordering stays with
  // this person in the existing painter, including terrain and spell occlusion.
  const health = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture('unit-health'),
      depthWrite: false,
      toneMapped: false,
    })
  )
  health.visible = false
  health.userData.atlasTransform = new THREE.Vector4()
  g.add(health)
  g.userData = {
    unit: u.id,
    owner: tribeForTeam(u.team),
    signature: `${u.team}-${u.kind}`,
    layers: [],
    shadow,
    selection,
    health,
    shield,
    bloodlust,
    heading: 0,
    frame: -1,
  }
  return g
}

function makeBuilding(scene: GameScene, b: Building, stage: number, temple = false) {
  const g = new THREE.Group(),
    id = buildingObject(b),
    base = rules.buildingObjects[buildingModel(b)],
    // Training huts require their actual tribe mesh. Preserve unrelated and
    // neutral fallback behavior; all four Balloon Hut meshes are imported.
    renderId =
      originalTrainingHutObject(b) ??
      (nativeModels[id] ? id : nativeModels[base] ? base : rules.buildingObjects[13])
  const model = nativeModel(
    renderId,
    b.kind === 'temple' ? 1.65 : 2,
    stage,
    temple,
    scene.environment
  )
  g.add(model)
  g.userData = {
    building: b.id,
    signature: `${id}-${stage}`,
  }
  if (temple) g.userData.signature += '-animated'
  return g
}

function releaseBoatWorkpiece(scene: GameScene, building: THREE.Group) {
  const group = building.userData.boatWorkpiece as THREE.Group | undefined
  if (!group) return
  scene.objects.remove(group)
  scene.releaseGroup(group)
  delete building.userData.boatWorkpiece
}

// Class 6/model 7 is neutral and has its own heading. Keep it outside the
// building transform and out of the commandable vehicle and picking tables.
function updateBoatWorkpiece(scene: GameScene, b: Building, building: THREE.Group) {
  const stage = b.boatWorkpiece?.stage
  let group = building.userData.boatWorkpiece as THREE.Group | undefined
  if (group && group.userData.stage !== stage) {
    releaseBoatWorkpiece(scene, building)
    group = undefined
  }
  if (stage === undefined) return
  if (!group) {
    group = new THREE.Group()
    group.add(nativeModel(originalVehicleMesh(1), 2, stage, false, scene.environment))
    group.userData.stage = stage
    building.userData.boatWorkpiece = group
    scene.objects.add(group)
  }
  const point = boatWorkPoint(buildingPose(b))
  const height = terrainPointHeight(scene.world.land, point) + rules.buildingSupportHeight[13]
  scene.locate(group, browserPosition(point), height / 45)
}

interface HutSmokeRenderState {
  state: HutOccupancySmokeState
  group: THREE.Group
  sprite: THREE.Sprite
}

function releaseHutSmoke(scene: GameScene, buildingGroup: THREE.Group) {
  const smoke = buildingGroup.userData.hutOccupancySmoke as HutSmokeRenderState | undefined
  if (!smoke) return
  scene.objects.remove(smoke.group)
  scene.releaseGroup(smoke.group)
  delete buildingGroup.userData.hutOccupancySmoke
}

function hutSmokeSprite() {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture('effects'),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
  )
  sprite.center.set(0.5, 0)
  return sprite
}

function updateHutOccupancySmoke(scene: GameScene, b: Building, buildingGroup: THREE.Group) {
  if (b.kind !== 'hut' || b.team !== 'blue' || b.progress < 1 || b.hp <= 0) {
    releaseHutSmoke(scene, buildingGroup)
    return
  }
  const model = buildingModel(b)
  if (!rules.buildingCapacity[model]) {
    releaseHutSmoke(scene, buildingGroup)
    return
  }
  let smoke = buildingGroup.userData.hutOccupancySmoke as HutSmokeRenderState | undefined
  if (!smoke) {
    const group = new THREE.Group(),
      sprite = hutSmokeSprite()
    group.name = 'hut-occupancy-smoke'
    group.add(sprite)
    smoke = { state: hutSmokeState(scene.world, b), group, sprite }
    buildingGroup.userData.hutOccupancySmoke = smoke
    scene.objects.add(group)
    sprite.material.addEventListener(
      'dispose',
      observeHutOccupancy(b, () => updateHutOccupancySmoke(scene, b, buildingGroup))
    )
  }
  const socket = buildingSocketPoint(buildingPose(b), hutOccupancySmokeSocket(model)),
    point = browserPosition(socket),
    height = terrainPointHeight(scene.world.land, socket) + socket.heightOffset
  scene.locate(smoke.group, point, height / 45)
  const layer = hutOccupancySmokeLayer(smoke.state, scene.world.secondaryEffects.animationFrame)
  smoke.group.visible = !!layer
  if (layer) effectFrame(smoke.sprite, nativeEffects.animations[layer.sequence][layer.frame])
}

function updateHutSmokePuffs(scene: GameScene) {
  const owner = scene.world.secondaryEffects
  let snapshot = hutPuffFrames.get(scene)
  if (!snapshot) {
    snapshot = { puffs: [], serials: new Set() }
    hutPuffFrames.set(scene, snapshot)
  }
  const { puffs, serials } = snapshot
  serials.clear()
  let count = 0
  // Preserve the eager ordered record snapshot before cleanup and drawing.
  owner.order.forEach(slot => {
    const entry = owner.slots[slot]
    if (entry?.kind === 'hutPuff' || entry?.kind === 'guardPostSmoke') {
      puffs[count++] = entry
      serials.add(entry.serial)
    }
  })
  puffs.length = count
  // Hut and Guard Post children can outlive their parent. Only their own
  // secondary record controls retirement, including after slot reuse.
  scene.hutSmokePuffs ??= new Map()
  for (const [id, group] of scene.hutSmokePuffs)
    if (Number.isNaN(id) || !serials.has(id)) {
      group.removeFromParent()
      scene.releaseGroup(group)
      scene.hutSmokePuffs.delete(id)
    }
  for (const puff of puffs) {
    let group = scene.hutSmokePuffs.get(puff.serial)
    if (!group) {
      group = new THREE.Group()
      group.name = puff.kind === 'hutPuff' ? 'hut-smoke-puff' : 'guard-post-smoke'
      group.add(hutSmokeSprite())
      scene.hutSmokePuffs.set(puff.serial, group)
      scene.objects.add(group)
    }
    const sprite = group.children[0] as THREE.Sprite
    if (puff.kind === 'guardPostSmoke') {
      const trail = puff.position,
        frames = nativeEffects.animations.blastTrail,
        frame = frames[trail.object - frames[0].source + ((trail.f1 & 65535) >>> 2)]
      effectFrame(sprite, frame)
      sprite.center.set(frame.w ? Math.trunc(frame.w / 2) / frame.w : 0.5, 0)
    } else {
      const frame = (((owner.animationFrame - puff.frameStart) % 16) + 16) % 16
      effectFrame(sprite, nativeEffects.animations.hutSmokePartial[frame])
    }
    scene.locate(group, browserPosition(puff.position), puff.position.h / 45)
  }
}

function makeVehicle(scene: GameScene, v: Vehicle) {
  const g = new THREE.Group(),
    resource = originalVehicleMesh(v.model),
    mesh = nativeModel(resource, 2, 4, false, scene.environment)
  if (!mesh) throw new Error(`Missing original vehicle mesh ${resource}`)
  // Reuse the original model UV/material, integer transform, lighting and
  // painter/picking consumers. The vehicle's gameplay position stays unchanged.
  g.add(mesh)
  g.userData = { point: { id: v.id }, vehicle: v.id, vehicleMesh: resource }
  return g
}

export function updateWaveShake(
  group: THREE.Group,
  source: { shake?: number; shakeOrigin?: number },
  point: { x: number; y: number },
  frame: number,
  started: WeakMap<object, number>
) {
  if (!source.shake || source.shakeOrigin === undefined) {
    delete group.userData.nativeWave
    started.delete(source)
    return
  }
  if (!started.has(source)) started.set(source, frame)
  const phase = frame - started.get(source)! + 1
  if (phase > 3) {
    source.shake = 0
    started.delete(source)
    delete group.userData.nativeWave
  } else group.userData.nativeWave = { phase, origin: source.shakeOrigin, ...point }
}

function makeShrine(scene: GameScene, shrine: Shrine) {
  const g = new THREE.Group()
  g.add(
    nativeModel(
      stoneHead149Model(shrine, scene.world.outcome.level),
      2,
      4,
      false,
      scene.environment
    )
  )
  scene.locate(g, shrine)
  scene.orientModel(g, stoneHeadAngle(shrine, scene.world.outcome.level))
  scene.objects.add(g)
  g.userData.shrine = shrine.id
  if (shrine.kind === 'vault') {
    const frame = vaultKnowledgeFrame(shrine.reward, shrine.rewardModel, scene.world.outcome.level)
    if (frame !== null) {
      const knowledge = vaultKnowledgeAppearance(shrine, scene.world.outcome.level),
        marker =
          shrine.knowledgeGlow && knowledge
            ? makeVaultWorldPresentation(knowledge, true)
            : makeVaultKnowledgeMarker(frame),
        placement = vaultKnowledgePlacement(shrine)
      scene.locate(marker, placement, scene.y(placement) + placement.heightOffset / 45)
      marker.userData.cellPosition = placement
      scene.objects.add(marker)
      g.userData.vaultKnowledgeMarker = marker
    }
  }
  scene.shrineMeshes.set(shrine.id, { g })
  scene.pickModelsChanged = true
}

export function makeShrines(scene: GameScene) {
  for (const shrine of scene.world.shrines) if (shrine.model) makeShrine(scene, shrine)
}

export function animatePerson(
  scene: GameScene,
  g: THREE.Group,
  heading: number,
  directions: { frames: number[]; flip: boolean }[],
  age: number,
  once = false,
  frameNumber?: number,
  selectedIds?: ReadonlySet<number>
) {
  const direction = spriteDirection(
    Math.round((scene.cameraBearing * 1024) / Math.PI),
    Math.round(((Math.PI - heading) * 1024) / Math.PI)
  )
  const cycle = directions[direction],
    // Ages are differences of turn/12 times; the epsilon keeps exact turn
    // boundaries from flooring one frame short (e.g. 2/12 * 6 = 0.999...).
    step =
      frameNumber ??
      Math.floor(age * fallbackFramesPerSecond(g.userData.draw ?? 14, nativeUnits.fps) + 1e-6),
    index =
      cycle.frames[once ? Math.min(step, cycle.frames.length - 1) : step % cycle.frames.length]
  const frame = nativeUnits.frames[index]
  g.userData.frame = index
  g.userData.frameFlip = cycle.flip
  const shaman = g.userData.signature?.endsWith('shaman') || g.userData.shaman,
    flags = scene.view.config.scaledSprites ? 0x100 : 0,
    depth = scene.view.project(g.position, (g.position.y * 128) / 45).z,
    bucket = spriteBucket(depth, g.userData.depthBias ?? -300) * (shaman ? -1 : 1)
  g.userData.spriteBucket = bucket
  const size = (n: number) =>
    shaman || flags ? spriteCoordinate(n, bucket, flags, scene.view.config) : n
  g.userData.nativeFrameHeight = frame.nativeHeight
  g.userData.frameHeight = size(frame.nativeHeight)
  const descriptor = rules.animationDescriptors[g.userData.draw ?? 14]
  const draws = spriteLayers(
    frame.layers,
    nativeUnits.pieces,
    {
      owner: g.userData.layerOwner ?? (shaman ? -1 : g.userData.owner),
      person: descriptor.person,
      variant: descriptor.variant,
      flags: (g.userData.drawFlags ?? 0) | (cycle.flip ? 1 : 0),
      bucket,
      scale: !!(shaman || flags),
      levelFlags: flags,
    },
    scene.view.config
  )
  const layers = g.userData.layers as THREE.Sprite[]
  const bounds = {
    left: Infinity,
    top: Infinity,
    right: -Infinity,
    bottom: -Infinity,
  }
  for (let i = 0; i < draws.length; i++) {
    const draw = draws[i]
    let layer = layers[i]
    if (!layer) {
      layer = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: texture(nativeUnits.atlas),
          alphaTest: 0.5,
          depthWrite: true,
          toneMapped: false,
        })
      )
      layer.userData.atlasTransform = new THREE.Vector4()
      layers.push(layer)
      g.add(layer)
    }
    const material = layer.material as THREE.SpriteMaterial,
      blended = !!(g.userData.drawFlags & 4)
    material.opacity = blended ? 0.45 : 1
    material.transparent = blended
    material.depthWrite = !blended
    material.alphaTest = blended ? 0.01 : 0.5
    layer.visible = draw.w > 0 && draw.h > 0
    layer.userData.piece = draw.piece
    if (!layer.visible) continue
    const piece = nativeUnits.pieces[draw.piece],
      origin = unitAtlasOrigins[draw.piece],
      uv = (layer.userData.atlasTransform ??= new THREE.Vector4()),
      flip = !!(draw.flags & 1)
    uv.set(
      (flip ? -piece.w : piece.w) / nativeUnits.width,
      piece.h / nativeUnits.height,
      (origin.x + (flip ? piece.w : 0)) / nativeUnits.width,
      1 - (origin.y + piece.h) / nativeUnits.height
    )
    layer.center.set(-draw.x / draw.w, 1 + draw.y / draw.h)
    layer.scale.set(draw.w, draw.h, 1)
    bounds.left = Math.min(bounds.left, draw.x)
    bounds.top = Math.min(bounds.top, draw.y)
    bounds.right = Math.max(bounds.right, draw.x + draw.w)
    bounds.bottom = Math.max(bounds.bottom, draw.y + draw.h)
  }
  for (let i = draws.length; i < layers.length; i++) layers[i].visible = false
  g.userData.bounds = bounds
  const arrow = g.userData.selection as THREE.Sprite | undefined
  if (arrow) {
    // Selection ownership currently comes from the browser command list.
    const r = selectionArrow(
      {
        // Unit meshes separate disguise from ownership. Effect meshes carry only owner.
        owner: g.userData.realOwner ?? g.userData.owner,
        player: 0,
        type: 1,
        selectionFlags:
          (selectedIds?.has(g.userData.unit) ?? scene.world.selected.includes(g.userData.unit))
            ? 128
            : 0,
        x: 0,
        y: 0,
        frameHeight: size(frame.nativeHeight),
        scaled: !!(shaman || flags),
        bucket,
        flags,
      },
      scene.view.config
    )
    arrow.visible = !!arrow.material.map?.image && !!r && r.width > 0 && r.height > 0
    if (r && arrow.visible) {
      arrow.scale.set(r.width, r.height, 1)
      arrow.center.set(-r.x / r.width, 1 + r.y / r.height)
    }
  }
}

// Borrowed only by this frame's synchronous animation lookups. Reuse bucket
// arrays without retaining removed shrines or changing first-ID/within-ID order.
function refreshShrineGroups(
  groups: { byId: Map<Unit['work'], Shrine[]>; buckets: Shrine[][] },
  shrines: Shrine[]
) {
  const { byId, buckets } = groups
  for (const bucket of buckets) bucket.length = 0
  byId.clear()
  let count = 0
  shrines.forEach(shrine => {
    const { id } = shrine
    let bucket = byId.get(id)
    if (!bucket) {
      bucket = buckets[count] ?? (buckets[count] = [])
      count++
      byId.set(id, bucket)
    }
    bucket.push(shrine)
  })
  buckets.length = count
  return byId
}

export function updateUnitsFrame(scene: GameScene) {
  let ids = unitFrameIds.get(scene)
  if (!ids) {
    ids = new Set()
    unitFrameIds.set(scene, ids)
  }
  ids.clear()
  scene.neutralCursorRosterSelected = false
  for (const u of scene.world.units) {
    ids.add(u.id)
    if (!scene.neutralCursorRosterSelected && cursorRosterSelected(u))
      scene.neutralCursorRosterSelected = true
  }
  let selectedIds = unitFrameSelectedIds.get(scene)
  if (!selectedIds) {
    selectedIds = new Set()
    unitFrameSelectedIds.set(scene, selectedIds)
  }
  selectedIds.clear()
  for (const id of scene.world.selected) selectedIds.add(id)
  let buildingsById = unitFrameBuildingsById.get(scene)
  if (!buildingsById) {
    buildingsById = new Map()
    unitFrameBuildingsById.set(scene, buildingsById)
  }
  buildingsById.clear()
  for (const building of scene.world.buildings) {
    const { id } = building
    if (!buildingsById.has(id)) buildingsById.set(id, building)
  }
  let shrineGroups = unitFrameShrineGroups.get(scene)
  if (!shrineGroups) {
    shrineGroups = { byId: new Map(), buckets: [] }
    unitFrameShrineGroups.set(scene, shrineGroups)
  }
  const shrineBuckets = refreshShrineGroups(shrineGroups, scene.world.shrines)
  // Accepted checkpoint IDs may be NaN, which never matched the old strict comparison.
  for (const [id, g] of scene.unitMeshes)
    if (Number.isNaN(id) || !ids.has(id)) {
      scene.objects.remove(g)
      scene.releaseGroup(g)
      scene.unitMeshes.delete(id)
      scene.pickModelsChanged = true
    }
  const showHealth =
    scene.keys.has('quote') &&
    !scene.world.inputMask &&
    !scene.overviewStage &&
    !document.querySelector('dialog[open]')
  const groupsShown = followerGroupDisplayActive(scene.groupDisplay)
    ? scene.groupDisplay.timers
    : null
  for (const u of scene.world.units) {
    let g = scene.unitMeshes.get(u.id)
    if (g && g.userData.signature !== `${u.team}-${u.kind}`) {
      scene.objects.remove(g)
      scene.releaseGroup(g)
      scene.unitMeshes.delete(u.id)
      g = undefined
    }
    if (!g) {
      g = makeUnit(u)
      scene.unitMeshes.set(u.id, g)
      scene.objects.add(g)
      scene.pickModelsChanged = true
    }
    scene.unitMotion.position(scene.world, u, g.position)
    g.quaternion.identity()
    g.userData.nativeHeading = 0
    g.userData.cellPosition = u
    const animationSource = unitRenderAnimationSource(u)
    g.userData.missingNativeSource = undefined
    g.userData.nativeSpriteHidden = nativeSpriteHidden(
      animationSource?.object,
      animationSource?.renderFlags ?? 0
    )
    if (u.native?.vehicle || g.userData.nativeSpriteHidden) {
      g.visible = false
      continue
    }
    // A hidden person was absent from the last painter submission ScenePicking reads.
    // Hiding needs no re-pick: picking skips invisible groups on the same frame.
    const shown = g.visible
    g.visible =
      (u.inside === null || (!!u.entry && !(u.entry.person.renderFlags & 16))) &&
      !unitInvisibleToPlayer(scene.world, u)
    if (!g.visible) continue
    if (!shown) scene.pickModelsChanged = true
    const shield = g.userData.shield as THREE.Mesh
    shield.visible = !!u.shield
    if (shield.visible) {
      shield.rotation.y = scene.world.time * 2
      ;(shield.material as THREE.MeshBasicMaterial).opacity =
        0.18 + Math.sin(scene.world.time * 6) * 0.04
    }
    const bloodlust = g.userData.bloodlust as THREE.Mesh
    bloodlust.visible = !!u.bloodlust && (u.bloodlust >= 16 * 8 || !(scene.world.turn & 2))
    if (bloodlust.visible) bloodlust.rotation.z = scene.world.time * 4
    const person = animationSource ?? u.native ?? u.entry?.person ?? u.builder?.person,
      owner = tribeForTeam(u.team),
      disguise = u.kind === 'spy' ? (person?.disguise ?? owner << 6) : owner << 6,
      target = disguise >>> 6,
      apparent =
        // 00468ca8 tests the object turn at 0089d188 during the countdown.
        target !== owner && (!(disguise & 63) || !(scene.world.turn & 2)) ? target : owner,
      renderTeam = teamForTribe(apparent)
    // 00468cd8 preserves the actual tribe for the arrow and Quote gauge.
    g.userData.realOwner = owner
    g.userData.owner = apparent
    g.userData.depthBias =
      animationSource && animationSource.flags3 & 0x400
        ? ((animationSource.morph << 24) >> 24) * 16
        : -300
    const shadow = g.userData.shadow as THREE.Sprite
    // 0x4d32b0's tail enables person shadows only for airborne physics (0x400).
    shadow.visible = !!((animationSource?.flags4 ?? 0) & 0x400) || u.lift > 0
    if (shadow.visible) {
      const ground = terrainPointHeight(scene.world.land, nativePosition(scene.world, g.position))
      shadow.position.y = ground / 128 - g.position.y
      const depth = scene.view.project(g.position, ground / 45).z
      const r = spriteShadow(
        nativeEffects.animations.unitShadow[0],
        depth,
        scene.view.config.scaledSprites ? 0x100 : 0,
        scene.view.config
      )
      shadow.visible = r.width > 0 && r.height > 0
      if (shadow.visible) {
        shadow.scale.set(r.width, r.height, 1)
        shadow.center.set(-r.x / r.width, 1 + r.y / r.height)
      }
    }
    g.userData.draw = animationSource?.draw ?? nativeUnitDraw(u.kind)
    const nativeRenderFlags = animationSource?.renderFlags ?? 0,
      invisibilityRenderFlag = unitInvisibilityRenderFlag(scene.world, u),
      renderFlags =
        u.invisibility && !invisibilityRenderFlag
          ? nativeRenderFlags & ~0x4000
          : nativeRenderFlags | invisibilityRenderFlag
    g.userData.pickable = canPickUnit(scene.world, u)
    g.userData.drawFlags =
      (renderFlags & 0xa000 || u.lift > 0 ? 2 : 0) | (renderFlags & 0x4000 ? 4 : 0)
    const animations = (nativeUnits.animations as Record<string, UnitAnimationTable>)[
      u.kind === 'shaman'
        ? shamanAppearance(u.team).signature
        : `${animationTeam(renderTeam)}-${u.kind}`
    ]
    let state = unitAnimation(scene.world, u, selectedIds, buildingsById, shrineBuckets)
    let firingFrame: number | undefined
    if (!animationSource && state === 'attack' && !u.fight && u.kind === 'firewarrior') {
      if (u.directFire && u.directFire.target === u.target) {
        firingFrame = directFireFrame(scene.world, u.directFire)
        state = firingFrame === undefined ? 'idle' : 'firing'
        if (firingFrame !== undefined) g.userData.draw = 13
      } else if (u.directWait && u.directWait.target === u.target) {
        firingFrame = directWaitFrame(scene.world, u.directWait)
        state = 'idle'
      }
    }
    if (g.userData.state !== state) {
      g.userData.state = state
      g.userData.since = scene.world.time
    }
    const source = animationSource?.object,
      catalogDirections =
        source === undefined
          ? undefined
          : u.kind === 'shaman'
            ? shamanNativeDirections(u.team, source)
            : followerNativeDirections(source),
      nativeDirections =
        catalogDirections ??
        (source !== undefined && u.kind !== 'shaman'
          ? legacyFollowerDirections(animations, source)
          : undefined),
      directions = nativeDirections || animations[state] || animations.idle
    // Presentation-only diagnostic: unknown native sources remain observable
    // without logging/allocating per frame or hiding a still-live legacy unit.
    if (source !== undefined && !catalogDirections) g.userData.missingNativeSource = source
    // ScenePicking resolves a person through its top visible layer's painter command.
    // A top layer that is new or was hidden at the last render has no current command
    // (at best a stale range from an older render) until it is rendered again.
    const layers = g.userData.layers as THREE.Sprite[]
    let submitted = 0
    for (let i = 0; i < layers.length; i++) if (layers[i].visible) submitted |= 1 << i
    let frameNumber = nativeDirections ? animationSource!.f2 : firingFrame
    if (frameNumber !== undefined && animationSource === u.native && queuedTimberPerson(u))
      frameNumber = timberDrawFrames.get(u.native!) ?? frameNumber
    scene.animatePerson(
      g,
      u.heading,
      directions,
      nativeDirections ? 0 : scene.world.time - (u.fight ? u.fight.started / 12 : g.userData.since),
      !nativeDirections && !!u.fight && ['attack', 'strike', 'special', 'recoil'].includes(state),
      frameNumber,
      selectedIds
    )
    for (let i = layers.length - 1; i >= 0; i--)
      if (layers[i].visible) {
        if (!(submitted & (1 << i))) scene.pickModelsChanged = true
        break
      }
    const gauge = unitHealthGauge({
      enabled: !!showHealth,
      owner,
      player: 0,
      type: 1,
      flags3: animationSource?.flags3 ?? 0,
      flags4: animationSource?.flags4 ?? 0,
      health: u.hp,
      maximum: maxHp(u.kind),
      frameHeight: g.userData.frameHeight,
    })
    const health = g.userData.health as THREE.Sprite
    health.visible = !!gauge
    if (gauge) {
      health.scale.set(gauge.width, gauge.height, 1)
      health.center.set(-gauge.x / gauge.width, 1 + gauge.y / gauge.height)
      health.userData.atlasTransform.set(1 / 25, 1, Math.max(0, Math.min(24, gauge.fill)) / 25, 0)
    }
    updateGroupDigits(g, u, selectedIds.has(u.id), groupsShown)
  }
}

// 004694fd tests the sprite tribe again after the real-owner arrow gate.
// The local player's digit atlas is for tribe zero.
function updateGroupDigits(g: THREE.Group, u: Unit, selected: boolean, shown: Int8Array | null) {
  let sprites = g.userData.groupDigits as THREE.Sprite[] | undefined
  const digits =
    shown && g.userData.owner === 0 && (u.groups ?? 0) & 0x7e
      ? followerGroupDigits(u.groups!, shown)
      : undefined
  if (!digits?.length && !sprites) return
  if (!sprites) {
    sprites = []
    g.userData.groupDigits = sprites
  }
  const count = digits?.length ?? 0
  for (let i = 0; i < count; i++) {
    let sprite = sprites[i]
    if (!sprite) {
      sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: texture('group-digits'),
          alphaTest: 0.5,
          depthWrite: false,
          toneMapped: false,
        })
      )
      sprite.userData.atlasTransform = new THREE.Vector4()
      sprites.push(sprite)
      g.add(sprite)
    }
    const art = followerGroupDigitArt(digits![i]),
      at = followerGroupDigitPlacement(i, selected, g.userData.frameHeight ?? 0)
    sprite.visible = true
    sprite.scale.set(art.width, art.height, 1)
    sprite.center.set(-at.x / art.width, 1 + at.y / art.height)
    ;(sprite.userData.atlasTransform as THREE.Vector4).set(...art.uv)
  }
  for (let i = count; i < sprites.length; i++) sprites[i].visible = false
}

export function updateVehiclesFrame(scene: GameScene) {
  let ids = vehicleFrameIds.get(scene)
  if (!ids) {
    ids = new Set()
    vehicleFrameIds.set(scene, ids)
  }
  ids.clear()
  for (const v of scene.world.vehicles) if (v.active || v.destructionState) ids.add(v.id)
  for (const [id, g] of scene.vehicleMeshes)
    if (Number.isNaN(id) || !ids.has(id)) {
      scene.objects.remove(g)
      scene.releaseGroup(g)
      scene.vehicleMeshes.delete(id)
      scene.pickModelsChanged = true
    }
  let vehicles = vehicleFrameViews.get(scene)
  if (!vehicles) {
    vehicles = []
    vehicleFrameViews.set(scene, vehicles)
  }
  const view = vehicles
  let count = 0
  // Preserve the eager eligibility snapshot at its original post-cleanup boundary.
  scene.world.vehicles.forEach(v => {
    if (v.active || v.destructionState) view[count++] = v
  })
  view.length = count
  for (const v of view) {
    let g = scene.vehicleMeshes.get(v.id)
    if (!g) {
      g = makeVehicle(scene, v)
      scene.vehicleMeshes.set(v.id, g)
      scene.objects.add(g)
      scene.pickModelsChanged = true
    }
    const appearanceTeam = teamForTribe(vehicleApparentTribe(v))
    if (g.userData.vehicleTeam !== appearanceTeam) {
      const mesh = g.children[0] as THREE.Mesh<THREE.BufferGeometry>
      const uv = mesh.geometry.getAttribute('uv') as THREE.BufferAttribute
      uv.copyArray(originalVehicleUV(v.model, appearanceTeam))
      uv.needsUpdate = true
      g.userData.vehicleTeam = appearanceTeam
    }
    scene.locate(g, browserPosition(v), v.h / 45)
    scene.orientModel(g, v.heading)
  }
}

export function updateBuildingsFrame(scene: GameScene) {
  let ids = planFrameIds.get(scene)
  if (!ids) {
    ids = new Set()
    planFrameIds.set(scene, ids)
  }
  ids.clear()
  for (const b of scene.world.buildings) if (b.preparation) ids.add(b.id)
  for (const [id, mesh] of scene.plans)
    if (Number.isNaN(id) || !ids.has(id)) {
      mesh.removeFromParent()
      mesh.geometry.dispose()
      // Unprepared plans still borrow the cursor material. RenderView.prepare
      // gives prepared plans their own clones, but the atlas remains shared.
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const material of new Set(materials))
        if (material !== scene.cursor.material) material.dispose()
      scene.plans.delete(id)
    }
  let buildings = planFrameViews.get(scene)
  if (!buildings) {
    buildings = []
    planFrameViews.set(scene, buildings)
  }
  const view = buildings
  let count = 0
  // Preserve the eager preparation snapshot after cleanup and before drawing.
  scene.world.buildings.forEach(b => {
    if (b.preparation) view[count++] = b
  })
  view.length = count
  for (const b of view) {
    let mesh = scene.plans.get(b.id)
    if (!mesh) {
      mesh = new THREE.Mesh(new THREE.BufferGeometry(), scene.cursor.material)
      scene.plans.set(b.id, mesh)
      scene.ground.add(mesh)
    }
    const pose = buildingPose(b),
      key = [pose.object, pose.angle, pose.anchorX, pose.anchorY, scene.world.terrainVersion].join(
        ','
      )
    if (mesh.userData.signature !== key) {
      mesh.geometry.dispose()
      mesh.geometry = scene.planGeometry(pose, false, true).geometry
      mesh.userData.signature = key
    }
  }
  let buildingIds = buildingFrameIds.get(scene)
  if (!buildingIds) {
    buildingIds = new Set()
    buildingFrameIds.set(scene, buildingIds)
  }
  buildingIds.clear()
  for (const b of scene.world.buildings) if (!b.preparation) buildingIds.add(b.id)
  for (const [id, g] of scene.buildingMeshes)
    if (Number.isNaN(id) || !buildingIds.has(id)) {
      releaseBoatWorkpiece(scene, g)
      releaseHutSmoke(scene, g)
      scene.objects.remove(g)
      scene.releaseGroup(g)
      scene.buildingMeshes.delete(id)
      scene.pickModelsChanged = true
    }
  for (const b of scene.world.buildings) {
    if (b.preparation) continue
    const stage = buildingStage(b),
      temple = templeWorldMaterial(
        scene.environment,
        b,
        buildingObject(b),
        stage,
        scene.templeResourceSnapshot
      ),
      signature = `${buildingObject(b)}-${stage}${temple ? '-animated' : ''}`
    let g = scene.buildingMeshes.get(b.id)
    if (g && g.userData.signature !== signature) {
      releaseBoatWorkpiece(scene, g)
      releaseHutSmoke(scene, g)
      scene.objects.remove(g)
      scene.releaseGroup(g)
      scene.buildingMeshes.delete(b.id)
      g = undefined
    }
    if (!g) {
      g = makeBuilding(scene, b, stage, !!temple)
      scene.buildingMeshes.set(b.id, g)
      scene.objects.add(g)
      scene.pickModelsChanged = true
      if (b.progress < 1) {
        scene.releaseGroup(scene.decorations)
        scene.decorations.clear()
        scene.makeDecorations()
      }
    }
    if (temple) applyFlameMaterial(g, temple)
    scene.locate(g, b, b.foundation)
    scene.orientModel(g, b.angle)
    if (b.kind === 'boatHouse' || g.userData.boatWorkpiece) updateBoatWorkpiece(scene, b, g)
    updateHutOccupancySmoke(scene, b, g)
    updateWaveShake(
      g,
      b,
      nativePosition(scene.world, b),
      scene.gameClock.modelFrame,
      scene.waveFrames
    )
    g.userData.nativeTilt = b.damageState?.tilt ?? 0
    g.userData.nativeRoll = b.damageState?.roll ?? 0
  }
  updateHutSmokePuffs(scene)
  updateGuardPosts(scene)
}

function applyFlameMaterial(group: THREE.Group, material: ReturnType<typeof sharedFlameMaterial>) {
  const [model] = group.children
  model.userData.templeTileOffset.value.set(...material.offset)
  model.userData.templeResourceEpoch = material.epoch
}

function guardPostGroup(scene: GameScene, name: string) {
  const group = new THREE.Group()
  group.name = name
  group.add(nativeModel(7, 2, 4, true, scene.environment))
  scene.objects.add(group)
  return group
}

// Player-local Guard Posts (bank-2 object 7) from their secondary records, and
// the placement preview at the pointed cell centre while the tool is active.
// 004708d0 submits tile 92 independent of the post byte advanced by 004f0f60.
function updateGuardPosts(scene: GameScene) {
  scene.guardPostMeshes ??= new Map()
  const owner = scene.world.secondaryEffects,
    meshes = scene.guardPostMeshes,
    live = new Set<number>()
  let flame: ReturnType<typeof sharedFlameMaterial> | undefined
  for (const slot of owner.order) {
    const post = owner.slots[slot]
    if (post?.kind !== 'guardPost') continue
    live.add(post.serial)
    let group = meshes.get(post.serial)
    if (!group) {
      group = guardPostGroup(scene, 'guard-post')
      group.userData.guardPostCell = post.cell
      meshes.set(post.serial, group)
    }
    flame ??= sharedFlameMaterial(scene.environment, scene.templeResourceSnapshot)
    applyFlameMaterial(group, flame)
    scene.locate(group, browserPosition(post.position), post.position.h / 45)
  }
  for (const [serial, group] of meshes)
    if (!live.has(serial)) {
      group.removeFromParent()
      scene.releaseGroup(group)
      meshes.delete(serial)
    }
  const { world: w, pointer } = scene,
    preview = w.mode === 'guardPost' && !!pointer && !w.inputMask && w.status === 'playing'
  if (preview && !scene.guardPostPreview)
    scene.guardPostPreview = guardPostGroup(scene, 'guard-post-preview')
  if (!scene.guardPostPreview) return
  scene.guardPostPreview.visible = preview
  if (!preview) return
  applyFlameMaterial(
    scene.guardPostPreview,
    flame ?? sharedFlameMaterial(scene.environment, scene.templeResourceSnapshot)
  )
  const centre = guardPostCellCentre(guardPostCell(nativePosition(w, pointer!)))
  scene.locate(
    scene.guardPostPreview,
    browserPosition(centre),
    terrainPointHeight(w.land, centre) / 45
  )
}

export function updateShrinesFrame(scene: GameScene) {
  let ids = shrineFrameIds.get(scene)
  if (!ids) {
    ids = new Set()
    shrineFrameIds.set(scene, ids)
  }
  ids.clear()
  for (const shrine of scene.world.shrines) if (shrine.model) ids.add(shrine.id)
  for (const [id, entry] of scene.shrineMeshes)
    if (Number.isNaN(id) || !ids.has(id)) {
      const marker = entry.g.userData.vaultKnowledgeMarker as THREE.Group | undefined
      if (marker) {
        scene.objects.remove(marker)
        scene.releaseGroup(marker)
      }
      scene.objects.remove(entry.g)
      scene.releaseGroup(entry.g)
      scene.shrineMeshes.delete(id)
      scene.pickModelsChanged = true
    }
  for (const shrine of scene.world.shrines)
    if (shrine.model && !scene.shrineMeshes.has(shrine.id)) makeShrine(scene, shrine)
  for (const shrine of scene.world.shrines) {
    const entry = scene.shrineMeshes.get(shrine.id)
    if (!entry) continue
    const rise = shrineRiseOffset(shrine, scene.world.turn)
    scene.locate(
      entry.g,
      shrine,
      rise ? scene.y(shrine) + rise / 45 : shrine.descent && shrine.descent.height / 45
    )
    if (shrine.kind === 'vault')
      updateWaveShake(
        entry.g,
        shrine,
        nativePosition(scene.world, shrine),
        scene.gameClock.modelFrame,
        scene.waveFrames
      )
    scene.orientModel(entry.g, stoneHeadAngle(shrine, scene.world.outcome.level))
    const marker = entry.g.userData.vaultKnowledgeMarker as THREE.Group | undefined
    if (marker) {
      const placement = vaultKnowledgePlacement(shrine)
      scene.locate(marker, placement, scene.y(placement) + placement.heightOffset / 45)
      marker.userData.cellPosition = placement
      const knowledge = vaultKnowledgeAppearance(shrine, scene.world.outcome.level)
      if (shrine.knowledgeGlow && knowledge)
        drawVaultWorldPresentation(
          scene,
          marker,
          knowledge,
          shrine.knowledgeGlow.displayedFrame,
          vaultKnowledgeVisible(shrine)
        )
      else animateVaultKnowledgeMarker(scene, marker, vaultKnowledgeVisible(shrine))
    }
    const model = stoneHead149Model(shrine, scene.world.outcome.level)
    let mesh = entry.g.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
    if (mesh.userData.nativeModel !== model) {
      entry.g.remove(mesh)
      mesh.geometry.dispose()
      mesh.material.dispose()
      mesh = nativeModel(model, 2, 4, false, scene.environment)
      entry.g.add(mesh)
      scene.pickModelsChanged = true
    }
    const stone = initializeStoneHead(shrine, scene.world.outcome.level)
    if (stone) {
      const frame = stoneHeadFrame(stone)
      if (mesh.userData.stoneHeadFrame !== frame) {
        const position = mesh.geometry.getAttribute('position') as THREE.BufferAttribute
        position.copyArray(stoneHeadPositions(frame))
        position.needsUpdate = true
        mesh.geometry.computeBoundingSphere()
        mesh.geometry.computeBoundingBox()
        mesh.userData.stoneHeadFrame = frame
      }
    } else if (shrine.morph) {
      const morph = shrine.morph,
        frame = Math.min(morph.duration, Math.max(0, scene.world.turn - morph.started + 1))
      mesh.userData.morph = true
      if (mesh.userData.morphFrame !== frame || mesh.userData.morphStart !== morph.started) {
        const from = nativeModels[morph.from],
          to = nativeModels[morph.to]
        const position = mesh.geometry.getAttribute('position') as THREE.BufferAttribute,
          scale = from.scale * 3
        for (let i = 0; i < position.array.length; i++)
          position.array[i] =
            morphCoordinate(
              Math.round(from.p[i] * scale),
              Math.round(to.p[i] * scale),
              frame,
              morph.duration
            ) / scale
        position.needsUpdate = true
        mesh.geometry.computeBoundingSphere()
        mesh.userData.morphFrame = frame
        mesh.userData.morphStart = morph.started
      }
    }
    const activeHead = !!stone || shrine.active,
      shown = entry.g.visible
    entry.g.visible =
      activeHead || shrine.kind === 'vault' || (shrine.kind === 'angel' && !!shrine.angelTarget)
    if (entry.g.visible && !shown) scene.pickModelsChanged = true
  }
}

export function renderSceneFrame(
  scene: GameScene,
  hovered: (Parameters<typeof modelHighlight>[0] & { id: number }) | null,
  hoveredBuilding: Building | undefined
) {
  scene.scene.traverse(object => {
    updateModelLighting(object)
    if (!object.userData.highlight) return
    const id =
      object.parent?.userData.building ??
      object.parent?.userData.shrine ??
      object.parent?.userData.point?.id
    object.userData.highlight.value =
      hovered && id === hovered.id
        ? modelHighlight(
            {
              ...hovered,
              buildingFlags: hoveredBuilding?.damageState?.buildingFlags,
            },
            scene.world.turn,
            { construction: object.userData.stage !== 4 }
          )
        : 0
  })
  scene.view.painter.landFlags = scene.world.land.flags
  scene.view.painter.land = scene.world.land
  scene.view.painter.cells = scene.world.objectCells
  scene.view.prepare(scene.scene)
  scene.view.painter.render(scene.renderer, scene.scene, scene.camera)
  // ScenePicking resolves models and people through this painter submission, so a
  // pickable building, shrine, tree, vehicle or person model added, replaced or newly
  // shown this frame was unpickable at this frame's pointer update. Re-pick on the
  // next frame even with an unchanged pointer, view and turn.
  if (scene.pickModelsChanged) {
    scene.pickModelsChanged = false
    scene.pointerState = ''
  }
  scene.worshipPresentation.rememberBodies()
}
