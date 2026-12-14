import {
  tribeForTeam,
  type Building,
  type Effect,
  type NativePoint,
  type Tree,
  type World,
} from './world-types.ts'
import {
  queueTerrain,
  processTerrain,
  updateWalkMasks,
  terrainPointHeight,
} from './native-terrain.ts'
import {
  terrainTextures,
  nativePosition,
  refreshTerrainSurface,
  buildingStage,
  notifyHeightChanges,
} from './world-terrain-runtime.ts'
import {
  buildingPose,
  buildingPosition,
  buildingOutsidePoint,
  buildingModel,
  buildingObject,
  buildingSmokePoint,
  buildingGradeVertices,
  buildingShapeCells,
  buildingFootprintCells,
} from './building-shapes.ts'
import { collapseBuildingFaces } from './building-debris.ts'
import { effect, stepDebrisEffect, moveVisual, sound, depleteTree } from './world-effects.ts'
import { emitBlastWave } from './spell-effects-runtime.ts'
import { browserPosition } from './world-coordinates.ts'
import { looseTimberPosition } from './loose-timber-placement.ts'
import {
  ensureBuildingDamage,
  stepBuildingBurn,
  processBuildingDamage,
  changeBuildingWork,
  advanceCollapse,
} from './building-damage.ts'
import {
  dockLaneClear,
  stepDockLane,
  stepBuildingTerrain,
  stepTerrainCollapse,
} from './building-terrain.ts'
import { release } from './world-tasks.ts'
import { changeLivePersonState, initializeLivePanic } from './live-people.ts'
import { objectsInCell } from './object-cells.ts'
import { clearPersonOrders } from './person-orders.ts'
import { orderEffects } from './live-movement.ts'
import { createBuildingSmoke, type BuildingSmoke } from './building-smoke.ts'
import { random, short } from './native-math.ts'
import { buildingHp } from './world-rules.ts'
import { creditCampaignAttackTask } from './campaign-runtime.ts'
import modelAssets from './original-models.json' with { type: 'json' }
import type { NativeModel } from './model-faces.ts'
import rules from './original-rules.json' with { type: 'json' }

export const debrisModels: Record<number, NativeModel> = modelAssets

export function changedBuildingGround(w: World, index: number) {
  const cell = ((index & 127) << 1) | ((index >> 7) << 9)
  queueTerrain(w.land, cell, 2, 1, terrainTextures)
  processTerrain(w.land, terrainTextures)
  updateWalkMasks(w.land, cell, 3)
  notifyHeightChanges(w, [{ cell, radius: 1 }])
  refreshTerrainSurface(w)
}

function emitBuildingDebris(
  w: World,
  b: Building,
  stage: number,
  rng: { randomState: number },
  tornado?: Effect
) {
  const model =
    debrisModels[buildingObject(b)] ?? debrisModels[rules.buildingObjects[buildingModel(b)]]
  const source = {
    ...nativePosition(w, b),
    h: Math.round(b.foundation * 45),
    angle: buildingPose(b).angle,
    flags3: b.damageState?.flags3 ?? 0,
    tribe: tribeForTeam(b.team),
    stage: buildingStage(b),
  }
  for (const fragment of collapseBuildingFaces(
    w.land,
    model,
    source,
    stage,
    rng,
    stage >= 0 && !tornado
  )) {
    const fx = effect(w, 'debris', browserPosition(fragment))
    if (tornado) {
      fragment.tornadoId = tornado.id
      fragment.tornadoPhase = fx.id & 7
      fragment.flags4 |= 0x400
    }
    fx.debris = fragment
    fx.duration = Infinity
    if (!stepDebrisEffect(w, fx, rng, tornado?.tornado)) w.effects.splice(w.effects.indexOf(fx), 1)
  }
}

