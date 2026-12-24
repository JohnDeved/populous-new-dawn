import { liveBuildingShape } from './live-building-shapes.ts'
import { writeLivePersonOrder as writePersonOrder } from './live-person-order.ts'
import { TRIBE_TEAMS, tribeForTeam, type Building, type Unit, type World } from './world-types.ts'
import {
  createLivePerson,
  registerLivePerson,
  changeLivePersonState,
  leaveLiveBuilding,
  type LivePerson,
} from './live-people.ts'
import { unitAnimationSource } from './selection-runtime.ts'
import { nativePosition, nativeCellIndex, syncNativeTerrain } from './world-terrain-runtime.ts'
import { combatPerson, nativePersonModel } from './live-combat.ts'
import {
  buildingFootprintCells,
  buildingModel,
  buildingPose,
  buildingPosition,
  buildingOutsidePoint,
  buildingInsidePoint,
} from './building-shapes.ts'
import { residentPerson } from './building-resident.ts'
import { buildingAdmission } from './live-building-entry.ts'
import {
  currentPersonOrder,
  deselectPerson,
  emptyPersonOrder,
  commitPersonOrders,
  clearPersonOrders,
  removePersonOrder,
  prepareBuildingEntryOrder,
  prepareMovementOrder,
  queuePersonOrder,
  allocatePersonOrder,
  attachPersonOrder,
  prepareCellOrder,
} from './person-orders.ts'
import {
  appendLiveOrders,
  appendLiveGuardOrders,
  startLiveConstructionOrder,
  returnLivePerson,
  orderEffects,
  adoptLiveOrders,
} from './live-movement.ts'
import { cellDistanceSquared, cellsNear, random, spiralCell, short } from './native-math.ts'
import { isShaman, SPELLS } from './world-rules.ts'
import {
  campaignPersonCount,
  campaignPosition,
  knownConstructionHistory,
  campaignAttackEntity,
  campaignAttackTarget,
  campaignTeam,
  campaignTribe,
} from './campaign-runtime.ts'
import {
  availableTrainingPeople,
  selectComputerPeople,
  selectComputerPerson,
  type SelectionUnit,
  type SelectionWorld,
} from './computer-selection.ts'
import {
  computerPhase,
  acquireSelection,
  dispatchComputerTask,
  hasComputerTrainingCapacity,
  produceComputerTasks,
  releaseSelection,
  requestConstruction,
  requestEarlyResponseTask,
  requestPreacherTask,
  requestTowerStaffing,
  requestTraining,
  stepAttackTask,
  stepEarlyResponseTask,
  stepMarkerTask,
  stepShamanGuardTask,
  stepTrainingTask,
  type ComputerTask,
  type TrainingBuilding,
} from './computer.ts'
import { missionData } from './mission-data.ts'
import rules from './original-rules.json' with { type: 'json' }
import {
  beginCast,
  canShamanCast,
  computerSpellAllowed,
  computerSpellInRange,
  spellCaster,
  spellPaymentType,
  nativeSpellRange,
  reservedSpellMana,
} from './spell-casting.ts'
import { restingCellCollision } from './person-collision.ts'
import { buildLiveResourceRoute, clearLivePath, planLivePath } from './live-pathfinding.ts'
import { nativeCellPoint, browserPosition } from './world-coordinates.ts'
import {
  requestConvertTask,
  convertWildRegion,
  findConvertTarget,
  standableConvertTarget,
} from './computer-convert.ts'
import {
  castShoreBlast,
  chooseSpellTarget,
  processComputerSpells,
  stepConvertWildTarget,
  convertWildDensity,
  summarizeSpellEnemies,
  type SpellTargetUnit,
  type SpellTargetWorld,
} from './computer-spells.ts'
import { defaultPersonState, resetPersonMotion } from './person-state.ts'
import { refreshBuildingTerritory } from './territory.ts'
import { addBuilding, prepareBuildingSiteCheck } from './construction-runtime.ts'
import { entrance, findPath, route } from './live-command.ts'
import { release, releaseTasks } from './world-tasks.ts'
import { objectsInCell } from './object-cells.ts'
import {
  collectDefenseTargets,
  defendedResponseCell,
  requestDefenseTask,
  stepDefenseTask,
  type DefenseObject,
} from './computer-defense.ts'

const mission11TowerRequested = 0x80000000,
  mission12TowerRequested = 0x20000000

export function computerSelectionWorld(w: World, tribe: number, rawNative = false) {
  const team = campaignTeam(w, tribe),
    knownHistory = knownConstructionHistory(w),
    sources = new Map<number, LivePerson>(),
    people: SelectionUnit[] = []
  for (const u of w.units) {
    if (u.team !== team || u.hp <= 0) continue
    const source = unitAnimationSource(u) ?? (rawNative ? u.native : null),
      position = source ?? nativePosition(w, u)
    if (source) sources.set(u.id, source)
    people.push({
      id: u.id,
      class: 1,
      model: nativePersonModel(u),
      state: source?.state ?? (u.path.length ? 10 : 17),
      tribe,
      x: position.x & 65535,
      y: position.y & 65535,
      flags2: source?.flags2 ?? (u.inside === null ? 0 : 0x800000),
      flags3: source?.flags3 ?? 0,
      flags4: source?.flags4 ?? 0,
      assignment: source?.assignment ?? 0,
      busy:
        source?.computerAssignment ||
        source?.workFlags ||
        Number(!!u.fight || u.fighting || !!u.casting || u.work !== null || !!u.lift),
      vehicle: source?.vehicle ?? 0,
      driver: 0,
      inside: source?.building ?? u.inside ?? 0,
      immediateCommand: source?.immediateCommand ?? 0,
      commands: source?.commands ?? Array(8).fill(0),
      commandCursor: source?.commandCursor ?? 0,
    })
  }
  const units = new Map<number, SelectionUnit>(people.map(p => [p.id, p]))
  for (const b of w.buildings) {
    if (b.hp <= 0) continue
    const position = buildingPosition(buildingPose(b))
    units.set(b.id, {
      id: b.id,
      class: 2,
      model: buildingModel(b),
      state: b.progress === 1 ? 2 : 1,
      tribe: tribeForTeam(b.team),
      x: position.x & 65535,
      y: position.y & 65535,
      flags2: 0,
      flags3: 0,
      flags4: 0,
      assignment: 0,
      busy: 0,
      vehicle: 0,
      driver: 0,
      inside: b.admission?.inside ?? w.units.filter(u => u.hp > 0 && u.inside === b.id).length,
      immediateCommand: 0,
      commands: Array(8).fill(0),
      commandCursor: 0,
    })
  }
  const orders = new Map<number, { model: number; flags: number }>()
  w.buildingOrders.records.forEach((order, id) => orders.set(id, order))
  const world: SelectionWorld = {
    people,
    units,
    orders,
    tribes: Array.from({ length: 4 }, (_, id) => {
      const shaman = w.units.find(u => u.hp > 0 && isShaman(u) && u.team === campaignTeam(w, id)),
        known = id === tribe && knownHistory,
        p = known
          ? nativePosition(w, campaignPosition(w, TRIBE_TEAMS[id]))
          : shaman && nativePosition(w, shaman)
      const selected = {
        hasBase: id === tribe && !!(w.ai.flags & 0x100),
        base: id === tribe ? w.ai.defencePosition : 0,
        shaman: p ? ((p.x >>> 8) & 254) | (p.y & 0xfe00) : 0,
        radius: id === tribe ? w.ai.defenceRadius : 0,
      }
      if (known) {
        selected.hasBase = w.ai.constructionBase !== undefined
        selected.base = w.ai.constructionBase ?? 0
        selected.radius = w.ai.constructionRadius!
      }
      return selected
    }),
    buildingAt: cell =>
      w.land.buildingIds[((cell & 0xfe00) >>> 9) * 128 + ((cell & 254) >>> 1)] & 1023,
  }
  return { world, sources }
}

//0x4f5680/0x4df0e0: this predicate is about active preaching orders,
//not the transient preaching/listening animation states.
export function computerPreachingAt(w: World, tribe: number, marker: number) {
  for (const u of w.units) {
    if (u.hp <= 0 || u.team !== campaignTeam(w, tribe)) continue
    const p = unitAnimationSource(u) ?? u.native
    if (!p || ![10, 33].includes(p.state)) continue
    const order = currentPersonOrder(w.buildingOrders, p)
    if (!order || order.flags & 1 || ![17, 31, 32].includes(order.model)) continue
    const cell = ((p.x >>> 8) & 254) | (p.y & 0xfe00)
    if (cell === (marker & 0xfefe) || (p.model === 4 && order.a === marker)) return true
  }
  return false
}

//0x4f4520. Selection happens before the native slot/state gate and retains its
//flags3 side effect even when the task cannot subsequently be allocated.
export function requestComputerPreacher(w: World, tribe: number, marker: number) {
  if (computerPreachingAt(w, tribe, marker)) return false
  const selected = computerSelectionWorld(w, tribe, true),
    id = selectComputerPerson(selected.world, 4, 4, -1, 1, marker, 0x47)
  if (id === null) return false
  const source = selected.sources.get(id)
  if (source) source.flags3 = selected.world.units.get(id)!.flags3
  return requestPreacherTask(
    w.ai,
    id,
    marker,
    w.ai.states,
    campaignPersonCount(w, tribe, 4),
    id => id
  )
}

//0x4f3280: only current order30 people return, with uncentered even coordinates.
export function returnComputerGuards(w: World, tribe: number) {
  const team = campaignTeam(w, tribe),
    shaman = w.units.find(u => u.hp > 0 && u.team === team && isShaman(u)),
    // Mission 3's stored fallback survives movement or loss of its live Shaman.
    p =
      w.outcome.level === 3 && tribe === 2 && w.ai.constructionBase === undefined
        ? nativePosition(w, campaignPosition(w, 'yellow'))
        : shaman && nativePosition(w, shaman),
    cell = w.ai.constructionBase ?? (p ? ((p.x >>> 8) & 254) | (p.y & 0xfe00) : 0),
    point = { x: (cell & 254) << 8, y: cell & 0xfe00 }
  for (const u of w.units) {
    if (u.hp <= 0 || u.team !== team) continue
    const source = unitAnimationSource(u) ?? u.native
    if (!source || ![10, 33].includes(source.state)) continue
    const order = currentPersonOrder(w.buildingOrders, source)
    if (order && !(order.flags & 1) && order.model === 30) returnLivePerson(w, u, point)
  }
}

function finishComputerPerson(
  w: World,
  u: Unit,
  p: LivePerson,
  cleanup: boolean,
  retainOwner = false
) {
  if (cleanup) clearPersonOrders(w.buildingOrders, p, orderEffects(w))
  resetPersonMotion(p)
  if (!(p.flags2 & 0x100000)) {
    if (!retainOwner) u.native = p
    changeLivePersonState(w, u, defaultPersonState(p, w.manaWorld.gameFlags), p)
  }
  if (!retainOwner) adoptLiveOrders(w, u, p)
  if (cleanup) {
    const cell = (p.y >>> 9) * 128 + (p.x >>> 9),
      shape =
        w.land.flags[cell] & 512
          ? liveBuildingShape(w, w.land.buildingIds[cell] & 1023)
          : undefined,
      point = shape ? buildingOutsidePoint(shape) : p
    //0x405090 snaps the idle anchor, not the active goal/route fields.
    p.anchorX = (point.x & 0xfe00) + 0x100
    p.anchorY = (point.y & 0xfe00) + 0x100
    p.anchorFlags = 0
  }
}

function finishPreacherSelection(w: World, tribe: number, cleanup: boolean) {
  for (const u of w.units) {
    if (u.hp <= 0 || u.team !== campaignTeam(w, tribe)) continue
    const p = unitAnimationSource(u) ?? u.native
    if (p?.state === 14) finishComputerPerson(w, u, p, cleanup)
  }
}

//0x4c8c50, authored1074 phase4 path only; no unrelated phase2 RNG/search.
function stepComputerPreacher(w: World, tribe: number, index: number) {
  const task = w.ai.tasks[index],
    unit = w.units.find(u => u.id === task.entity && u.hp > 0),
    source = unit && (unitAnimationSource(unit) ?? unit.native)
  if (!unit || (source?.flags2 ?? 0) & 1 || task.flags & 2 || task.phase === 7) {
    if (acquireSelection(w.ai, index)) {
      finishPreacherSelection(w, tribe, true)
      releaseSelection(w.ai, index)
    }
    task.flags &= ~3
    return
  }
  if (task.phase === 4) {
    if (!acquireSelection(w.ai, index)) return
    task.phase = 5
    w.ai.commandDelay = 20
    const p = source ?? createLivePerson(w, unit)
    if (!(p.flags2 & 0x100000)) {
      unit.native = p
      changeLivePersonState(w, unit, 14)
    }
    return
  }
  if (task.phase === 5) {
    task.phase = 6
    return
  }
  if (task.phase === 6) {
    const group = { records: Array.from({ length: 8 }, emptyPersonOrder), count: 0, cursor: 0 }
    queuePersonOrder(group, 17, 0, task.target)
    releaseSelection(w.ai, index)
    const people = w.units.flatMap(u => {
      const p = unitAnimationSource(u) ?? u.native
      return u.hp > 0 && u.team === campaignTeam(w, tribe) && p ? [p] : []
    })
    commitPersonOrders(w.buildingOrders, group, people, [-1, -1, -1], {
      ...orderEffects(w),
      prepare: (order, model, a, b, flags = 0) => {
        if (model !== 17) throw new Error('Unexpected marker Preacher command')
        Object.assign(order, { model, a, b, flags: order.flags | flags })
      },
    })
    finishPreacherSelection(w, tribe, false)
    task.phase = 7
  }
}

function moveComputerSelection(w: World, tribe: number, index: number, cell: number) {
  const group = { records: Array.from({ length: 8 }, emptyPersonOrder), count: 0, cursor: 0 }
  queuePersonOrder(group, 3, 0, cell)
  const ownsSelection = w.ai.selectionOwner === index && (w.ai.flags & 2) !== 0
  releaseSelection(w.ai, index)
  const team = campaignTeam(w, tribe)
  const people = w.units.flatMap(u => {
    const source = unitAnimationSource(u) ?? u.native
    if (u.hp <= 0 || u.team !== team || !source) return []
    // Load clears transient selection across tribes. The locked task still
    // owns its state-14 group until this command leaves selection below.
    if (ownsSelection && source.state === 14 && !(source.flags2 & 0x100000))
      source.selectionFlags |= 128
    return [source]
  })
  commitPersonOrders(w.buildingOrders, group, people, [-1, -1, -1], {
    ...orderEffects(w),
    prepare: (order, model, a, b, flags = 0) => {
      if (model !== 3) throw new Error('Unexpected group movement command')
      prepareMovementOrder(order, { x: a, y: b }, flags, w.land, id =>
        buildingOutsidePoint(buildingPose(w.buildings.find(building => building.id === id)!))
      )
    },
  })
  finishPreacherSelection(w, tribe, false)
}