export function requestDockLane(w: World, b: Building) {
  if (
    b.kind === 'boatHouse' &&
    b.dockLaneStart === null &&
    !dockLaneClear(w.land.heights, buildingPose(b))
  )
    b.dockLaneStart = w.turn
}

function visitDockLane(w: World, b: Building, start: number) {
  const visit = (w.turn - start) >>> 0
  if (!visit) return
  const pose = buildingPose(b),
    position = buildingPosition(pose)
  const index = (position.y >>> 9) * 128 + (position.x >>> 9)
  if (
    b.progress !== 1 ||
    (b.damageState?.state ?? 2) !== 2 ||
    (w.land.buildingIds[index] & 1023) !== (b.id & 1023)
  ) {
    b.dockLaneStart = null
    return
  }
  const done = stepDockLane(
    w.land,
    pose,
    b.id,
    visit,
    index => changedBuildingGround(w, index),
    neighbors => {
      // All four Boat House object banks have a 5 by 5 footprint.
      const cell = (pose.anchorX >>> 8) | (pose.anchorY & 0xff00),
        radius = 6
      queueTerrain(w.land, cell, radius, 1, terrainTextures)
      processTerrain(w.land, terrainTextures)
      updateWalkMasks(w.land, cell, radius + 1)
      if (!neighbors.length) notifyHeightChanges(w, [{ cell, radius }])
      for (const id of neighbors) {
        const other = w.buildings.find(o => (o.id & 1023) === id)
        if (!other) continue
        const door = buildingOutsidePoint(buildingPose(other))
        const category = w.land.categories[(door.y >>> 9) * 128 + (door.x >>> 9)]
        if (rules.terrainCategoryFlags[category & 15] & 1) continue
        const state = ensureBuildingDamage(other)
        state.buildingFlags |= 64
        state.damage = rules.buildingDamageThreshold[state.model] - 128
      }
      refreshTerrainSurface(w)
    }
  )
  if (done) b.dockLaneStart = null
}

export function stepBuildingGroundResponse(w: World, b: Building) {
  if (b.dockLaneStart != null) visitDockLane(w, b, b.dockLaneStart)
  const terrain = b.terrainState
  if (!terrain || b.preparation) return
  if (terrain.dirty && !((b.damageState?.flags2 ?? 0) & 0x2000000)) {
    const state = {
      ...buildingPose(b),
      ...terrain,
      model: buildingModel(b),
      counter: b.counter,
      state: b.damageState?.state ?? (b.progress === 1 ? 2 : 1),
      flags2: (b.damageState?.flags2 ?? 0) | 4,
      h: Math.round(b.foundation * 45),
    }
    stepBuildingTerrain(w.land, state, {
      // These linked indicator and attachment objects have no live
      // owner yet. The first mission's playable buildings do not allocate them.
      indicator: () => {},
      attachment: () => {},
      dock: () => requestDockLane(w, b),
      terrainChanged: index => changedBuildingGround(w, index),
      occupants: () => {
        for (const u of w.units) {
          if (u.inside !== b.id || u.hp <= 0 || !u.native || !(u.native.flags2 & 0x20000)) continue
          const p = nativePosition(w, u),
            i = (p.y >> 9) * 128 + (p.x >> 9)
          if ((w.land.buildingIds[i] & 1023) === (b.id & 1023))
            u.native.h = terrainPointHeight(w.land, p)
        }
      },
      collapse: () => {
        state.flags2 |= 0x100000
        state.delay = 2
        ensureBuildingDamage(b).state = 3
      },
    })
    Object.assign(terrain, {
      flooded: state.flooded,
      delay: state.delay,
      reason: state.reason,
      dirty: !!(state.flags2 & 4),
    })
    b.foundation = state.h / 45
    if (b.damageState) b.damageState.flags2 = state.flags2
  }
  if (b.damageState?.state !== 3) return
  stepTerrainCollapse(terrain, {
    eject: () => evacuateBuilding(w, b),
    destroy: reason => {
      if (reason === 1) {
        if (b.kind !== 'prison') emitBuildingDebris(w, b, -1, w)
        emitBlastWave(w, b, b.team, true)
      } else if (reason === 2) {
        const fx = effect(w, 'sinking', b)
        fx.sinking = {
          ...buildingPose(b),
          ...nativePosition(w, b),
          h: Math.round(b.foundation * 45),
          stage: buildingStage(b),
          counter: (w.effectCounter - 1) & 255,
          remaining: 80,
          phase: 0,
          tilt: 0,
          roll: 0,
          direction: 0,
          target: 0,
          speed: 0,
          fallSpeed: 0,
          spin: 0,
          spinDirection: 0,
          sector: 0,
          shoreScore: 0,
        }
        fx.height = b.foundation
        fx.duration = Infinity
      }
      // Native attacker statistics and mixed-class allocation ordering remain open.
      b.hp = 0
      for (const u of w.units.filter(u => u.work === b.id || u.inside === b.id)) release(w, u)
      if (b.burn?.soundPlaying) sound(w, 0x53, b, b.id).stop = true
    },
  })
}