// 004e58b0 / 004f5f40. A marked convert starts one return task for the
// tribe, even when the selection lock is still held by another task.
function requestConvertedReturn(w: World, tribe: number, slot: number) {
  const { ai } = w
  if (
    !(ai.states & 32) ||
    ai.tasks.some(t => t.flags & 1 && t.type === 5) ||
    ai.tasks.filter(t => !(t.flags & 1)).length <= 4
  )
    return false
  const team = campaignTeam(w, tribe)
  if (!w.units.some(u => u.team === team && u.hp > 0 && (u.native?.flags4 ?? 0) & 0x40000))
    return false
  const task = ai.tasks[slot]
  Object.assign(task, {
    flags: ((task.flags & ~2) | 1) >>> 0,
    type: 5,
    target: 0,
    mode: 0,
    extra: 0,
    phase: 0,
  })
  return true
}

// 004c8070. Re-read the marked roster on selection. A convert can be
// marked or lost while the task waits for another controller.
function stepConvertedReturn(w: World, tribe: number, index: number) {
  const { ai } = w,
    task = ai.tasks[index]
  switch (task.phase) {
    case 0:
    case 2:
      task.phase = acquireSelection(ai, index) ? 3 : 2
      break
    case 3: {
      const team = campaignTeam(w, tribe)
      for (const u of w.units) {
        const p = u.native
        if (u.hp <= 0 || u.team !== team || !p || !(p.flags4 & 0x40000)) continue
        p.flags4 = (p.flags4 & ~0x40000) >>> 0
        if (!(p.flags2 & 0x100000)) changeLivePersonState(w, u, 14)
      }
      ai.commandDelay = 20
      task.phase = 4
      break
    }
    case 4:
      task.phase = 5
      break
    case 5: {
      let cell = ai.constructionBase
      if (cell === undefined) {
        const origin = nativePosition(w, campaignPosition(w, 'yellow'))
        cell = ((origin.x >>> 8) & 254) | (origin.y & 0xfe00)
      }
      moveComputerSelection(w, tribe, index, cell)
      task.phase = 6
      break
    }
    case 6:
      if (acquireSelection(ai, index)) {
        finishPreacherSelection(w, tribe, true)
        releaseSelection(ai, index)
      }
      task.flags &= ~3
  }
}

function usesComputerConvertTask(level: number, tribe: number) {
  return level === 3 || (level === 6 && tribe === 3)
}

// 0x4c7370: native type-2 task.
function stepComputerConvert(w: World, tribe: number, index: number) {
  const task = w.ai.tasks[index],
    unit = w.units.find(u => u.hp > 0 && u.team === campaignTeam(w, tribe) && isShaman(u)),
    // The simulator's person may live in a fight/flight record even when its
    // current animation intentionally has no selectable presentation source.
    p =
      unit &&
      (unit.builder?.person ??
        unit.flight ??
        unit.fight?.motion ??
        unit.native ??
        unit.entry?.person ??
        (unit.native = createLivePerson(w, unit)))
  if (!p || p.computerAssignment) task.phase = 3
  if (task.phase === 3) {
    if (acquireSelection(w.ai, index)) {
      finishPreacherSelection(w, tribe, true)
      releaseSelection(w.ai, index)
    }
    task.flags &= ~3
    return
  }
  if (!unit || !p) return
  if (task.phase === 0) {
    // Without a construction base, use the authored Shaman's loaded cell.
    const origin =
      (tribe === 2 || w.outcome.level === 6) && w.ai.constructionBase === undefined
        ? nativePosition(w, campaignPosition(w, TRIBE_TEAMS[tribe]))
        : p
    task.target = w.ai.constructionBase ?? ((origin.x >>> 8) & 254) | (origin.y & 0xfe00)
    let target: number | null
    if (w.ai.flags & 0x40) {
      target = w.ai.coordinateLatch
      w.ai.flags = (w.ai.flags & ~0x40) >>> 0
    } else {
      const wild = w.units
          .filter(u => u.hp > 0 && u.team === 'wild')
          .map(u => nativePosition(w, u)),
        counts = new Uint8Array(64)
      for (const person of wild) counts[convertWildRegion(person)]++
      target = findConvertTarget(task.target, counts, wild, 0, w.ai.attributes[0] & 255)
    }
    if (target === null) task.phase = 3
    else {
      task.target = target
      task.remaining = 360
      task.elapsed = 0
      task.extra = 20
      task.phase = 2
    }
    return
  }
  if (task.phase === 2) {
    const target = standableConvertTarget(task.target, w.land)
    if (target === null) {
      task.phase = 3
      return
    }
    task.target = target
    const vehicles = w.vehicles.filter(v => v.active && v.team === campaignTeam(w, tribe)),
      counts = [1, 2, 3, 4].map(
        model => (vehicles.filter(v => v.model === model).length << 16) >> 16
      )
    if (counts.reduce((sum, count) => sum + count, 0)) task.phase = 4
    else {
      const point = { x: ((target & 254) + 1) << 8, y: (((target >>> 8) & 254) + 1) << 8 },
        reachable = planLivePath(w, unit, browserPosition(point), p, true)
      if (!reachable) p.flags4 = (p.flags4 & ~0x10000000) >>> 0
      task.phase = reachable ? 4 : 3
    }
    return
  }
  if (task.phase === 4) {
    if (acquireSelection(w.ai, index)) task.phase = 5
    return
  }
  if (task.phase === 5) {
    if (!(rules.personStateFlags[p.state] & 8) || p.computerAssignment) {
      task.phase = 3
      return
    }
    task.phase = 6
    if (!(p.flags2 & 0x100000)) {
      unit.native = p
      changeLivePersonState(w, unit, 14)
    }
    w.ai.commandDelay = 20
    return
  }
  if (task.phase === 6) {
    task.phase = 7
    return
  }
  if (task.phase === 7) {
    moveComputerSelection(w, tribe, index, task.target)
    task.elapsed = 0
    task.phase = 8
    return
  }
  if (task.phase !== 8) return
  task.elapsed = (task.elapsed + w.ai.tasks.filter(t => t.flags & 1).length) & 65535
  const spellWorld = computerSpellWorld(w, tribe),
    target = stepConvertWildTarget(spellWorld, task.target),
    casterCell = ((p.x >>> 8) & 254) | (p.y & 0xfe00)
  if (task.elapsed < 601) {
    task.target = target.cell
    const movingFallback = !(rules.personStateFlags[p.state] & 8) && target.count < 4
    if (movingFallback && convertWildDensity(spellWorld, casterCell) < 5) return
    if (movingFallback || target.count) {
      const casting = w.castingTribes[tribe],
        caster = {
          ...spellCaster(w, unit),
          height: p.h, // 0x4c2e30 reads the signed person+0x41, not the terrain beneath it.
          state: p.state,
          flags2: p.flags2 | (unit.inside === null ? 0 : 0x800000),
          flags4: p.flags4 | (unit.casting ? 0x400 : 0),
        },
        range = Math.trunc(nativeSpellRange(w.manaWorld.gameFlags, casting.flags, caster, 17) / 512)
      if (!canShamanCast(casting, w.manaTribes[tribe].playerType, caster)) return
      if (w.manaTribes[tribe].mana < rules.spellCharging[17].cost) return
      if (!movingFallback && Math.imul(range, range) < cellDistanceSquared(task.target, casterCell))
        return
      if (!computerSpellAllowed(casting, w.ai.flags, w.manaWorld.gameFlags, 17)) return
      allocateComputerSpell(w, unit, 17, task.target)
      returnLivePerson(w, unit, { x: p.x, y: p.y }, p)
      task.phase = 3
      return
    }
  }
  // Native +0x9f/+0x7a identity protects a vehicle's first passenger/driver.
  if (!w.vehicles.some(v => v.active && v.id === p.vehicle && v.passengers[0] === p.id))
    finishComputerPerson(w, unit, p, true)
  task.phase = 3
}

export function computerTrainingBuilding(w: World, model: number, tribe = campaignTribe(w)) {
  const team = campaignTeam(w, tribe)
  return (
    w.buildings.find(
      b =>
        b.team === team &&
        b.hp > 0 &&
        b.progress === 1 &&
        b.damageState?.state !== 3 &&
        buildingModel(b) === model
    )?.id ?? 0
  )
}

function trainingBuilding(w: World, id: number, tribe: number): TrainingBuilding | null {
  const team = campaignTeam(w, tribe)
  const b = w.buildings.find(
    b =>
      b.id === id && b.team === team && b.hp > 0 && b.progress === 1 && b.damageState?.state !== 3
  )
  if (!b) return null
  const admission = buildingAdmission(w, b),
    model = buildingModel(b),
    capacity = rules.buildingCapacity[model]
  return {
    id: b.id,
    owner: tribe,
    state: 2,
    model,
    capacity,
    inside: admission.inside,
    occupants: admission.occupants.slice(0, capacity).map(id => {
      const u = id && w.units.find(u => u.id === id && u.hp > 0)
      return u ? { id: u.id, model: nativePersonModel(u) } : null
    }),
  }
}

// 0x4f2ac0: reservations in sibling tasks and live command-8 people prevent
// zero-count training requests from committing the same capacity again.
function committedTraining(w: World, current: number, model: number, tribe: number) {
  const team = campaignTeam(w, tribe)
  const matches = (id: number) => {
    const b = w.buildings.find(b => b.id === id && b.hp > 0)
    return !!b && buildingModel(b) === model
  }
  let count = 0
  for (let index = 0; index < w.ai.tasks.length; index++) {
    const task = w.ai.tasks[index]
    if (index === current || !(task.flags & 1) || task.type !== 6 || !matches(task.target)) continue
    if (task.phase === 0 || task.phase === 2) count += 5
    else if (task.phase === 3 || task.phase === 4) count += task.remaining
    else if (task.phase === 5 || task.phase === 6) count += task.selected
  }
  for (const u of w.units) {
    if (u.team !== team || u.hp <= 0) continue
    const p = unitAnimationSource(u) ?? u.native,
      order = p && (p.state === 10 || p.state === 33) && currentPersonOrder(w.buildingOrders, p)
    if (order && !(order.flags & 1) && order.model === 8 && matches(p.target)) count++
  }
  return count | 0
}

function restoreComputerSelection(w: World, index: number) {
  for (const id of w.ai.trainingSelections[index]) {
    const u = w.units.find(u => u.id === id)
    if (u?.native?.state === 14) changeLivePersonState(w, u, 10)
  }
  w.ai.trainingSelections[index].length = 0
}

function ejectComputerOccupant(w: World, id: number) {
  const u = w.units.find(u => u.id === id),
    person = u && leaveLiveBuilding(w, u)
  if (!u || !person) return
  u.entry = undefined
  u.native = person
  u.work = null
  changeLivePersonState(w, u, 10)
}

function computerAttackUnits(w: World, index: number) {
  return w.ai.tasks[index].members.flatMap(id => {
    const unit = w.units.find(u => u.id === id && u.hp > 0)
    return unit ? [unit] : []
  })
}
const computerAttackReady = (u: Unit) =>
  !u.flight && !u.fight && !u.fighting && !u.casting && !u.lift
const unsignedAttackField = (value: number, maximum: number) =>
  Number.isInteger(value) && value >= 0 && value <= maximum

// The composed 0x4f39f0 release returns an ordinary on-foot owner to its
// empty order initializer. Hold malformed fields and still-uncomposed cleanup
// leaves before changing either native admission or the port member list.
function canReleaseComputerAttackPerson(w: World, index: number, u: Unit, p: LivePerson) {
  const maximumOrder = w.buildingOrders.scalable ? w.buildingOrders.records.length - 1 : 799,
    maximumReferences = w.buildingOrders.scalable ? Number.MAX_SAFE_INTEGER : 65535
  if (
    !unsignedAttackField(p.id, Number.MAX_SAFE_INTEGER) ||
    p.id !== u.id ||
    p.class !== 1 ||
    !unsignedAttackField(p.model, 8) ||
    !rules.personModels[p.model] ||
    p.model !== nativePersonModel(u) ||
    (p.model === 7 && !unsignedAttackField(p.statusFlags, 255)) ||
    !unsignedAttackField(p.computerAssignment, 255) ||
    (p.computerAssignment !== 0 && p.computerAssignment !== index + 1) ||
    !unsignedAttackField(p.flags3, 0xffffffff) ||
    !unsignedAttackField(p.flags4, 0xffffffff) ||
    ![p.assignment, p.cargo, p.vehicle, p.x, p.y, p.renderFlags].every(value =>
      unsignedAttackField(value, 65535)
    ) ||
    !Number.isInteger(p.f1) ||
    p.f1 < -32768 ||
    p.f1 > 32767 ||
    !unsignedAttackField(p.f2, 255) ||
    !unsignedAttackField(w.manaWorld.gameFlags, 0xffffffff) ||
    !unsignedAttackField(p.tribe, w.manaTribes.length - 1) ||
    p.tribe !== campaignTribe(w) ||
    p.tribe !== tribeForTeam(u.team) ||
    !unsignedAttackField(w.manaTribes[p.tribe].flags2, 0xffffffff) ||
    (Object.hasOwn(u, 'nativeFlags7f') && !unsignedAttackField(u.nativeFlags7f!, 255)) ||
    p.vehicle ||
    p.assignment & 32 ||
    p.flags3 & 32 ||
    defaultPersonState(p, w.manaWorld.gameFlags) !== 10 ||
    w.land.flags[(p.y >>> 9) * 128 + (p.x >>> 9)] & 512 ||
    !Array.isArray(p.commands) ||
    p.commands.length !== 8 ||
    !unsignedAttackField(p.immediateCommand, maximumOrder) ||
    ![...p.commands].every(id => unsignedAttackField(id, maximumOrder)) ||
    !unsignedAttackField(w.buildingOrders.active, maximumOrder)
  )
    return false
  const releases = new Map<number, number>()
  for (const id of [...p.commands, p.immediateCommand])
    if (id) releases.set(id, (releases.get(id) ?? 0) + 1)
  let freed = 0
  for (const [id, count] of releases) {
    const order = w.buildingOrders.records[id]
    if (
      !order ||
      !unsignedAttackField(order.model, 255) ||
      !unsignedAttackField(order.flags, 255) ||
      !unsignedAttackField(order.references, maximumReferences) ||
      order.references < count ||
      !unsignedAttackField(order.object, 65535) ||
      order.model === 30 ||
      (order.object !== 0 && order.references === count)
    )
      return false
    if (order.references === count) freed++
  }
  return w.buildingOrders.active >= freed
}

function registeredAttackPerson(w: World, u: Unit) {
  const registered = w.objectCells.objects.get(u.id)
  return [u.flight, u.fight?.motion, u.native, u.entry?.person, u.builder?.person].find(
    person => person && person === registered
  )
}

function releaseAttackPerson(w: World, index: number, u: Unit, p: LivePerson) {
  if (!canReleaseComputerAttackPerson(w, index, u, p)) return false
  // 0x4f2440: absence of +7f remains unknown; known upper bits survive.
  if (Object.hasOwn(u, 'nativeFlags7f')) u.nativeFlags7f! &= 254
  p.computerAssignment = 0
  p.flags3 = (p.flags3 & ~0x2000) >>> 0
  finishComputerPerson(w, u, p, true, true)
  w.ai.tasks[index].members = w.ai.tasks[index].members.filter(id => id !== u.id)
  return true
}

// 0x4cbbc4: retain the admitted-member and proximity adapters, but preserve
// per-member forced-state, release, then proximity ordering.
function computerAttackOutbound(w: World, index: number, target: number, radius: number) {
  let remaining = false
  for (const u of computerAttackUnits(w, index)) {
    const p = registeredAttackPerson(w, u)
    if (!p) {
      remaining = true
      continue
    }
    if (p.state === 25 || p.state === 29 || p.flags2 & 0x80000) return { kind: 'attack' as const }
    if (
      p.state === 33 &&
      (!unsignedAttackField(p.substate, 255) ||
        (p.substate === 2 && !unsignedAttackField(p.animationMode, 255)))
    ) {
      remaining = true
      continue
    }
    if (p.state === 33 && (p.substate === 3 || (p.substate === 2 && p.animationMode > 4))) {
      if (!releaseAttackPerson(w, index, u, p)) remaining = true
      continue
    }
    remaining = true
    if (!computerAttackReady(u)) continue
    const position = nativePosition(w, u),
      cell = ((position.x >>> 8) & 254) | (position.y & 0xfe00)
    if (cellDistanceSquared(cell, target) <= radius * radius)
      return { kind: 'regroup' as const, cell }
  }
  return { kind: remaining ? ('pending' as const) : ('empty' as const) }
}

const forcesAttackTimeout = (person: LivePerson) =>
  person.state === 25 || person.state === 29 || !!(person.flags2 & 0x80000)

// 0x4d14f0: task.members supplies the port's admitted-member ownership. Inspect
// the registered person, including a fight owner that shadows stale u.native.
function computerAttackSettled(w: World, index: number) {
  const units = computerAttackUnits(w, index),
    maximumOrder = w.buildingOrders.scalable ? w.buildingOrders.records.length - 1 : 65535
  if (!units.length) return null
  let settled = true
  for (const u of units) {
    const p = registeredAttackPerson(w, u)
    if (
      !p ||
      !unsignedAttackField(p.state, 255) ||
      !unsignedAttackField(p.flags2, 0xffffffff) ||
      !Number.isInteger(p.speed) ||
      p.speed < -32768 ||
      p.speed > 32767
    ) {
      settled = false
      continue
    }
    // This side effect visits every member even after settlement is disproved.
    if (forcesAttackTimeout(p)) w.ai.tasks[index].elapsed = 1801
    if (p.state === 33) {
      if (
        !unsignedAttackField(p.substate, 255) ||
        (p.substate === 2 && !unsignedAttackField(p.animationMode, 255))
      ) {
        settled = false
        continue
      }
      if (p.substate === 3 || (p.substate === 2 && p.animationMode > 4)) {
        settled = false
        releaseAttackPerson(w, index, u, p)
        continue
      }
    }
    if (p.speed !== 0) settled = false
    if (rules.personStateFlags[p.state] & 8 || p.state === 25 || p.state === 29) continue
    if (
      (p.state !== 10 && p.state !== 33) ||
      !unsignedAttackField(p.immediateCommand, maximumOrder) ||
      (!p.immediateCommand &&
        (!unsignedAttackField(p.commandCursor, 255) ||
          !Array.isArray(p.commands) ||
          !unsignedAttackField(p.commands[p.commandCursor], maximumOrder)))
    ) {
      settled = false
      continue
    }
    // Raw immediate priority is preserved: a shadowed queue is never consumed.
    const order = currentPersonOrder(w.buildingOrders, p)
    if (
      !order ||
      !unsignedAttackField(order.model, 255) ||
      !unsignedAttackField(order.flags, 255) ||
      order.flags & 1 ||
      ![17, 31, 32].includes(order.model)
    )
      settled = false
  }
  return settled
}

function computerAttackHasOrder(
  w: World,
  index: number,
  model: number,
  target: number,
  except?: Unit
) {
  const units = computerAttackUnits(w, index)
  return (
    units.length > 0 &&
    units.every(u => {
      if (u === except) return true
      const p = registeredAttackPerson(w, u) ?? u.native ?? u.fight?.motion
      const order = p && currentPersonOrder(w.buildingOrders, p)
      return order?.model === model && order.a === target
    })
  )
}

function computerAttackTargetsRemain(w: World, tribe: number, target: number) {
  // Phase16 calls 0x4f5950 with radius7 and independent maximum10 lists,
  // using native cell order and owner flags, including transient fight owners.
  const world = computerResponseWorld(w, tribe),
    targets = collectDefenseTargets(
      tribe,
      world.alliances,
      target,
      cell => world.cells.get(cell) ?? []
    )
  return targets.people.length > 0 || targets.buildings.length > 0
}

// The 0x5d5500 table in 0x4e59a0 matches the school switch in 0x4c8490.
const schoolPreference: Readonly<Record<number, number>> = { 5: 6, 6: 5, 7: 7, 8: 8 }

function missionTrainingSchools(level: number, tribe: number) {
  // Keep the 0x5d5508 order when more than one school qualifies for the draw.
  if (tribe === 2 && level === 16) return [5, 6, 7, 8]
  if (tribe === 2 && (level === 6 || level === 7)) return [5, 7]
  return [7]
}

function produceMissionTraining(w: World, tribe: number) {
  if (w.ai.tasks.every(task => task.flags & 1)) return false
  if (!(w.ai.states & (1 << 6))) return false
  const population = campaignPersonCount(w, tribe),
    eligible = missionTrainingSchools(w.outcome.level, tribe)
      .map(building => ({
        building,
        model: rules.buildingTrainedModel[building],
        target: computerTrainingBuilding(w, building, tribe),
      }))
      .filter(
        candidate =>
          candidate.target &&
          Math.trunc((w.ai.attributes[schoolPreference[candidate.building]] * population) / 100) >
            campaignPersonCount(w, tribe, candidate.model)
      )
  if (!eligible.length) return false
  const { model, building, target } = eligible[random(w) % eligible.length]
  const selection = computerSelectionWorld(w, tribe),
    available = availableTrainingPeople(selection.world),
    capacity = rules.buildingCapacity[building]
  // Original 0x4e59a0 requires capacity, including equality. Later-mission
  // adapters outside the bounded mission and tribe paths below retain their gate.
  if (
    (w.outcome.level >= 1 && w.outcome.level <= 3) ||
    w.outcome.level === 6 ||
    (w.outcome.level === 7 && tribe === 2) ||
    w.outcome.level === 12 ||
    w.outcome.level === 16 ||
    w.outcome.level === 17
      ? !hasComputerTrainingCapacity(available, capacity)
      : available >= capacity
  )
    return false
  return requestTraining(w.ai, 0, model, available, candidate =>
    candidate === building ? target : 0
  )
}

// The ordinary 0x4e5580 producer reaches training buildings before housing.
function produceMissionBuilding(w: World, tribe: number) {
  const missionThreeOrigin = w.outcome.level === 3 && tribe === 2,
    missionFourTower = w.outcome.level === 4 && tribe === 3,
    missionEightHousing = w.outcome.level === 8 && tribe === 1,
    missionElevenHousing = w.outcome.level === 11 && tribe === 3,
    missionTwelveHousing = w.outcome.level === 12 && tribe === 3,
    missionThirteenHousing = w.outcome.level === 13 && (tribe === 2 || tribe === 3),
    missionFourteenHousing = w.outcome.level === 14 && tribe === 3,
    missionEighteenHousing = w.outcome.level === 18 && tribe === 2,
    missionTowerHousing =
      missionThirteenHousing || missionFourteenHousing || missionEighteenHousing,
    team = campaignTeam(w, tribe),
    has = (model: number) =>
      w.buildings.some(
        building => building.team === team && building.hp > 0 && buildingModel(building) === model
      ) ||
      w.ai.tasks.some(
        task => task.flags & 1 && task.type === 0 && task.requested === model && task.phase < 3
      ),
    base = w.buildings.find(
      building => building.team === team && building.hp > 0 && buildingModel(building) === 4
    ),
    housing = w.buildings
      .filter(building => building.team === team && building.hp > 0)
      .reduce((sum, building) => {
        const model = buildingModel(building)
        const counts =
          !([2, 8, 11].includes(w.outcome.level) || missionTwelveHousing || missionTowerHousing) ||
          building.preparation ||
          building.progress === 1
        return (
          sum + (counts && rules.buildingFlags[model] & 0x20 ? rules.buildingCapacity[model] : 0)
        )
      }, 0)
  if (
    (![2, 3, 6, 11, 12, 23].includes(w.outcome.level) &&
      !missionFourTower &&
      !missionEightHousing &&
      !missionTowerHousing &&
      !(w.outcome.level === 7 && tribe === 2)) ||
    !(w.ai.states & 1) ||
    w.ai.tasks.filter(task => task.flags & 1 && task.type === 0).length >= w.ai.attributes[9]
  )
    return false
  const selection = computerSelectionWorld(
    w,
    tribe,
    missionElevenHousing || missionTwelveHousing || missionTowerHousing
  )
  const available =
    w.outcome.level === 2 ||
    missionFourTower ||
    missionEightHousing ||
    missionElevenHousing ||
    missionTwelveHousing ||
    missionTowerHousing
      ? selection.world.people.filter(
          person => rules.personStateFlags[person.state] & 8 && !person.busy && person.model !== 7
        ).length
      : availableTrainingPeople(selection.world)
  if (available < 2) return false
  const shaman = w.units.find(unit => unit.team === team && isShaman(unit) && unit.hp > 0),
    // 0x4e5580 captures the loaded origin before an ordinary base is established.
    position =
      (missionThreeOrigin ||
        ((w.outcome.level === 2 || missionFourTower) && tribe === 3) ||
        missionEightHousing ||
        missionTwelveHousing ||
        missionTowerHousing) &&
      w.ai.constructionBase === undefined
        ? nativePosition(
            w,
            campaignPosition(
              w,
              missionThirteenHousing || missionEighteenHousing
                ? tribe === 2
                  ? 'yellow'
                  : 'green'
                : missionThreeOrigin
                  ? 'yellow'
                  : missionEightHousing
                    ? 'red'
                    : 'green'
            )
          )
        : shaman && nativePosition(w, shaman),
    origin =
      (missionThreeOrigin ||
        w.outcome.level === 2 ||
        missionFourTower ||
        missionEightHousing ||
        missionElevenHousing ||
        missionTwelveHousing ||
        missionTowerHousing) &&
      w.ai.constructionBase !== undefined
        ? w.ai.constructionBase
        : (missionThreeOrigin ||
              w.outcome.level === 2 ||
              missionFourTower ||
              missionEightHousing ||
              w.outcome.level === 12 ||
              missionTowerHousing) &&
            position
          ? ((position.x >>> 8) & 254) | (position.y & 0xfe00)
          : base
            ? ((buildingPose(base).anchorX >>> 8) & 254) | (buildingPose(base).anchorY & 0xfe00)
            : position
              ? ((position.x >>> 8) & 254) | (position.y & 0xfe00)
              : 0
  if (missionEightHousing) {
    // 0x4e5580 attempts the ordinary Tower before falling through to housing.
    const pendingTower = w.ai.tasks.some(
      task => task.flags & 1 && task.type === 0 && task.requested === 4
    )
    if (
      !(w.ai.flags & 0x400) &&
      (!has(4) || (w.ai.constructionBase === undefined && !pendingTower)) &&
      requestConstruction(w.ai, 4, origin)
    )
      return true
    return housing < w.ai.attributes[10] && requestConstruction(w.ai, 1, origin)
  }
  if (missionFourTower) {
    // 0x4e5580's Tower prefix only. Its later school/housing branches remain
    // unbound here; this is not a native one-shot latch or a ban on rebuilding.
    if (w.ai.flags & 0x400) return false
    const pendingTower = w.ai.tasks.some(
      task => task.flags & 1 && task.type === 0 && task.requested === 4
    )
    return (
      (!has(4) || (w.ai.constructionBase === undefined && !pendingTower)) &&
      requestConstruction(w.ai, 4, origin)
    )
  }
  if (
    !origin &&
    !missionThreeOrigin &&
    !(
      (missionElevenHousing || missionTwelveHousing || missionTowerHousing) &&
      w.ai.constructionBase !== undefined
    )
  )
    return false
  if (missionTowerHousing) {
    // These authored tribes have zero school targets. M18 Yellow requests its
    // Boat House before housing; vehicle production and later attacks stay separate.
    const pendingTower = w.ai.tasks.some(
      task => task.flags & 1 && task.type === 0 && task.requested === 4
    )
    const model =
      !(w.ai.flags & 0x400) && (!has(4) || (w.ai.constructionBase === undefined && !pendingTower))
        ? 4
        : missionEighteenHousing && !has(13) && w.ai.attributes[35]
          ? 13
          : housing < w.ai.attributes[10]
            ? 1
            : 0
    return !!model && requestConstruction(w.ai, model, origin)
  }
  if (w.outcome.level === 2) {
    // The authored outpost is not the construction base. Native 0x461d70 starts
    // without a base; the first ordinary Tower plan establishes it in phase 3.
    const model =
      !(w.ai.flags & 0x400) && (w.ai.constructionBase === undefined || !has(4))
        ? 4
        : housing < w.ai.attributes[10]
          ? 1
          : 0
    return !!model && requestConstruction(w.ai, model, origin)
  }
  // Mission 12 retains its bounded first-Tower path outside Matak housing.
  if (w.outcome.level === 12 && w.ai.flags & mission12TowerRequested) {
    // Matak's authored Temple already satisfies its only school target. Bind
    // the recurrent housing tail, not replacement schools or the other tribes.
    return (
      missionTwelveHousing &&
      has(5) &&
      w.ai.attributes[2] <= 1 &&
      housing < w.ai.attributes[10] &&
      requestConstruction(w.ai, 1, origin)
    )
  }
  if (
    w.outcome.level === 11 &&
    ((!base && !!(w.ai.flags & mission11TowerRequested)) || (base && tribe !== 3))
  )
    return false
  // ponytail: one school of each kind is enough for the currently integrated specialist paths;
  // use native attribute target counts when later missions need multiple schools.
  const model = !base
    ? 4
    : w.outcome.level === 23
      ? tribe === 2 && !has(13) && w.ai.attributes[35]
        ? 13
        : housing < w.ai.attributes[10]
          ? 1
          : 0
      : w.outcome.level === 12
        ? 4
        : w.outcome.level === 11
          ? housing < w.ai.attributes[10]
            ? 1
            : 0 // Matak housing follows the native target; school production remains separate.
          : !has(7) && w.ai.attributes[3]
            ? 7
            : tribe === 2 && !has(5) && w.ai.attributes[2]
              ? 5
              : housing < w.ai.attributes[10]
                ? 1
                : 0
  if (!model || !requestConstruction(w.ai, model, origin)) return false
  // Mission 11's ordinary Tower replacement remains outside the housing slice.
  if (w.outcome.level === 11 && model === 4)
    w.ai.flags = (w.ai.flags | mission11TowerRequested) >>> 0
  else if (w.outcome.level === 12) w.ai.flags = (w.ai.flags | mission12TowerRequested) >>> 0
  return true
}