export function evacuateBuilding(w: World, b: Building, burning = false) {
  for (const u of w.units.filter(u => u.inside === b.id && u.hp > 0)) {
    const p = release(w, u)!
    if (burning) {
      u.burnTrail = 24
      u.native = p
      p.flags2 &= ~16
      initializeLivePanic(w, u)
    }
  }
}

export function damageDisasterBuilding(
  w: World,
  b: Building,
  rng: { randomState: number },
  attacker?: number
) {
  const state = ensureBuildingDamage(b),
    oldStage = state.stage
  if (attacker !== undefined && attacker !== -1) state.attacker = attacker
  if (
    changeBuildingWork(state.plan, -100, state, null, {
      move: () => {},
      release: () => {},
      init: () => {},
    })
  ) {
    emitBuildingDebris(w, b, oldStage, rng)
    sound(w, 0x12, b)
  }
  if (attacker !== undefined) state.plan.repairDelay = rules.buildingRepairDelay
  if (attacker !== undefined && attacker !== -1) state.plan.attacker = attacker
  b.progress = Math.max(0, state.plan.remaining) / rules.buildingLife[state.model]
  b.logs = Math.max(0, Math.floor(state.plan.remaining / 100))
  b.hp = Math.min(b.hp, buildingHp(b.kind) * b.progress)
}

export function damageTornadoBuilding(
  w: World,
  b: Building,
  attacker: number,
  allocateLog: (point: NativePoint) => boolean = point => {
    w.trees.push({
      ...(w.scenerySource ? { authoredSlot: null, sceneryBirth: 'loose-log' as const } : {}),
      id: w.nextId++,
      ...browserPosition(looseTimberPosition(w, point)),
      logs: 1,
      model: 11,
    })
    return true // ponytail: existing unbounded scenery adapter; native pool exhaustion remains open.
  },
  tornado?: Effect
) {
  const state = ensureBuildingDamage(b),
    { plan } = state,
    oldStage = state.stage
  state.stage = (oldStage - 1) & 255
  if (state.state === 2 && !(state.flags2 & 0x100000)) state.state = 1
  if (short(plan.remaining) > 0 && allocateLog(nativePosition(w, b)))
    changeBuildingWork(plan, -100, state, null, {
      move: () => {},
      release: () => {},
      init: () => {},
    })
  const retired = short(plan.remaining) <= 0
  if (retired) {
    // The live plan belongs to the building; normal turn cleanup removes both.
    if (b.attackTaskMember !== undefined) creditCampaignAttackTask(w, b.attackTaskMember, 1)
    b.hp = 0
  }
  if ((attacker & 255) !== 255) state.attacker = attacker & 255
  if (!retired) {
    plan.repairDelay = rules.buildingRepairDelay
    if ((attacker & 255) !== 255) plan.attacker = attacker & 255
  }
  if (retired || state.stage !== oldStage) {
    emitBuildingDebris(w, b, oldStage, w, tornado)
    sound(w, 0x12, b)
  }
  b.progress = Math.max(0, plan.remaining) / rules.buildingLife[state.model]
  b.logs = Math.max(0, Math.floor(plan.remaining / 100))
  b.hp = Math.min(b.hp, buildingHp(b.kind) * b.progress)
}