function stepComputerConstruction(w: World, tribe: number, index: number) {
  const task = w.ai.tasks[index],
    team = campaignTeam(w, tribe),
    cleanup = (removePlan = false) => {
      for (const id of task.members) {
        const unit = w.units.find(unit => unit.id === id)
        if (unit?.native?.state === 14) changeLivePersonState(w, unit, 10)
      }
      if (removePlan)
        w.buildings = w.buildings.filter(
          building => building.id !== task.entity || !building.preparation
        )
      releaseSelection(w.ai, index)
      task.flags &= ~3
      task.members.length = 0
    }
  if (![1, 4, 5, 7, 13].includes(task.requested))
    throw new Error(`Unbound computer construction ${task.requested}`)
  if (task.phase === 0) {
    if (w.outcome.level === 11 && tribe === 3 && task.requested === 1) {
      const towerReady = w.buildings.some(
          building =>
            building.team === team &&
            building.hp > 0 &&
            buildingModel(building) === 4 &&
            building.progress === 1
        ),
        towerPending =
          w.buildings.some(
            building =>
              building.team === team &&
              building.hp > 0 &&
              buildingModel(building) === 4 &&
              building.progress !== 1
          ) ||
          w.ai.tasks.some(
            candidate =>
              candidate !== task &&
              !!(candidate.flags & 1) &&
              candidate.type === 0 &&
              candidate.requested === 4
          )
      // ponytail: wait only while the slower browser tower is genuinely pending;
      // if it is lost, continue the native request from its captured origin.
      if (!towerReady && towerPending) return
    }
    task.target =
      task.requested === 4 && !task.extra && w.ai.flags & 0x20 ? w.ai.coordinateLatch : task.origin
    task.elapsed = 0
    task.remaining = 2000
    task.mode = w.ai.attributes[30] ? random(w) & 3 : 1
    task.fallback = random(w) & 3
    task.phase = 2
  }
  if (task.phase === 2) {
    let checkSite: ReturnType<typeof prepareBuildingSiteCheck> | undefined
    for (let scanned = 0; scanned < 40 && task.elapsed < task.remaining; scanned++) {
      const cell = spiralCell(task.target, task.elapsed++, task.mode),
        point = nativeCellPoint(cell),
        pose = {
          object: rules.buildingObjects[task.requested],
          angle: task.fallback * 512,
          anchorX: (cell & 254) << 8,
          anchorY: cell & 0xfe00,
        },
        footprintCells = buildingFootprintCells(pose)
      checkSite ??= prepareBuildingSiteCheck(w, team)
      if (!checkSite(pose, task.requested).valid) continue
      // Selection/pathfinding may mutate the world even when rejecting a site.
      checkSite = undefined
      // Keep shape evaluation/throws before site synchronization, but allocate the
      // wild-unit membership Set only for sites that can reach that veto.
      const footprint = new Set(footprintCells)
      // ponytail: wild units lack native wandering; remove this veto when their movement is live.
      if (
        w.units.some(unit => {
          const p = nativePosition(w, unit)
          return (
            unit.team === 'wild' &&
            unit.hp > 0 &&
            unit.inside === null &&
            !unit.lift &&
            footprint.has(nativeCellIndex(((p.x >>> 8) & 254) | (p.y & 0xfe00)))
          )
        })
      )
        continue
      const selection = computerSelectionWorld(w, tribe),
        [worker] = selectComputerPeople(selection.world, 2, 2, -1, 1, cell, 0, 1),
        unit = w.units.find(unit => unit.id === worker)
      if (!unit || !findPath(w, unit, point).length) continue
      const building = addBuilding(
        w,
        team,
        task.requested === 1
          ? 'hut'
          : task.requested === 13
            ? 'boatHouse'
            : task.requested === 5
              ? 'temple'
              : task.requested === 7
                ? 'camp'
                : 'tower',
        point,
        false,
        {
          angle: (task.fallback * Math.PI) / 2,
          plan: true,
        }
      )
      building.builders = Array(rules.buildingMaxWorkers[task.requested]).fill(0)
      task.target = cell
      task.entity = building.id
      task.retries = 0
      task.phase =
        ([2, 3, 4].includes(w.outcome.level) ||
          (w.outcome.level === 13 && (tribe === 2 || tribe === 3)) ||
          (w.outcome.level === 14 && tribe === 3) ||
          (w.outcome.level === 18 && tribe === 2)) &&
        task.requested === 4
          ? 3
          : 4
      return
    }
    if (task.elapsed >= task.remaining) cleanup()
    return
  }
  if (
    task.phase === 3 &&
    ([2, 3, 4].includes(w.outcome.level) ||
      (w.outcome.level === 13 && (tribe === 2 || tribe === 3)) ||
      (w.outcome.level === 14 && tribe === 3) ||
      (w.outcome.level === 18 && tribe === 2))
  ) {
    const building = w.buildings.find(b => b.id === task.entity && b.hp > 0)
    if (!task.extra && w.ai.constructionBase === undefined && building) {
      const outside = buildingOutsidePoint(buildingPose(building))
      w.ai.constructionBase = ((outside.x >>> 8) & 254) | (outside.y & 0xfe00)
      w.ai.constructionRadius = 0
    }
    task.phase = 4
    return
  }
  if (task.phase === 4) {
    if (acquireSelection(w.ai, index)) task.phase = 5
    return
  }
  if (task.phase === 5) {
    const building = w.buildings.find(building => building.id === task.entity && building.hp > 0),
      selection = computerSelectionWorld(w, tribe),
      ids = selectComputerPeople(selection.world, 2, 2, -1, 1, task.target, 0, 2)
    if (!building) {
      cleanup(true)
      return
    }
    if (!ids.length) {
      if (task.retries) {
        releaseSelection(w.ai, index)
        task.phase = 8
      } else cleanup(true)
      return
    }
    for (const id of ids) {
      const unit = w.units.find(unit => unit.id === id)!,
        source = selection.sources.get(id)
      if (source) source.flags3 = selection.world.units.get(id)!.flags3
      unit.native ??= createLivePerson(w, unit)
      registerLivePerson(w, unit.native)
      changeLivePersonState(w, unit, 14)
    }
    task.members = ids
    task.phase = 6
    w.ai.commandDelay = 20
    return
  }
  if (task.phase === 6) {
    task.phase = 7
    return
  }
  if (task.phase === 7) {
    const building = w.buildings.find(building => building.id === task.entity && building.hp > 0),
      units = task.members.flatMap(id => {
        const unit = w.units.find(unit => unit.id === id && unit.hp > 0)
        return unit ? [unit] : []
      }),
      order = emptyPersonOrder()
    if (!building || !units.length) {
      cleanup(true)
      return
    }
    writePersonOrder(order, 6, building.id, task.target, 0)
    const issued = appendLiveOrders(w, units, order, true)
    if (!issued.accepted || issued.count !== units.length) {
      cleanup(true)
      return
    }
    for (const unit of units)
      if (startLiveConstructionOrder(w, unit)) route(w, unit, entrance(w, building), true)
    releaseSelection(w.ai, index)
    task.phase = 8
    task.retries = 0
    return
  }
  if (task.phase === 8) {
    const building = w.buildings.find(building => building.id === task.entity && building.hp > 0)
    if (!building || building.progress === 1) cleanup()
    else if ((building.builders?.filter(Boolean).length ?? 0) < 2) {
      if (task.retries < 16) task.retries++
      else task.phase = 4
    }
  }
}

function scanComputerMarkerOrders(
  w: World,
  tribe: number,
  marker: number,
  secondary: number,
  visit?: (u: Unit, p: LivePerson) => void
) {
  const level = missionData(w.outcome.level).level
  const team = campaignTeam(w, tribe),
    primary = level.markers[marker],
    alternate = secondary === -1 ? -1 : level.markers[secondary],
    matches = (a: number, b: number) => b !== -1 && (a & 0xfefe) === (b & 0xfefe)
  if (primary === undefined || (secondary !== -1 && alternate === undefined))
    throw new RangeError('Invalid computer marker route')
  let count = 0
  for (const u of w.units) {
    if (u.team !== team || u.hp <= 0) continue
    const p = unitAnimationSource(u) ?? u.native
    if (!p || ![10, 33].includes(p.state)) continue
    const active = currentPersonOrder(w.buildingOrders, p)
    if (!active || active.flags & 1 || ![11, 25].includes(active.model)) continue
    const id = p.commands[p.commandCursor],
      queued = id ? w.buildingOrders.records[id] : undefined,
      flags = queued ? (rules.personCommands[queued.model]?.flags ?? 0) : 0
    if (!queued) continue
    const position = flags & 0x800 ? queued.a : ((queued.a >>> 8) & 254) | (queued.b & 0xfe00)
    if (
      flags & 0x800
        ? matches(position, primary)
        : flags & 1 && (matches(position, primary) || matches(position, alternate))
    ) {
      count++
      visit?.(u, p)
    }
  }
  return count
}

export function computerMarkerOrderCount(
  w: World,
  tribe: number,
  marker: number,
  secondary: number
) {
  return scanComputerMarkerOrders(w, tribe, marker, secondary)
}

// 0x492090 / 0x4f3720: marker-entry arguments identify guards, not entries to erase.
export function recallComputerMarkerGuards(w: World, tribe: number, indices: number[]) {
  const team = campaignTeam(w, tribe)
  if (team === 'wild') throw new RangeError('Invalid computer tribe')
  // 0x4f6020: a chosen construction base overrides the stored tribe origin.
  const origin = nativePosition(w, campaignPosition(w, team)),
    cell = w.ai.constructionBase ?? ((origin.x >>> 8) & 254) | (origin.y & 0xfe00),
    point = { x: (cell & 254) << 8, y: cell & 0xfe00 }
  for (const index of indices) {
    if (index === -1) continue
    const entry = w.ai.markerEntries[index]
    if (!entry) throw new RangeError('Invalid computer marker entry')
    if (entry.marker === -1) continue
    scanComputerMarkerOrders(w, tribe, entry.marker, entry.secondary, (u, p) => {
      // 0x43b2a0 allocates before touching the guard, then replaces all orders.
      const id = allocatePersonOrder(w.buildingOrders)
      if (!id) return
      prepareMovementOrder(w.buildingOrders.records[id], point, 0, w.land, buildingId =>
        buildingOutsidePoint(buildingPose(w.buildings.find(b => b.id === buildingId)!))
      )
      p.flags2 = (p.flags2 | 0x10) >>> 0
      p.commandCursor = 0
      const effects = orderEffects(w)
      for (let slot = 0; slot < 8; slot++)
        if (p.commands[slot]) removePersonOrder(w.buildingOrders, p, slot, effects)
      if (p.immediateCommand) removePersonOrder(w.buildingOrders, p, -1, effects)
      p.flags2 = (p.flags2 & ~0x8000000) >>> 0
      p.flags3 = (p.flags3 & ~0x200) >>> 0
      attachPersonOrder(w.buildingOrders, p, id, 0, effects)
      adoptLiveOrders(w, u, p)
    })
  }
}

function allocateComputerSpell(w: World, u: Unit, model: number, cell: number) {
  const spell = SPELLS.find(s => s.model === model)
  if (!spell) throw new Error(`Unimplemented computer spell effect ${model}`)
  clearLivePath(w, u)
  beginCast(w, u, spell.id, nativeCellPoint(cell))
}

// 0x4cc7d7: the marker branch uses the tribe Shaman and ONLY spell byte zero.
// It does not share phase 6's first-permitted selector or positional target scan.
function castAttackMarkerSpell(w: World, tribe: number, task: ComputerTask, home: number) {
  const shaman = w.units.find(u => u.team === campaignTeam(w, tribe) && isShaman(u) && u.hp > 0)
  if (!shaman) return 'absent' as const
  const person = combatPerson(shaman),
    casting = w.castingTribes[tribe],
    caster = {
      ...spellCaster(w, shaman),
      ...person,
      landIndex: person.vehicle,
      casting,
      playerType: w.manaTribes[tribe].playerType,
    },
    stock = w.manaWorld.spells[tribe],
    spells = task.spells ?? [],
    model = spells[0] ?? 0
  if (shaman.casting) caster.flags4 |= 0x400
  if (model >= 2 && model <= 17) {
    if (!canShamanCast(casting, caster.playerType, caster) || (task.attackVisits ?? 0) & 7)
      return 'pending' as const
    const payment = spellPaymentType(w.manaWorld.gameFlags, casting.flags, stock, model)
    if (payment !== 3 && w.manaTribes[tribe].mana < rules.spellCharging[model].cost) spells[0] = 0
    else {
      const target = missionData(w.outcome.level).level.markers[task.spellMarker!]
      if (target === undefined) throw new Error('Invalid attack spell marker')
      if (!computerSpellInRange(w.manaWorld.gameFlags, casting.flags, caster, target, model)) {
        if (rules.personStateFlags[person.state] & 8) spells[0] = 0
        return 'pending' as const
      }
      if (computerSpellAllowed(casting, w.ai.flags, w.manaWorld.gameFlags, model))
        allocateComputerSpell(w, shaman, model, target)
      spells[0] = 0
    }
  }
  // Cleared slots are not compacted. Success/refusal observes byte zero again
  // immediately, then retains the Shaman only while some remaining spell is affordable.
  const costs = spells
    .filter(remainingModel => remainingModel && remainingModel !== 6 && remainingModel !== 19)
    .map(remainingModel =>
      spellPaymentType(w.manaWorld.gameFlags, casting.flags, stock, remainingModel) === 3
        ? 0
        : rules.spellCharging[remainingModel].cost
    )
  if (!costs.length || w.manaTribes[tribe].mana < Math.min(...costs)) {
    const owner = defensePerson(shaman)
    if (!owner || w.objectCells.objects.get(shaman.id) !== owner)
      throw new Error('Unregistered attack marker Shaman owner')
    // 0x43b2a0 replaces the queue without running a state initializer. Allocation
    // failure leaves that queue intact, but the caller still clears assignment.
    const id = allocatePersonOrder(w.buildingOrders)
    if (id) {
      prepareMovementOrder(
        w.buildingOrders.records[id],
        { x: (home & 254) << 8, y: home & 0xfe00 },
        0,
        w.land,
        buildingId =>
          buildingOutsidePoint(buildingPose(w.buildings.find(b => b.id === buildingId)!))
      )
      owner.flags2 = (owner.flags2 | 0x10) >>> 0
      owner.commandCursor = 0
      for (let slot = 0; slot < 8; slot++)
        if (owner.commands[slot]) removePersonOrder(w.buildingOrders, owner, slot, orderEffects(w))
      if (owner.immediateCommand) removePersonOrder(w.buildingOrders, owner, -1, orderEffects(w))
      owner.flags2 = (owner.flags2 & ~0x8000000) >>> 0
      owner.flags3 = (owner.flags3 & ~0x200) >>> 0
      attachPersonOrder(w.buildingOrders, owner, id, 0, orderEffects(w))
      adoptLiveOrders(w, shaman, owner)
    }
    assignDefensePerson(shaman, owner, 0)
  }
  return 'finished' as const
}

function castAttackTaskSpell(
  w: World,
  tribe: number,
  task: ComputerTask,
  home: number,
  shaman: Unit,
  owner: LivePerson
) {
  const combat = task.phase === 16,
    position = nativePosition(w, shaman),
    shamanCell = ((position.x >>> 8) & 254) | (position.y & 0xfe00)
  // 0x4ce8c0..93e approaches the entry cell before checking the slots.
  if (combat && rules.personStateFlags[owner.state] & 8 && !cellsNear(task.target, shamanCell, 5))
    returnLivePerson(w, shaman, { x: (task.target & 254) << 8, y: task.target & 0xfe00 }, owner)
  // 0x4d1549 precedes casting. beginCast can replace combat state with 22
  // before the settlement pass visits this member again.
  if (!combat && forcesAttackTimeout(owner)) task.elapsed = 1801
  const person = combatPerson(shaman),
    casting = w.castingTribes[tribe],
    caster = {
      ...spellCaster(w, shaman),
      ...person,
      landIndex: person.vehicle,
      casting,
      playerType: w.manaTribes[tribe].playerType,
    }
  if (shaman.casting) caster.flags4 |= 0x400
  let model = 0
  for (const candidate of task.spells ?? []) {
    if (!candidate || candidate === 6 || candidate === 19) continue
    if (computerSpellAllowed(casting, w.ai.flags, w.manaWorld.gameFlags, candidate)) {
      model = candidate
      break
    }
  }
  if (!model) {
    // 0x4cea71: no permitted spell at entry. Allocate before replacing
    // the queue, then release the Shaman even if the order pool was full.
    if (combat) {
      returnLivePerson(w, shaman, { x: (home & 254) << 8, y: home & 0xfe00 }, owner)
      // +7f bit zero was already clear on entry. Preserve unknown bytes.
      owner.computerAssignment = 0
      owner.flags3 = (owner.flags3 & ~0x2000) >>> 0
      task.members = task.members.filter(id => id !== shaman.id)
    }
    return null
  }
  const stock = w.manaWorld.spells[tribe],
    payment = spellPaymentType(w.manaWorld.gameFlags, casting.flags, stock, model)
  // 0x4ce98f consumes an unaffordable slot before readiness and cadence.
  // Staging retains it for a later visit.
  if (payment !== 3 && w.manaTribes[tribe].mana < rules.spellCharging[model].cost)
    return combat ? model : null
  if (!canShamanCast(casting, caster.playerType, caster)) return null
  // 0x4d164c checks the incremented visit count before range and targeting.
  if ((task.attackVisits ?? 0) & 3) return null
  const center = person.state === 25 || person.state === 29 ? shamanCell : task.target & 65535
  if (!computerSpellInRange(w.manaWorld.gameFlags, casting.flags, caster, center, model))
    return null
  const target = chooseSpellTarget(computerSpellWorld(w, tribe), model, center, null)
  if (!target.accepted) return null
  // 0x4cea39 checks the chosen cell again. A miss redirects the raid
  // without spending the spell or clearing its slot.
  if (
    combat &&
    !computerSpellInRange(w.manaWorld.gameFlags, casting.flags, caster, target.cell, model)
  ) {
    task.target = target.cell
    return null
  }
  allocateComputerSpell(w, shaman, model, target.cell)
  return model
}

const defensePerson = (u: Unit) =>
  u.builder?.person ?? u.flight ?? u.fight?.motion ?? u.native ?? u.entry?.person

// Native cell chains retain their order; the existing browser-only objects
// retain world-list order until their ordinary native record is materialized.
function computerResponseWorld(w: World, tribe: number) {
  const cells = new Map<number, DefenseObject[]>()
  const add = (p: DefenseObject) => {
    const cell = ((p.x >>> 8) & 254) | (p.y & 0xfe00),
      row = cells.get(cell) ?? []
    row.push(p)
    cells.set(cell, row)
  }
  for (const u of w.units) {
    if (u.hp <= 0 || u.inside !== null) continue
    const source = defensePerson(u)
    if (source && w.objectCells.objects.get(u.id) === source && !(source.flags2 & 0x20000)) continue
    const person = combatPerson(u)
    add({
      ...person,
      x: source?.x ?? person.x,
      y: source?.y ?? person.y,
      assignment: source?.assignment ?? 0,
    })
  }
  for (const b of w.buildings) {
    if (b.hp <= 0 || b.preparation) continue
    const p = buildingPosition(buildingPose(b))
    add({
      ...p,
      id: b.id,
      class: 2,
      model: buildingModel(b),
      state: b.progress === 1 ? 2 : 1,
      tribe: tribeForTeam(b.team),
      flags2: 0,
      flags4: 0,
      assignment: 0,
      disguise: 0,
    })
  }
  for (const [cell, row] of cells) {
    const indexed = [...objectsInCell(w.objectCells, cell)].flatMap(p => {
      const object = row.find(candidate => candidate.id === p.id)
      return object ? [object] : []
    })
    cells.set(cell, [...indexed, ...row.filter(p => !indexed.includes(p))])
  }
  return {
    tribe,
    alliances: w.outcome.alliances[tribe],
    cells,
    terrainFlags: (cell: number) => w.land.flags[nativeCellIndex(cell)],
  }
}

function requestComputerDefense(w: World, tribe: number, entity: number, cell: number) {
  return requestDefenseTask(
    w.ai,
    w.ai.states,
    w.ai.attributes[15],
    entity,
    cell,
    () =>
      summarizeSpellEnemies(computerResponseWorld(w, tribe), cell, 4, {
        preachers: campaignPersonCount(w, tribe, 4),
        firewarriors: campaignPersonCount(w, tribe, 6),
        braves: campaignPersonCount(w, tribe, 2),
        // Complete CPSCR012 assigns attribute46=1 once; no auto-training leaf.
        autoTrain: false,
        queuedPreachers: () => {
          throw new Error('Unreachable Mission3 defense training query')
        },
        request: () => {
          throw new Error('Unreachable Mission3 defense training request')
        },
      }),
    id => id
  )
}

function assignDefensePerson(u: Unit, p: LivePerson, owner: number) {
  u.nativeFlags7f = (u.nativeFlags7f ?? 0) & 254
  p.computerAssignment = owner & 255
  if (!owner) p.flags3 = (p.flags3 & ~0x2000) >>> 0
}

// 0x4cb7b9..0x4cb807: recruitment completion stamps every state-14 person in
// the tribe list with +af = task index + 1 through 0x4f2440, so other selectors
// (computerSelectionWorld treats +af as busy) cannot take a staged raid member.
// The conditional flags3 0x2000 stamp from task byte +0x31 is not ported.
// 0x4f2520 later clears every person still owned by that index.
function publishAttackAssignment(w: World, tribe: number, index: number, assign: boolean) {
  const team = campaignTeam(w, tribe),
    owner = (index + 1) & 255
  for (const u of w.units) {
    const p = u.team === team ? (unitAnimationSource(u) ?? u.native) : null
    if (!p || (assign ? p.state !== 14 : p.computerAssignment !== owner)) continue
    if (Object.hasOwn(u, 'nativeFlags7f')) u.nativeFlags7f! &= 254
    p.computerAssignment = assign ? owner : 0
    if (!assign) p.flags3 = (p.flags3 & ~0x2000) >>> 0
  }
}

//0x43b540 allocates before clearing, and does not restart the current state.
function retargetDefensePerson(w: World, u: Unit, p: LivePerson, cell: number) {
  const id = allocatePersonOrder(w.buildingOrders)
  if (!id) return false
  prepareCellOrder(w.buildingOrders.records[id], { a: cell, b: 0x0404 }, 0, w.land.categories, 19)
  p.flags2 = (p.flags2 | 0x10) >>> 0
  clearPersonOrders(w.buildingOrders, p, orderEffects(w))
  attachPersonOrder(w.buildingOrders, p, id, p.commandCursor, orderEffects(w))
  adoptLiveOrders(w, u, p)
  return true
}

function stepComputerDefense(w: World, tribe: number, index: number) {
  const task = w.ai.tasks[index],
    team = campaignTeam(w, tribe)
  const owned = () =>
    w.units.flatMap(u => {
      const p = defensePerson(u)
      return u.team === team && p ? [{ u, p }] : []
    })
  const members = () => owned().filter(({ p }) => p.computerAssignment === index + 1)
  stepDefenseTask(w.ai, index, {
    targetAlive: () =>
      w.units.some(u => u.id === task.entity && u.hp > 0) ||
      w.buildings.some(b => b.id === task.entity && b.hp > 0),
    cast: center => {
      if (
        !w.ai.attributes[32] ||
        w.manaTribes[tribe].mana <= ((rules.spellCharging[2].cost + 50000) | 0)
      )
        return
      const u = w.units.find(
        candidate => candidate.team === team && isShaman(candidate) && candidate.hp > 0
      )
      if (!u) return
      const person = combatPerson(u),
        source = defensePerson(u),
        baseCaster = spellCaster(w, u),
        casting = w.castingTribes[tribe],
        caster = {
          ...baseCaster,
          ...person,
          //0x4f3040/0x4c2e30 read the same active person, including fight/flight.
          x: source?.x ?? person.x,
          y: source?.y ?? person.y,
          height: source?.h ?? baseCaster.height,
          flags4: person.flags4 | (u.casting ? 0x400 : 0),
        }
      if (
        !canShamanCast(casting, w.manaTribes[tribe].playerType, caster) ||
        !computerSpellInRange(w.manaWorld.gameFlags, casting.flags, caster, center, 2) ||
        !computerSpellAllowed(casting, w.ai.flags, w.manaWorld.gameFlags, 2)
      )
        return
      allocateComputerSpell(w, u, 2, center)
    },
    select: (model, count, center) => {
      const selection = computerSelectionWorld(w, tribe, true),
        ids = selectComputerPeople(selection.world, model, model, -1, 1, center, 0x47, count)
      for (const id of ids) {
        const u = w.units.find(candidate => candidate.id === id)!
        const p = selection.sources.get(id) ?? defensePerson(u) ?? createLivePerson(w, u)
        p.flags3 = selection.world.units.get(id)!.flags3
        if (!(p.flags2 & 0x100000)) {
          u.native = p
          registerLivePerson(w, p)
          changeLivePersonState(w, u, 14)
        }
        assignDefensePerson(u, p, index + 1)
      }
      return ids.length
    },
    dispatch: center => {
      const group = { records: Array.from({ length: 8 }, emptyPersonOrder), count: 0, cursor: 0 }
      const commit = (models: [number, number, number]) =>
        commitPersonOrders(
          w.buildingOrders,
          group,
          owned().map(({ p }) => p),
          models,
          {
            ...orderEffects(w),
            prepare: (order, model, a, b, flags = 0) => {
              if (model === 19) prepareCellOrder(order, { a, b }, flags, w.land.categories, 19)
              else if (model === 3)
                prepareMovementOrder(order, { x: a, y: b }, flags, w.land, id =>
                  buildingOutsidePoint(
                    buildingPose(w.buildings.find(building => building.id === id)!)
                  )
                )
              else throw new Error('Unexpected defense command')
            },
          }
        )
      // The standability helper's adjusted scratch point is deliberately unused.
      if (standableConvertTarget(center, w.land) !== null) {
        queuePersonOrder(group, 3, 0, center)
        commit([4, -1, -1])
        for (const { u, p } of owned())
          if (p.state === 14 && p.model === 4) finishComputerPerson(w, u, p, false)
      }
      queuePersonOrder(group, 19, 0x0808, center)
      releaseSelection(w.ai, index)
      commit([-1, -1, -1])
      for (const { u, p } of owned()) if (p.state === 14) finishComputerPerson(w, u, p, false)
    },
    monitor: current => {
      const { defense } = current as ComputerTask & {
          defense: NonNullable<ComputerTask['defense']>
        },
        world = computerResponseWorld(w, tribe),
        targets = collectDefenseTargets(
          tribe,
          world.alliances,
          defense.center,
          cell => world.cells.get(cell) ?? []
        )
      let count = 0
      for (const { u, p } of members()) {
        if (u.hp <= 0 || p.flags2 & 1) continue
        if (defense.recenter && [25, 29].includes(p.state)) {
          defense.recenter = false
          defense.center = ((p.x >>> 8) & 254) | (p.y & 0xfe00)
          for (const member of members())
            retargetDefensePerson(w, member.u, member.p, defense.center)
        }
        if (p.state === 33 && (p.substate === 3 || (p.substate === 2 && p.animationMode > 4))) {
          assignDefensePerson(u, p, 0)
          clearPersonOrders(w.buildingOrders, p, orderEffects(w))
          finishComputerPerson(w, u, p, false)
        }
        count++
        if (!(rules.personStateFlags[p.state] & 8)) continue
        const [personTarget] = targets.people,
          [buildingTarget] = targets.buildings
        if (personTarget)
          retargetDefensePerson(w, u, p, ((personTarget.x >>> 8) & 254) | (personTarget.y & 0xfe00))
        else if (buildingTarget) {
          const building = w.buildings.find(b => b.id === buildingTarget.id)!,
            point = buildingInsidePoint(buildingPose(building))
          retargetDefensePerson(w, u, p, ((point.x >>> 8) & 254) | (point.y & 0xfe00))
        }
      }
      if (!targets.people.length && !targets.buildings.length) {
        const shaman = w.units.find(u => u.team === team && isShaman(u) && u.hp > 0),
          // 0x4f6020 retains the loaded origin when no construction base exists.
          shamanPosition =
            w.outcome.level === 3 && tribe === 2 && w.ai.constructionBase === undefined
              ? nativePosition(w, campaignPosition(w, 'yellow'))
              : shaman && nativePosition(w, shaman),
          cell =
            w.ai.constructionBase ??
            (shamanPosition ? ((shamanPosition.x >>> 8) & 254) | (shamanPosition.y & 0xfe00) : 0)
        for (const { u, p } of members())
          returnLivePerson(w, u, { x: (cell & 254) << 8, y: cell & 0xfe00 }, p)
        return true
      }
      return !count
    },
    cleanup: () => {
      for (const { u, p } of members()) assignDefensePerson(u, p, 0)
      if (acquireSelection(w.ai, index)) {
        for (const { u, p } of owned()) if (p.state === 14) finishComputerPerson(w, u, p, true)
        releaseSelection(w.ai, index)
      }
    },
  })
}

// 004e5ca0, scoped to Mission 19 Red's enabled Boat House and zero
// Balloon quota. The stock script enables model 13 and supplies one dock.
function requestMission19Boat(w: World, tribe: number) {
  const { ai } = w
  const quota = ai.attributes[20] & 255
  if (!(ai.states & (1 << 16)) || !quota || ai.attributes[21]) return false
  const free = ai.tasks.filter(task => !(task.flags & 1))
  if (free.length < 5 || ai.tasks.some(task => task.flags & 1 && task.type === 16)) return false
  const team = campaignTeam(w, tribe)
  const docks = w.buildings.filter(
    b =>
      b.team === team &&
      b.kind === 'boatHouse' &&
      b.hp > 0 &&
      b.progress === 1 &&
      !b.burn &&
      (!b.damageState || b.damageState.state === 2)
  )
  if (!docks.length) return false
  const boats = w.vehicles.filter(
    v => v.active && v.team === team && (v.model === 1 || v.model === 2)
  )
  if (boats.length > Math.trunc(campaignPersonCount(w, tribe) / quota)) return false
  // The original chooses from the eligible models even for a single option.
  random(w)
  const available = computerSelectionWorld(w, tribe, true).world.people.filter(
    person => rules.personStateFlags[person.state] & 8 && !person.busy && person.model !== 7
  )
  if (available.length < rules.buildingCapacity[13]) return false
  const dock = docks.find(b => {
    const entry = buildingAdmission(w, b)
    return (
      !entry.queueHead && !entry.inside && (entry.entering << 24) >> 24 < rules.buildingCapacity[13]
    )
  })
  if (!dock) return false
  Object.assign(free[0], {
    flags: ((free[0].flags & ~2) | 1) >>> 0,
    type: 16,
    phase: 0,
    target: dock.id,
    mode: 0,
    extra: 0,
    members: [],
  })
  return true
}