export function damageTornadoTree(w: World, tree: Tree) {
  const wood = Math.max(
    0,
    Math.min(rules.sceneryWood[tree.model], Math.round(tree.logs * 100) - 100)
  )
  if (wood < 100) depleteTree(w, tree)
  else tree.logs = wood / 100
}

function emitBuildingSmoke(w: World, b: Building, rng: { randomState: number }) {
  const point = buildingSmokePoint(buildingPose(b), rng)
  if (!point) return null
  const cloud = createBuildingSmoke(w.land, point, rng)
  const fx = effect(w, 'buildingSmoke', browserPosition(point))
  fx.animation = fx.smoke = cloud
  fx.groundVersion = w.landVersion
  fx.duration = Infinity
  moveVisual(fx, cloud)
  return cloud
}

export function stepBurningBuilding(w: World, b: Building) {
  const state = b.damageState!,
    burn = b.burn!
  state.occupants = w.units.filter(u => u.inside === b.id && u.hp > 0).length
  stepBuildingBurn(state, burn, {
    eject: () => evacuateBuilding(w, b, true),
    sound: () => {
      sound(w, 0x53, b, b.id)
      burn.soundPlaying = true
    },
    damage: () => {
      sound(w, 0x53, b, b.id).stop = true
      const plan = state.plan
      if (
        changeBuildingWork(plan, -100, state, null, {
          move: () => {},
          release: () => {},
          init: () => {},
        })
      ) {
        const smoke = emitBuildingSmoke(w, b, w)
        if (smoke) smoke.lifetime = (((random(w) & 255) + rules.buildingSmokeDuration) << 16) >> 16
      }
      plan.repairDelay = rules.buildingRepairDelay
      if (state.attacker !== 255) plan.attacker = state.attacker
      b.hp = Math.min(
        b.hp,
        (buildingHp(b.kind) * Math.max(0, plan.remaining)) / rules.buildingLife[state.model]
      )
    },
    finish: () => {
      b.burn = undefined
      b.progress = Math.max(0, state.plan.remaining) / rules.buildingLife[state.model]
      b.logs = Math.max(0, Math.floor(state.plan.remaining / 100))
    },
  })
}

// 00403860 -> 0040c3a0. All nonempty shape cells, including the perimeter.
function releasePrisonAttackers(w: World, b: Building) {
  for (const { index } of buildingShapeCells(buildingPose(b))) {
    const cell = ((index & 127) << 1) | ((index >> 7) << 9)
    for (const object of objectsInCell(w.objectCells, cell)) {
      const u = w.units.find(unit => unit.id === object.id)
      const p = u?.native
      if (
        !u ||
        !p ||
        p !== object ||
        p.class !== 1 ||
        p.state !== 10 ||
        p.commandStatus !== 19 ||
        p.workTarget !== b.id
      )
        continue
      clearPersonOrders(w.buildingOrders, p, orderEffects(w))
      changeLivePersonState(w, u, 41, p) // Honors native reinitialization lock after queue release.
      p.flags4 = (p.flags4 & ~128) >>> 0
    }
  }
}