// 004c9920. A workshop selects Braves under the shared lock, then sends
// order 8 through the ordinary entry path. Funding remains with the dock.
function stepBoatStaffing(w: World, tribe: number, index: number) {
  const { ai } = w,
    task = ai.tasks[index]
  const dock = w.buildings.find(b => b.id === task.target && b.kind === 'boatHouse' && b.hp > 0)
  const finish = () => {
    restoreComputerSelection(w, index)
    releaseSelection(ai, index)
    task.members.length = 0
    task.flags &= ~3
  }
  if (!dock || task.flags & 2 || task.phase === 7) return finish()
  if (task.phase === 0 || task.phase === 2) {
    task.phase = acquireSelection(ai, index) ? 3 : 2
    return
  }
  if (task.phase === 3) {
    const vacancies =
      rules.buildingCapacity[13] - buildingAdmission(w, dock).inside - task.members.length
    const p = buildingPosition(buildingPose(dock))
    const selection = computerSelectionWorld(w, tribe, true)
    const ids = selectComputerPeople(
      selection.world,
      2,
      2,
      dock.id,
      1,
      ((p.x >>> 8) & 254) | (p.y & 0xfe00),
      0,
      vacancies
    )
    const before = task.members.length
    for (const id of ids) {
      const u = w.units.find(unit => unit.id === id)
      if (!u || u.entry || u.inside !== null || task.members.includes(id)) continue
      const source = selection.sources.get(id)
      if (source) source.flags3 = selection.world.units.get(id)!.flags3
      if (u.work !== null) releaseTasks(w, u)
      u.native ??= createLivePerson(w, u)
      registerLivePerson(w, u.native)
      changeLivePersonState(w, u, 14)
      task.members.push(id)
      ai.trainingSelections[index].push(id)
    }
    if (!task.members.length) {
      releaseSelection(ai, index)
      task.phase = 7
    } else if (task.members.length === before || task.members.length - before >= vacancies) {
      task.phase = 4
      ai.commandDelay = 20
    }
    return
  }
  if (task.phase === 4) {
    task.phase = 5
    return
  }
  if (task.phase === 5) {
    const units = task.members.flatMap(id => {
      const u = w.units.find(unit => unit.id === id)
      return u && u.team === campaignTeam(w, tribe) && u.hp > 0 && u.native?.state === 14 ? [u] : []
    })
    if (dock.team === campaignTeam(w, tribe) && dock.progress === 1 && units.length) {
      const order = emptyPersonOrder()
      writePersonOrder(order, 8, dock.id, 0, 0)
      appendLiveOrders(w, units, order, true)
    }
    restoreComputerSelection(w, index)
    releaseSelection(ai, index)
    task.phase = 7
  }
}

// 004e5bf0 / 004f5f70. Use the same retained +0x885 list as the radius
// update. Mission 2's startup command requests a Warrior separately.
function requestMission2Tower(w: World, tribe: number) {
  const { ai } = w
  if (!(ai.states & 128) || ai.tasks.some(t => t.flags & 1 && t.type === 7)) return false
  if (!knownConstructionHistory(w)) return false
  for (const tower of ai.constructionBuildings!) {
    if (
      tower.kind !== 'tower' ||
      tower.team !== campaignTeam(w, tribe) ||
      tower.hp <= 0 ||
      tower.progress !== 1
    )
      continue
    const entry = buildingAdmission(w, tower)
    if ((entry.inside << 24) >> 24 >= rules.buildingCapacity[4]) {
      if (!campaignPersonCount(w, tribe, 6)) continue
      const occupant = w.units.find(u => u.id === entry.occupants[0] && u.hp > 0)
      if (!occupant || nativePersonModel(occupant) === 6) continue
    }
    requestTowerStaffing(ai, tower.id, 0)
    return true
  }
  return false
}

// 004c6760 / 0043b180. Green's opening has one occupied large Hut and
// one completed smaller Hut. Defer ambiguous list order and full-Hut exchanges.
export function stepMission12Housing(w: World, tribe: number) {
  if (w.outcome.level !== 12 || tribe !== 3 || (w.turn + tribe + 3) & 63) return
  const team = campaignTeam(w, tribe)
  let source: Building | undefined, target: Building | undefined
  for (const b of w.buildings) {
    if (
      b.team !== team ||
      b.kind !== 'hut' ||
      b.hp <= 0 ||
      b.progress !== 1 ||
      b.preparation ||
      b.burn ||
      (b.damageState?.state ?? 2) !== 2
    )
      continue
    if ((b.admission?.activity ?? 0) & 0x8000) return
    const model = buildingModel(b)
    if (model === 3 && b.admission?.inside) {
      if (source) return
      source = b
    } else if (model === 1 || model === 2) {
      if (target) return
      target = b
    }
  }
  if (!source?.admission || !target) return
  const admission = buildingAdmission(w, target)
  if (
    (admission.inside << 24) >> 24 >= rules.buildingCapacity[buildingModel(target)] ||
    // A mature smaller Hut with no Brave may become the donor first.
    // With a live Brave both native list orders reach the large donor.
    (admission.inside &&
      target.upgrade >= rules.hutUpgradeWork[target.level - 1] &&
      !admission.occupants.some(id => {
        if (!id) return false
        const guest = w.units.find(u => u.id === id && u.hp > 0 && u.kind === 'brave')
        const person = guest && residentPerson(w, guest)
        return guest?.inside === target.id && person && !(person.flags2 & 1)
      }))
  )
    return

  for (const id of source.admission.occupants.slice(0, 6)) {
    if (!id) continue
    const u = w.units.find(unit => unit.id === id && unit.hp > 0 && unit.team === team)
    if (!u || u.inside !== source.id) continue
    const p = residentPerson(w, u)
    if (!p) return
    if (p.state === 14 || p.flags2 & 1) continue
    const order = allocatePersonOrder(w.buildingOrders)
    if (order) {
      prepareBuildingEntryOrder(w.buildingOrders.records[order], target.id, 0, 0, false)
      p.flags2 = (p.flags2 | 16) >>> 0
      const effects = orderEffects(w)
      clearPersonOrders(w.buildingOrders, p, effects)
      attachPersonOrder(w.buildingOrders, p, order, p.commandCursor, effects)
      adoptLiveOrders(w, u, p)
    }
    // The caller marks the resident even when 0043b180 found no free order.
    p.flags3 = (p.flags3 | 1) >>> 0
    return
  }
}

// A work, combat or travel controller may take ownership between visits.
function availableForHousing(u: Unit) {
  return (
    u.inside === null &&
    u.work === null &&
    !u.fight &&
    !u.casting &&
    !u.entry &&
    !u.lift &&
    !u.native?.vehicle &&
    !u.native?.computerAssignment
  )
}

// 004e5950 / 004f8cb0. Mission 1 Red and Mission 9 Yellow's first pass over ordinary
// followers. The separate search for already housed people is unbound.
function requestHousing(w: World, tribe: number) {
  const { ai } = w
  if (!(ai.states & 8) || ai.tasks.some(t => t.flags & 1 && t.type === 3)) return false
  const free = ai.tasks.filter(t => !(t.flags & 1))
  if (free.length < 5 || !knownConstructionHistory(w)) return false
  const team = campaignTeam(w, tribe)
  const unit = w.units.find(u => {
    const p = u.native
    return (
      u.team === team &&
      u.hp > 0 &&
      availableForHousing(u) &&
      p &&
      !(p.flags4 & 0x800) &&
      (!(w.manaWorld.gameFlags & 16) || u.kind === 'brave') &&
      rules.personStateFlags[p.state] & 8 &&
      !(p.flags2 & 0x800000) &&
      !(p.assignment & 0x800) &&
      !isShaman(u)
    )
  })
  if (!unit) return false
  Object.assign(free[0], {
    flags: ((free[0].flags & ~2) | 1) >>> 0,
    type: 3,
    phase: 0,
    entity: unit.id,
    mode: 0,
    requested: 0,
    extra: 0,
    target: 0,
    members: [],
  })
  return true
}

// 004f8b30. Prefer a nearby small or medium Hut with one vacancy,
// then the nearest within ten cells, then the last eligible home.
function findVacantHome(w: World, origin: number) {
  let last = 0,
    nearest = 0,
    best = 100,
    single = 0
  for (const b of w.ai.constructionBuildings!) {
    if (
      b.kind !== 'hut' ||
      b.hp <= 0 ||
      b.progress !== 1 ||
      b.burn ||
      (b.damageState && b.damageState.state !== 2)
    )
      continue
    const model = buildingModel(b)
    const inside = (buildingAdmission(w, b).inside << 24) >> 24
    if (inside >= rules.buildingCapacity[model]) continue
    last = b.id
    if (model === 3) continue
    const p = buildingPosition(buildingPose(b))
    const distance = cellDistanceSquared(origin, ((p.x >>> 8) & 254) | (p.y & 0xfe00))
    if (distance <= best) {
      nearest = b.id
      best = distance
    }
    if (distance <= 100 && rules.buildingCapacity[model] - inside === 1) single = b.id
  }
  return single || nearest || last
}

// 004c81a0. The order and entry controller own travel and admission.
function stepHousing(w: World, tribe: number, index: number) {
  const { ai } = w,
    task = ai.tasks[index]
  if (task.flags & 2 || task.phase === 3) {
    restoreComputerSelection(w, index)
    releaseSelection(ai, index)
    task.flags &= ~3
    task.members.length = 0
    return
  }
  const team = campaignTeam(w, tribe)
  const u = w.units.find(unit => unit.id === task.entity && unit.team === team && unit.hp > 0)
  const p = u?.native
  if (task.phase === 0) {
    if (!p || !knownConstructionHistory(w)) {
      task.phase = 3
      return
    }
    task.origin = ((p.x >>> 8) & 254) | (p.y & 0xfe00)
    task.target = findVacantHome(w, task.origin)
    task.phase = task.target ? 4 : 3
  } else if (task.phase === 4) {
    if (acquireSelection(ai, index)) task.phase = 5
  } else if (task.phase === 5) {
    if (
      !u ||
      !p ||
      !availableForHousing(u) ||
      p.flags2 & 0x100000 ||
      !(rules.personStateFlags[p.state] & 8) ||
      p.assignment & 0x800
    ) {
      task.phase = 3
      return
    }
    changeLivePersonState(w, u, 14)
    task.members.push(u.id)
    ai.trainingSelections[index].push(u.id)
    ai.commandDelay = 20
    task.phase = 6
  } else if (task.phase === 6) {
    task.phase = 7
  } else if (task.phase === 7) {
    const home = w.buildings.find(
      b =>
        b.id === task.target &&
        b.team === team &&
        b.hp > 0 &&
        b.kind === 'hut' &&
        b.progress === 1 &&
        !b.burn &&
        (!b.damageState || b.damageState.state === 2)
    )
    if (
      home &&
      u &&
      p?.state === 14 &&
      task.members.includes(u.id) &&
      ai.selectionOwner === index &&
      availableForHousing(u)
    ) {
      const order = emptyPersonOrder()
      writePersonOrder(order, 8, home.id, 0, 0)
      appendLiveOrders(w, [u], order, true)
    }
    restoreComputerSelection(w, index)
    releaseSelection(ai, index)
    task.phase = 3
  }
}

// 004e5810. The fallback is the loaded tribe origin until a base exists.
function matakOrigin(w: World) {
  const p = nativePosition(w, campaignPosition(w, 'yellow'))
  return w.ai.constructionBase ?? ((p.x >>> 8) & 254) | (p.y & 0xfe00)
}

function requestMatakTimber(w: World, slot: number) {
  const { ai } = w,
    search = ai.timberSearch
  if (
    !search ||
    !(ai.flags & 0x20000) ||
    !(ai.states & 2) ||
    ai.tasks.filter(t => t.flags & 1 && t.type === 1).length >= 2
  )
    return false
  const { inner, outer, center } = search
  const start = 4 * (inner - 1) * inner
  Object.assign(ai.tasks[slot], {
    type: 1,
    flags: ((ai.tasks[slot].flags & ~2) | 1) >>> 0,
    phase: 0,
    origin: center || matakOrigin(w),
    target: 0,
    members: [],
    // The limit is compared directly to the running index, once per visit.
    requested: start & 65535,
    remaining: (4 * (outer + 1) * outer - start - 1) & 65535,
  })
  return true
}

// 004c7a60 / 004f89d0. Opening scenery branch only. An already-loaded
// carrier and a building at the return point have different native paths.
function stepMatakTimber(w: World, tribe: number, index: number) {
  const { ai } = w,
    task = ai.tasks[index]
  const release = () => {
    restoreComputerSelection(w, index)
    releaseSelection(ai, index)
    task.members.length = 0
    task.phase = 3
  }
  if (task.flags & 2 || task.phase === 3) {
    release()
    task.flags &= ~3
    return
  }
  if (!task.phase) task.phase = 2
  if (task.phase === 2) {
    if (task.requested > task.remaining) {
      task.phase = 3
      return
    }
    const cells = new Map<number, ReturnType<typeof nativePosition>[]>()
    for (const tree of w.trees) {
      if (!(rules.sceneryResourceFlags[tree.model] & 4) || tree.logs <= 0) continue
      const p = nativePosition(w, tree)
      const cell = ((p.x >>> 8) & 254) | (p.y & 0xfe00)
      const list = cells.get(cell)
      if (list) list.push(p)
      else cells.set(cell, [p])
    }
    for (let i = 0; i < 40; i++) {
      const cell = spiralCell(task.origin, task.requested++, 0)
      const targets = cells.get(cell)
      if (!targets) continue
      const k = nativeCellIndex(cell)
      const category = w.land.categories[k] & 15,
        flags = w.land.flags[k]
      if (
        !(rules.terrainCategoryFlags[category] & 1) ||
        !targets.some(p => !restingCellCollision({ category, flags }, w.land.walkMasks[0], p, true))
      )
        continue
      task.target = cell
      task.phase = 4
      break
    }
    return
  }
  if (task.phase === 4) {
    if (acquireSelection(ai, index)) task.phase = 7
    return
  }
  if (task.phase === 7) {
    // At most two attempts. Reaching two on the second attempt leaves the
    // phase change for the next dispatch. One worker may proceed alone.
    const selection = computerSelectionWorld(w, tribe, true)
    for (let i = 0; i < 2; i++) {
      const id =
        task.members.length < 2
          ? selectComputerPerson(selection.world, 2, 2, -1, 1, task.origin, 0x20)
          : null
      if (id === null) {
        if (!task.members.length) return release()
        ai.commandDelay = 20
        task.phase = 6
        return
      }
      selection.world.people = selection.world.people.filter(p => p.id !== id)
      const u = w.units.find(u => u.id === id)
      const p = u?.native
      if (!u || !p || u.inside !== null || u.entry || task.members.includes(id)) continue
      p.flags3 = selection.world.units.get(id)!.flags3
      const target = { x: ((task.target & 254) + 1) << 8, y: (task.target & 0xfe00) + 256 }
      if (!buildLiveResourceRoute(w, u, p, target)) {
        p.flags4 = (p.flags4 & ~0x10000000) >>> 0
        continue
      }
      changeLivePersonState(w, u, 14)
      task.members.push(id)
      ai.trainingSelections[index].push(id)
    }
    if (!task.members.length) release()
    return
  }
  if (task.phase === 6) {
    task.phase = 8
    return
  }
  if (task.phase === 8) {
    const team = computerAttackUnits(w, index).filter(u => u.native?.state === 14)
    if (team.length) {
      const home = matakOrigin(w)
      for (const [model, cell] of [
        [7, task.target],
        [3, home],
        [9, home],
      ]) {
        const order = emptyPersonOrder()
        writePersonOrder(order, model, 0, cell, 0)
        appendLiveOrders(w, team, order, model === 7)
      }
    }
    release()
  }
}