// 00408ed0 visits the footprint after the shake clock and before damage.
// A registered person of the Hut’s own tribe cannot sustain the assault.
export function stepHutAssault(w: World, b: Building) {
  const state = b.damageState
  if (b.kind !== 'hut' || !state || !(state.buildingFlags & 16) || b.counter & 3) return
  if (state.buildingFlags & 2 && !(random(w.cosmeticRandom) & 3)) sound(w, 0x34, b)
  const cells = buildingFootprintCells(buildingPose(b))
  for (const cell of cells) {
    let previous = 0
    for (let id = w.objectCells.heads[cell]; id; ) {
      if (w.capacityPolicy?.mode !== 'scalable') return
      const object = w.objectCells.objects.get(id)
      if (!object || object.id !== id || object.cellPrevious !== previous) return
      const unit = w.units.find(u => u.id === id)
      if (!unit || unit.team !== b.team) return
      const person = unit.native === object ? unit.native : unit.fight?.motion
      if (
        !person ||
        person !== object ||
        person.class !== 1 ||
        person.tribe !== tribeForTeam(b.team)
      )
        return
      previous = id
      id = object.cellNext
    }
  }
  // Followers without an active native controller may lack a cell link.
  for (const u of w.units) {
    if (u.hp <= 0 || u.inside !== null || w.objectCells.objects.has(u.id)) continue
    const x = (Math.round((u.x + 8) * 256) >> 9) & 127
    const y = (Math.round((-u.z - 8) * 256) >> 9) & 127
    if (cells.includes(y * 128 + x)) return
  }
  state.buildingFlags &= ~16
}

export function stepDamagedBuilding(w: World, b: Building) {
  const state = b.damageState!
  state.counter = b.counter
  stepHutAssault(w, b)
  state.occupants = w.units.filter(u => u.inside === b.id && u.hp > 0).length
  advanceCollapse(w, state)
  const smoke = { duration: 0, cloud: null as BuildingSmoke | null },
    context = { randomState: w.randomState, tribes: [] }
  processBuildingDamage(context, state, {
    ensurePlan: () => {
      if (state.state === 2 && !(state.flags2 & 0x100000)) state.state = 1
    },
    plan: () => state.plan,
    changeWork: (p, n) =>
      changeBuildingWork(p, n, state, null, { move: () => {}, release: () => {}, init: () => {} }),
    removeOccupant: () => {
      const u = w.units.find(u => u.inside === b.id && u.hp > 0)
      if (u) release(w, u)
      state.occupants--
    },
    smoke: () => {
      smoke.cloud = emitBuildingSmoke(w, b, context)
      return smoke.cloud ? smoke : null
    },
    debris: oldStage => {
      if (b.kind !== 'prison') emitBuildingDebris(w, b, oldStage, context)
    },
    canRespond: () => false,
    reserve: () => {},
    removePlan: () => {
      // Defeat can also send an unallocated class-9 site here. Only class 2
      // receives the collapse flag in 0041b8b0.
      if (b.preparation) return
      // 004092a0 → 0040b230. Preserve the grade vertices through subsequent
      // terrain passes. The occupied footprint uses a different shape mask.
      for (const { index } of buildingGradeVertices(buildingPose(b))) {
        w.land.cliffs[index] = 127
        w.land.flags[index] |= 0x04000000
      }
    },
    notify: () => {},
    removeBuilding: () => {
      if (b.attackTaskMember !== undefined) creditCampaignAttackTask(w, b.attackTaskMember, 1)
      if (b.kind === 'prison') {
        // Keep initializer RNG in the same stream as preceding smoke/debris.
        w.randomState = context.randomState
        releasePrisonAttackers(w, b)
        context.randomState = w.randomState
      }
      b.hp = 0
    },
    sound: () => sound(w, 0x34, b),
  })
  // ponytail: native plan stages drive collapse; combat HP,
  // plan geometry and AI repair selection await the rest of the building port.
  if (rules.buildingLife[state.model] > 0)
    b.hp = Math.min(
      b.hp,
      (buildingHp(b.kind) * Math.max(0, state.plan.remaining)) / rules.buildingLife[state.model]
    )
  w.randomState = context.randomState
  if (smoke.cloud) smoke.cloud.lifetime = smoke.duration
}