export function stepComputerTasks(w: World, tribe: number) {
  const level = missionData(w.outcome.level).level
  const matakTimber = w.outcome.level === 9 && tribe === 2 && !!w.ai.timberSearch
  const housing = matakTimber || (w.outcome.level === 1 && tribe === 1)
  const earlyResponse = matakTimber || (w.outcome.level >= 1 && w.outcome.level <= 3)
  const convertTask = usesComputerConvertTask(w.outcome.level, tribe)
  if (earlyResponse) {
    //0x461f90 invalidates targets even when another task gets this turn's visit.
    for (const task of w.ai.tasks) {
      const { responseScan: scan } = task
      if (
        task.flags & 1 &&
        task.type === 9 &&
        scan?.entity &&
        !w.units.some(u => u.id === scan.entity && u.hp > 0) &&
        !w.buildings.some(b => b.id === scan.entity && b.hp > 0)
      )
        scan.entity = 0
      if (
        task.flags & 1 &&
        task.type === 8 &&
        task.phase < 3 &&
        !w.units.some(u => u.id === task.entity && u.hp > 0) &&
        !w.buildings.some(b => b.id === task.entity && b.hp > 0)
      )
        task.flags |= 2
    }
  }
  const phase = computerPhase(w.turn, tribe)
  if (phase === 'radius') {
    if (w.ai.constructionBase !== undefined && knownConstructionHistory(w)) {
      const base = w.ai.constructionBase
      let maximum = 0
      for (const building of w.ai.constructionBuildings!) {
        // Read the retained member's current stored model origin. Native uses
        // even building bytes but does not mask the established base again.
        const p = nativePosition(w, building),
          x = Math.abs(((p.x >>> 8) & 254) - (base & 255)),
          y = Math.abs(((p.y >>> 8) & 254) - ((base >>> 8) & 255)),
          dx = Math.min(x, 256 - x),
          dy = Math.min(y, 256 - y)
        maximum = Math.max(maximum, dx * dx + dy * dy)
      }
      // 0x586000 equals integer sqrt over this bounded 0..32768 domain.
      // Compare the full candidate before storing its low byte, including wrap.
      const radius = Math.floor(Math.sqrt(maximum) / 2) + (w.ai.attributes[14] & 255)
      if (w.ai.constructionRadius! < radius) w.ai.constructionRadius = radius & 255
    }
    return
  }
  if (phase === 'produce') {
    const redWorkshop = w.outcome.level === 19 && tribe === 1
    if (earlyResponse || convertTask || redWorkshop || (w.outcome.level === 7 && tribe === 2)) {
      produceComputerTasks(
        w.ai,
        (id, slot) => {
          if (id === 10 && w.outcome.level === 3 && tribe === 2)
            return requestConvertedReturn(w, tribe, slot)
          if (id === 1) return produceMissionBuilding(w, tribe)
          if (id === 0 && convertTask)
            return requestConvertTask(
              w.ai,
              w.ai.states,
              w.units.filter(u => u.hp > 0 && u.team === 'wild').length
            )
          if (id === 2 && w.outcome.level === 2 && tribe === 3)
            return requestMission2Tower(w, tribe)
          if (id === 3) return produceMissionTraining(w, tribe)
          if (id === 4 && redWorkshop) return requestMission19Boat(w, tribe)
          if (id === 11 && matakTimber) return requestMatakTimber(w, slot)
          if (id === 5 && housing) return requestHousing(w, tribe)
          // Other producer bodies remain
          // unbound. Count unsuccessful adapter visits without inventing tasks.
          return false
        },
        earlyResponse ? () => requestEarlyResponseTask(w.ai, w.ai.states) : undefined
      )
      return
    }
    if (produceMissionBuilding(w, tribe)) return
    produceMissionTraining(w, tribe)
    return
  }
  if (phase !== 'dispatch') return
  dispatchComputerTask(w.ai, index => {
    const task = w.ai.tasks[index]
    if (matakTimber && task.type === 1) return stepMatakTimber(w, tribe, index)
    if (housing && task.type === 3) return stepHousing(w, tribe, index)
    if (task.type === 16) return stepBoatStaffing(w, tribe, index)
    if (earlyResponse && task.type === 9) {
      const cleanup = stepEarlyResponseTask(w.ai, index, {
        tribe,
        tribeCount: w.tribeCount,
        alliances: w.outcome.alliances[tribe],
        responseFlag: !!w.ai.attributes[15],
        entities: (category, owner) => {
          const team = campaignTeam(w, owner)
          const entities = category === 0 ? w.units : w.buildings
          return entities
            .filter(entity => entity.team === team && entity.hp > 0)
            .map(entity => {
              const p = nativePosition(w, entity)
              return { id: entity.id, cell: ((p.x >>> 8) & 254) | (p.y & 0xfe00) }
            })
        },
        territory: cell => !!(w.land.regions[nativeCellIndex(cell)] & (1 << (tribe + 4))),
        defended: cell => defendedResponseCell(w.ai, cell),
        defend:
          w.outcome.level === 3
            ? (entity, cell) => requestComputerDefense(w, tribe, entity, cell)
            : undefined,
      })
      if (cleanup) {
        if (acquireSelection(w.ai, index)) {
          finishPreacherSelection(w, tribe, true)
          releaseSelection(w.ai, index)
        }
        task.flags &= ~3
      }
      return
    }
    if (w.outcome.level === 3 && task.type === 8) {
      stepComputerDefense(w, tribe, index)
      return
    }
    if (w.outcome.level === 3 && tribe === 2 && task.type === 5)
      return stepConvertedReturn(w, tribe, index)
    if (convertTask && task.type === 2) {
      stepComputerConvert(w, tribe, index)
      return
    }
    if (task.type === 11) {
      stepComputerPreacher(w, tribe, index)
      return
    }
    if (task.type === 0) {
      stepComputerConstruction(w, tribe, index)
      return
    }
    if (task.type === 7) {
      // 004c8910 uses models 6 and 4 for an automatic request. Explicit
      // script requests supply the same model for both comparisons.
      const model = task.requested || 6,
        alternative = task.requested || 4,
        keep = (u: Unit) => {
          const occupant = nativePersonModel(u)
          return occupant === model || occupant === alternative || isShaman(u)
        }
      const target = w.buildings.find(
          building =>
            building.id === task.target &&
            building.team === campaignTeam(w, tribe) &&
            building.hp > 0 &&
            buildingModel(building) === 4
        ),
        occupants = target ? buildingAdmission(w, target).occupants.filter(Boolean) : []
      if (!target || task.flags & 2) {
        restoreComputerSelection(w, index)
        releaseSelection(w.ai, index)
        task.flags &= ~3
        return
      }
      if (task.phase === 0) {
        task.members.length = 0
        task.phase = 2
        for (const id of occupants) {
          const unit = w.units.find(unit => unit.id === id && unit.hp > 0)
          if (unit && keep(unit)) {
            task.phase = 7
            return
          }
          ejectComputerOccupant(w, id)
        }
      }
      if (task.phase === 2) {
        if (acquireSelection(w.ai, index)) task.phase = 3
        return
      }
      if (task.phase === 3) {
        const point = buildingPosition(buildingPose(target)),
          destination = ((point.x >>> 8) & 254) | (point.y & 0xfe00),
          current = computerSelectionWorld(w, tribe),
          [id] = selectComputerPeople(
            current.world,
            model,
            alternative,
            target.id,
            1,
            destination,
            0x4a,
            1
          )
        if (!id) {
          releaseSelection(w.ai, index)
          task.phase = 7
          return
        }
        const unit = w.units.find(unit => unit.id === id)!
        const source = current.sources.get(id)
        if (source) source.flags3 = current.world.units.get(id)!.flags3
        unit.native ??= createLivePerson(w, unit)
        registerLivePerson(w, unit.native)
        changeLivePersonState(w, unit, 14)
        task.members.push(id)
        w.ai.trainingSelections[index].push(id)
        task.phase = 4
        w.ai.commandDelay = 20
        return
      }
      if (task.phase === 4) {
        task.phase = 5
        return
      }
      if (task.phase === 5) {
        const units = task.members.flatMap(id => {
            const unit = w.units.find(unit => unit.id === id && unit.hp > 0)
            return unit ? [unit] : []
          }),
          order = emptyPersonOrder()
        if (target.progress !== 1) {
          restoreComputerSelection(w, index)
          releaseSelection(w.ai, index)
          task.phase = 7
          return
        }
        writePersonOrder(order, 8, target.id, 0, 0)
        if (units.length) appendLiveOrders(w, units, order, true)
        w.ai.trainingSelections[index].length = 0
        releaseSelection(w.ai, index)
        task.phase = 6
        for (const id of buildingAdmission(w, target).occupants.filter(Boolean)) {
          const unit = w.units.find(unit => unit.id === id && unit.hp > 0)
          if (unit && !keep(unit)) ejectComputerOccupant(w, id)
        }
        return
      }
      if (task.phase === 6) {
        task.phase = 7
        return
      }
      if (task.phase === 7) {
        restoreComputerSelection(w, index)
        releaseSelection(w.ai, index)
        task.flags &= ~3
        task.members.length = 0
      }
      return
    }
    if (task.type === 24) {
      let selection: ReturnType<typeof computerSelectionWorld> | undefined
      const actions = stepMarkerTask(w.ai, index, {
        existing: (marker, secondary) => computerMarkerOrderCount(w, tribe, marker, secondary),
        select: (model, count, marker) => {
          const current = (selection ??= computerSelectionWorld(w, tribe)),
            ids = selectComputerPeople(
              current.world,
              model,
              model,
              -1,
              1,
              level.markers[marker],
              64,
              count
            )
          for (const id of ids) {
            const source = current.sources.get(id)
            if (source) source.flags3 = current.world.units.get(id)!.flags3
          }
          return ids
        },
      })
      for (const action of actions) {
        if (action.kind === 'select') {
          const u = w.units.find(u => u.id === action.id)
          if (!u || u.inside !== null || u.entry || u.work !== null)
            throw new Error('Unsupported computer marker selection')
          u.native ??= createLivePerson(w, u)
          if (task.extra) {
            // 0x4f2440 clears only the low bit of the represented +0x7f byte.
            if (Object.hasOwn(u, 'nativeFlags7f')) u.nativeFlags7f! &= 254
            u.native.computerAssignment = 99
          }
          registerLivePerson(w, u.native)
          changeLivePersonState(w, u, 14)
        } else if (action.kind === 'order' || action.kind === 'guard') {
          const marker = level.markers[action.marker],
            cell = ((marker & 0xfe00) >>> 9) * 128 + ((marker & 254) >>> 1),
            target = w.land.buildingIds[cell] & 1023,
            order = emptyPersonOrder(),
            units = action.ids.flatMap(id => {
              const u = w.units.find(u => u.id === id && u.hp > 0)
              return u ? [u] : []
            })
          if (action.kind === 'guard') {
            if (units.length)
              appendLiveGuardOrders(
                w,
                units,
                marker,
                action.secondary === -1 ? -1 : level.markers[action.secondary]
              )
          } else {
            writePersonOrder(order, target ? 8 : 3, target, marker, 0)
            if (units.length) appendLiveOrders(w, units, order, true)
          }
        } else {
          for (const id of action.ids) {
            const u = w.units.find(u => u.id === id)
            if (u?.native?.state === 14) changeLivePersonState(w, u, 10)
          }
        }
      }
      return
    }
    if (task.type === 28) {
      let selection: ReturnType<typeof computerSelectionWorld> | undefined
      const shaman = w.units.find(
          u => u.hp > 0 && isShaman(u) && u.team === campaignTeam(w, tribe)
        ),
        point = shaman && nativePosition(w, shaman),
        destination = point ? ((point.x >>> 8) & 254) | (point.y & 0xfe00) : 0,
        actions = stepShamanGuardTask(w.ai, index, {
          existing: () => {
            let count = 0
            for (const u of w.units) {
              const p = unitAnimationSource(u) ?? u.native,
                order = p && currentPersonOrder(w.buildingOrders, p),
                model = nativePersonModel(u)
              if (
                u.hp > 0 &&
                p &&
                [10, 33].includes(p.state) &&
                order?.model === 30 &&
                model >= 2 &&
                model <= 6
              )
                count++
            }
            return count
          },
          select: (model, count) => {
            if (!shaman) return []
            const current = (selection ??= computerSelectionWorld(w, tribe)),
              ids = selectComputerPeople(current.world, model, model, -1, 1, destination, 0, count)
            for (const id of ids) {
              const source = current.sources.get(id)
              if (source) source.flags3 = current.world.units.get(id)!.flags3
            }
            return ids
          },
        })
      for (const action of actions) {
        if (action.kind === 'select') {
          const u = w.units.find(u => u.id === action.id)
          if (!u || u.inside !== null || u.entry || u.work !== null)
            throw new Error('Unsupported shaman guard selection')
          u.native ??= createLivePerson(w, u)
          registerLivePerson(w, u.native)
          changeLivePersonState(w, u, 14)
        } else if (action.kind === 'order') {
          const units = action.ids.flatMap(id => {
              const u = w.units.find(u => u.id === id && u.hp > 0)
              return u ? [u] : []
            }),
            order = emptyPersonOrder()
          writePersonOrder(order, 30, shaman?.id ?? 0, 0, 0)
          const issued = shaman && units.length ? appendLiveOrders(w, units, order, true) : null
          if (!issued?.accepted || issued.count !== units.length)
            for (const u of units) if (u.native?.state === 14) changeLivePersonState(w, u, 10)
        } else {
          for (const id of action.ids) {
            const p = w.units.find(u => u.id === id)?.native
            if (p) deselectPerson(p)
          }
        }
      }
      return
    }
    if (task.type === 20) {
      let selection: ReturnType<typeof computerSelectionWorld> | undefined,
        loadedOrigin: number | undefined
      const recruiting = task.phase === 3,
        combat = task.phase === 16 && task.attackVisits !== undefined
      if (w.ai.constructionBase === undefined && [1, 2, 3, 4, 5, 6, 7].includes(w.outcome.level)) {
        const team = campaignTeam(w, tribe)
        if (team === 'wild') throw new Error('Invalid computer staging tribe')
        // 0x485b00 retains the loaded Shaman cell at tribe+0x5a2. These missions
        // each have one authored Shaman per tribe, independent of its live owner.
        const position = nativePosition(w, campaignPosition(w, team))
        loadedOrigin = ((position.x >>> 8) & 254) | (position.y & 0xfe00)
      }
      const shaman = w.units.find(
          u => u.team === campaignTeam(w, tribe) && isShaman(u) && u.hp > 0
        ),
        shamanPosition = shaman && nativePosition(w, shaman),
        staging =
          w.ai.constructionBase ??
          loadedOrigin ??
          (w.ai.flags & 0x100
            ? w.ai.defencePosition
            : shamanPosition
              ? ((shamanPosition.x >>> 8) & 254) | (shamanPosition.y & 0xfe00)
              : 0),
        // 0x4d152a and 0x4ce32d need the registered member of this
        // task. Phase 21 uses the tribal Shaman independently.
        owner =
          (combat || task.phase === 6) && task.spells && shaman && task.members.includes(shaman.id)
            ? registeredAttackPerson(w, shaman)
            : undefined,
        caster =
          shaman &&
          owner &&
          owner.computerAssignment === index + 1 &&
          (!combat || (!(owner.flags2 & 1) && !((shaman.nativeFlags7f ?? 0) & 1)))
            ? { shaman, owner }
            : undefined,
        combatCaster = combat ? caster?.shaman : undefined,
        actions = stepAttackTask(w.ai, index, {
          staging,
          ready: () => computerAttackUnits(w, index).every(computerAttackReady),
          activeMembers: () => computerAttackUnits(w, index).length,
          // Native 0x4f5950 collects targets independently of member commands;
          // mixed raids legitimately retain Preacher17 alongside Warrior19.
          targetsRemain: target => computerAttackTargetsRemain(w, tribe, target),
          attackOrdersCurrent: target => computerAttackHasOrder(w, index, 19, target, combatCaster),
          random: () => random(w),
          entity: id => campaignAttackEntity(w, id),
          tracking: id => computerAttackHasOrder(w, index, 28, id),
          reacquire: () => campaignAttackTarget(w, tribe === 0 ? campaignTribe(w) : 0),
          selectShaman: () => {
            if (!shaman) return null
            const source = unitAnimationSource(shaman) ?? shaman.native
            if (source?.computerAssignment) return null
            if (
              w.ai.tasks.some(
                (other, otherIndex) =>
                  otherIndex !== index && !!(other.flags & 1) && other.members.includes(shaman.id)
              )
            )
              return null
            return shaman.id
          },
          markerSpell: () => castAttackMarkerSpell(w, tribe, task, staging),
          taskSpell: caster
            ? () => castAttackTaskSpell(w, tribe, task, staging, caster.shaman, caster.owner)
            : undefined,
          select: (model, count, destination) => {
            let recruitmentOrigin = destination
            if (w.outcome.level === 3) {
              if (w.ai.constructionBase === undefined) {
                const team = campaignTeam(w, tribe)
                if (team === 'wild') throw new Error('Invalid computer recruitment tribe')
                const loadedPosition = nativePosition(w, campaignPosition(w, team))
                recruitmentOrigin = ((loadedPosition.x >>> 8) & 254) | (loadedPosition.y & 0xfe00)
              } else recruitmentOrigin = w.ai.constructionBase
            }
            const current = (selection ??= computerSelectionWorld(w, tribe)),
              ids = selectComputerPeople(
                current.world,
                model,
                model,
                -1,
                1,
                recruitmentOrigin,
                7,
                count
              )
            for (const id of ids) {
              const source = current.sources.get(id)
              if (source) source.flags3 = current.world.units.get(id)!.flags3
            }
            return ids
          },
          settled: () => computerAttackSettled(w, index),
          outbound: (target, radius) => computerAttackOutbound(w, index, target, radius),
          memberWithin: (target, radius) => {
            const unit = computerAttackUnits(w, index).find(u => {
              if (!computerAttackReady(u)) return false
              const p = nativePosition(w, u),
                cell = ((p.x >>> 8) & 254) | (p.y & 0xfe00)
              return cellDistanceSquared(cell, target) <= radius * radius
            })
            if (!unit) return null
            const p = nativePosition(w, unit)
            return ((p.x >>> 8) & 254) | (p.y & 0xfe00)
          },
        })
      for (const action of actions) {
        if (action.kind === 'select') {
          const u = w.units.find(u => u.id === action.id)
          if (!u) throw new Error('Missing computer attack selection')
          const person = unitAnimationSource(u)
          if (u.inside !== null || u.entry || u.work !== null)
            u.native = release(w, u) ?? person ?? u.native
          u.native ??= createLivePerson(w, u)
          registerLivePerson(w, u.native)
          changeLivePersonState(w, u, 14)
        } else {
          const units = computerAttackUnits(w, index),
            order = emptyPersonOrder()
          if (action.kind === 'attackPerson') {
            writePersonOrder(order, 28, action.target, 0, 0)
            for (const u of units)
              if (appendLiveOrders(w, [u], order, true).count === 1) u.target = action.target
            continue
          }
          if (action.kind === 'attack') {
            const preachers = units.filter(unit => unit.kind === 'preacher'),
              attackers = units.filter(unit => unit.kind !== 'preacher' && unit !== combatCaster)
            Object.assign(order, { model: 19, a: action.target, b: 0x0808 })
            if (attackers.length) appendLiveOrders(w, attackers, order, action.replace)
            for (const preacher of preachers) {
              const sermon = emptyPersonOrder(),
                point = {
                  x: ((action.target & 255) << 8) + 0x80,
                  y: (action.target & 0xff00) + 0x80,
                }
              writePersonOrder(sermon, 17, point.x, point.y, 0)
              appendLiveOrders(w, [preacher], sermon, action.replace)
            }
            continue
          }
          // 0x4cc2c9 queues the retreat without restarting a Shaman who
          // just began casting. Unlike the empty selector, it keeps +af.
          if (combat && shaman) {
            const member = units.indexOf(shaman),
              owner = registeredAttackPerson(w, shaman)
            if (member !== -1 && owner?.computerAssignment === index + 1) {
              returnLivePerson(w, shaman, { x: (staging & 254) << 8, y: staging & 0xfe00 }, owner)
              shaman.target = null
              units.splice(member, 1)
            }
          }
          writePersonOrder(order, 3, 0, action.target, 0)
          const issued = units.length ? appendLiveOrders(w, units, order, action.replace) : null
          if (action.kind === 'move') for (const u of units) u.target = null
          if (
            action.kind === 'move' &&
            task.fallback !== 23 &&
            (!issued?.accepted || issued.count !== units.length)
          ) {
            for (const u of units) if (u.native?.state === 14) changeLivePersonState(w, u, 10)
            task.flags &= ~3
            task.members.length = 0
          }
        }
      }
      if (recruiting && task.phase === 4) publishAttackAssignment(w, tribe, index, true)
      // 0x4cca6b: retirement (phase 23) clears that ownership through 0x4f2520.
      else if (!(task.flags & 1)) publishAttackAssignment(w, tribe, index, false)
      return
    }
    if (task.type !== 6) throw new Error(`Unbound computer task ${task.type}`)
    const target = trainingBuilding(w, task.target, tribe)
    const trainedModel = target ? rules.buildingTrainedModel[target.model] : 3
    let selection: ReturnType<typeof computerSelectionWorld> | undefined
    const actions = stepTrainingTask(w.ai, index, target, {
      tribe,
      preference: w.ai.attributes[(target && schoolPreference[target.model]) ?? 7],
      population: campaignPersonCount(w, tribe),
      trained: campaignPersonCount(w, tribe, trainedModel),
      committed: target ? committedTraining(w, index, target.model, tribe) : 0,
      maximum: w.ai.attributes[33],
      select: (building, count) => {
        const b = w.buildings.find(b => b.id === building.id)!,
          p = buildingPosition(buildingPose(b)),
          destination = ((p.x >>> 8) & 254) | (p.y & 0xfe00),
          current = (selection ??= computerSelectionWorld(w, tribe)),
          ids = selectComputerPeople(current.world, 2, 2, building.id, 1, destination, 6, count)
        for (const id of ids) {
          const source = current.sources.get(id)
          if (source) source.flags3 = current.world.units.get(id)!.flags3
        }
        return ids
      },
    })
    for (const action of actions) {
      if (action.kind === 'restore') {
        restoreComputerSelection(w, index)
      } else if (action.kind === 'select') {
        const u = w.units.find(u => u.id === action.id)
        if (!u || u.inside !== null || u.entry)
          throw new Error('Unsupported computer training selection')
        if (u.work !== null) releaseTasks(w, u)
        u.native ??= createLivePerson(w, u)
        registerLivePerson(w, u.native)
        changeLivePersonState(w, u, 14)
        w.ai.trainingSelections[index].push(u.id)
      } else if (action.kind === 'train') {
        const units = w.ai.trainingSelections[index].flatMap(id => {
          const u = w.units.find(u => u.id === id && u.hp > 0)
          return u ? [u] : []
        })
        const order = emptyPersonOrder()
        writePersonOrder(order, 8, action.id, 0, 0)
        const issued = units.length ? appendLiveOrders(w, units, order, true) : null
        if (!issued?.accepted || issued.count !== units.length) task.flags &= ~3
        w.ai.trainingSelections[index].length = 0
      } else {
        const u = w.units.find(u => u.id === action.id),
          p = u && leaveLiveBuilding(w, u)
        if (u && p) {
          u.entry = undefined
          u.native = p
          u.work = null
          changeLivePersonState(w, u, 10)
        }
      }
    }
  })
}

// ponytail: browser unit arrays supply cell order until native terrain lists and
// person records are live. Blast scoring does not consume terrain flags.
function computerSpellPerson(w: World, u: Unit): SpellTargetUnit {
  // Keep terrain notifications before reading the live person; height is unused.
  syncNativeTerrain(w)
  const x = short(Math.round((u.x + 8) * 256)),
    y = short(Math.round((-u.z - 8) * 256)),
    live = unitAnimationSource(u),
    tribe = tribeForTeam(u.team),
    model = nativePersonModel(u)
  const spy =
    model === 5
      ? (u.flight ?? u.fight?.motion ?? u.native ?? u.entry?.person ?? u.builder?.person)
      : null
  return {
    class: 1,
    model,
    state: live?.state ?? 0,
    tribe,
    x,
    y,
    flags2: u.inside === null ? 0 : 0x800000,
    flags4: live?.flags4 ?? (u.invisibility ? 0x1000 : 0),
    assignment: live?.assignment ?? 0,
    // Model 5 reads the current +0xb2 byte, including the disguise countdown.
    // Without a live person, use the undisguised own tribe; zero would appear Blue.
    disguise: model === 5 ? (spy?.disguise ?? tribe << 6) & 255 : 0,
  }
}
function computerSpellWorld(w: World, tribe: number): SpellTargetWorld {
  const cells = new Map<number, SpellTargetUnit[]>()
  for (const u of w.units)
    if (u.hp > 0 && u.inside === null) {
      const p = computerSpellPerson(w, u)
      const cell = ((p.x >>> 8) & 254) | (p.y & 0xfe00)
      const objects = cells.get(cell) ?? []
      objects.push(p)
      cells.set(cell, objects)
    }
  return {
    tribe,
    alliances: w.outcome.alliances[tribe],
    cells,
    terrainFlags: cell => w.land.flags[nativeCellIndex(cell)],
  }
}
export function refreshTribeTerritory(w: World, id: number) {
  const team = campaignTeam(w, id)
  refreshBuildingTerritory(w.land, w.turn, {
    id,
    playerType: w.manaTribes[id].playerType,
    defenceRadius: id === campaignTribe(w) ? w.ai.defenceRadius : 11,
    buildings: w.buildings
      .filter(b => b.hp > 0 && b.team === team)
      .map(b => ({ ...nativePosition(w, b), tribe: id })),
  })
}
export function stepComputerSpells(w: World, tribe = campaignTribe(w)) {
  const team = campaignTeam(w, tribe),
    u = w.units.find(u => u.team === team && isShaman(u) && u.hp > 0)
  const person = u ? combatPerson(u) : null
  const caster =
    u && person
      ? {
          ...spellCaster(w, u),
          ...person,
          landIndex: person.vehicle,
          casting: w.castingTribes[tribe],
          playerType: w.manaTribes[tribe].playerType,
        }
      : null
  const world = computerSpellWorld(w, tribe),
    categoryFlags = (cell: number) =>
      rules.terrainCategoryFlags[w.land.categories[nativeCellIndex(cell)] & 15]
  const allocate = (model: number, cell: number) => allocateComputerSpell(w, u!, model, cell)
  // The live person owns native action flags; browser casting has no native record yet.
  if (caster && u?.casting) caster.flags4 |= 0x400
  // 0x4f4d40 and 0x4d1450 share the acting shaman's owned raid budget;
  // shoreline Blast and ordinary spell readiness apply their own thresholds.
  const assignment = u ? (unitAnimationSource(u) ?? u.native)?.computerAssignment : 0,
    task = assignment ? w.ai.tasks[assignment - 1] : undefined,
    reserve =
      task?.type === 20 ? reservedSpellMana({ type: task.type, spells: task.spells ?? [] }) : 0
  const shore = castShoreBlast(
    world,
    caster,
    {
      turn: w.turn,
      population: w.units.filter(p => p.team === team && !p.ghost && p.hp > 0).length,
      mana: w.manaTribes[tribe].mana,
      reserve,
      gameFlags: w.manaWorld.gameFlags,
      aiFlags: w.ai.flags,
    },
    { categoryFlags, cast: allocate }
  )
  refreshTribeTerritory(w, tribe)
  if (shore) return
  const enemyTeam = campaignTeam(w, w.ai.enemyTribe)
  const enemy = w.units.find(p => p.team === enemyTeam && isShaman(p) && p.hp > 0)
  const context = {
    turn: w.turn,
    mana: w.manaTribes[tribe].mana,
    reserve,
    gameFlags: w.manaWorld.gameFlags,
    aiFlags: w.ai.flags,
    aiStates: w.ai.states,
    nativeConvertTask: usesComputerConvertTask(w.outcome.level, tribe),
    coordinateTarget: w.ai.coordinateLatch,
    blastFrequency: w.ai.attributes[32],
    stock: w.manaWorld.spells[tribe],
  }
  processComputerSpells(world, w.spellScan, caster, context, w.ai.spellEntries, {
    categoryFlags,
    regionFlags: cell => w.land.regions[nativeCellIndex(cell)],
    cast: allocate,
    enemyShaman: enemy ? computerSpellPerson(w, enemy) : null,
    enemyBuildings: w.buildings
      .filter(b => b.team === enemyTeam && b.hp > 0 && b.kind === 'tower')
      .map(b => {
        const people = w.units.filter(p => p.inside === b.id && p.hp > 0)
        return {
          ...buildingPose(b),
          model: 4,
          state: b.progress === 1 ? 2 : 1,
          occupants: people.length,
          firstOccupant: people[0] ? computerSpellPerson(w, people[0]) : null,
        }
      }),
  })
  w.ai.flags = context.aiFlags
}
