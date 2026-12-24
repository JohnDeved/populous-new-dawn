import { writeLivePersonOrder as writePersonOrder } from './live-person-order.ts'
import {
  teamForTribe,
  tribeForTeam,
  type Building,
  type BuildingKind,
  type Point,
  type Spell,
  type Unit,
  type World,
} from './world-types.ts'
import { nativePosition, syncLandscapeObjects, syncNativeTerrain } from './world-terrain-runtime.ts'
import { browserPosition, distance, height } from './world-coordinates.ts'
import { combatPerson, nativePersonModel } from './live-combat.ts'
import {
  buildingFootprintCells,
  buildingModel,
  buildingOutsidePoint,
  buildingPose,
} from './building-shapes.ts'
import {
  chooseContextCommand,
  modifierContext,
  moveCommandAllowed,
  areaGuardPointAllowed,
  CommandContext as Context,
} from './command-context.ts'
import { acceptLivePath, findLivePath, planLivePath } from './live-pathfinding.ts'
import { cancelLiveResting } from './live-resting.ts'
import {
  acceptsPersonOrder,
  allocatePersonOrder,
  attachPersonOrder,
  clearPersonOrders,
  currentPersonOrder,
  emptyPersonOrder,
  playerOrderInput,
} from './person-orders.ts'
import {
  appendLiveOrders,
  appendLivePlayerOrders,
  anchorLiveShamanGuard,
  cancelLiveOrder,
  movementOrder,
  orderEffects,
  replaceCombatFlightMove,
  replaceLiveTrainingOrders,
  startLiveConstructionOrder,
  startLiveOrder,
  stopLivePatrols,
} from './live-movement.ts'
import {
  canOrder,
  cancelInteraction,
  recordPreviousSelection,
  selectionBuilding,
  selectionPeople,
} from './selection-runtime.ts'
import { release } from './world-tasks.ts'
import { isStaySelectedDryTarget } from './stay-selected-dry-target.ts'
import { releasePersonRoute, setDirectPersonDestination } from './person-routes.ts'
import {
  addBuilding,
  buildingPlanPose,
  constructionWorkers,
  placementError,
} from './construction-runtime.ts'
import { assignBuilder, BuilderTask } from './building-workers.ts'
import { worshipHeadPose, worshipOrder } from './live-worship.ts'
import { shamanOnlyWorshipWork, worshipApproach } from './worship.ts'
import {
  canShamanCast,
  spellInRange,
  beginCast,
  landBridgeTargetAllowed,
  landBridgeWarnings,
} from './spell-casting.ts'
import { requestFixedNotice } from './route-notice.ts'
import { hasSpyTransportSeat } from './spy-tree-order-policy.ts'
import { unitAnimationSource } from './unit-animation-source.ts'
import { blastPersonPosition, blastPersonTargeting } from './blast-targeting.ts'
import { cellDistanceSquared } from './native-math.ts'
import { tutorialLevel } from './mission-data.ts'
import { BUILDINGS, isShaman, SPELLS } from './world-rules.ts'
import rules from './original-rules.json' with { type: 'json' }
import { setPersonAnchor } from './person-order-update.ts'
import { randomPersonSpeed, setPersonAnimationRow } from './person-state.ts'
import {
  stepLivePhysics,
  setLivePersonAnimation,
  changeLivePersonState,
  createLivePerson,
  registerLivePerson,
  type LivePerson,
} from './live-people.ts'
import { objectsInCell } from './object-cells.ts'
import { spyDisguisedFrom } from './computer-selection.ts'
import { nativeScatterEligible, SCATTER_STATE } from './person-scatter.ts'
import { vehicleExitTarget, syncLiveVehiclePassengers } from './live-vehicles.ts'
import { guardShamanOrders, replaceShamanGuardOrder } from './shaman-guard.ts'
import {
  allocateGuardPost,
  GUARD_POST_CHAIN_LIMIT,
  guardPostCell,
  guardPostCellObjects,
  guardPostLandIndex,
  guardPostsInCell,
  removeGuardPost,
  removeGuardPostsInCell,
} from './guard-posts.ts'

// 0043d7d0 follows the linked occupants of the whole shape, even when the
// pointer is over a different tile. The surrounding fence does not count.
function challengedFootprint(w: World, building: Building, tribe: number) {
  for (const index of buildingFootprintCells(buildingPose(building))) {
    const cell = ((index & 127) << 1) | ((index >> 7) << 9)
    for (const p of objectsInCell(w.objectCells, cell) as Iterable<LivePerson>) {
      if (
        p.class === 1 &&
        p.tribe !== -1 &&
        p.tribe !== 255 &&
        p.tribe !== tribe &&
        !p.vehicle &&
        p.model !== 8 &&
        !(p.flags2 & 0x10000) &&
        !(p.flags4 & 0x1000) &&
        !(w.outcome.alliances[tribe] & (1 << p.tribe)) &&
        !spyDisguisedFrom(p, tribe)
      )
        return true
    }
  }
  return false
}

// The scenery-sabotage controller owns a grounded Spy only, never a transport
// passenger's registered person. Do not detach other actors in a mixed selection.
function acceptsGroundSpySabotage(w: World, u: Unit) {
  const person = combatPerson(u),
    owner = u.native ?? u.entry?.person ?? u.builder?.person
  // A staged packet can be issued on land but activate after its preceding boat
  // order has taken the seat. A fresh replacement (cursor zero) may cancel it.
  const behindBoarding =
    w.orderCursor &&
    owner &&
    [owner.immediateCommand, ...owner.commands].some(
      id =>
        id && w.buildingOrders.records[id].model === 22 && !(w.buildingOrders.records[id].flags & 1)
    )
  return (
    !behindBoarding &&
    canOrder(u) &&
    acceptsPersonOrder(person, 13) &&
    u.inside === null &&
    !u.lift &&
    !u.flight &&
    !hasSpyTransportSeat(w, person)
  )
}

// 0x437010's ordinary people/building/head context. Registration is synchronized
// by the caller once per group order, before any member plans a route.
// Modifiers are the ones held at button release (action 0x7f/0x7e).
export function liveCommandContext(
  w: World,
  point: Point & { id?: number },
  modifiers: { ctrlKey?: boolean; shiftKey?: boolean; altKey?: boolean } = {}
) {
  const selectedIds = new Set(w.selected)
  const selected = w.units.filter(u => selectedIds.has(u.id))
  const team = selected[0]?.team ?? 'blue'
  const cell = (p: Point) => {
    const n = nativePosition(w, p)
    return ((n.y & 65535) >> 9) * 128 + ((n.x & 65535) >> 9)
  }
  const index = cell(point)
  const pointedPerson = w.units.find(u => u.id === point.id && u.hp > 0)
  const pointedBuilding = w.buildings.find(b => b.id === point.id && b.hp > 0)
  const pointedHead = w.shrines.find(h => h.id === point.id && h.active)
  const pointedTree = w.trees.find(t => t.id === point.id && t.logs > 0)
  const pointedVehicle = w.vehicles.find(v => v.id === point.id && v.active)
  if (
    point.id !== undefined &&
    !pointedPerson &&
    !pointedBuilding &&
    !pointedHead &&
    !pointedTree &&
    !pointedVehicle
  )
    return null
  const building =
    pointedBuilding ??
    (w.land.flags[index] & 0x600
      ? w.buildings.find(b => b.id === (w.land.buildingIds[index] & 1023) && b.hp > 0)
      : undefined)
  // ponytail: heads/scenery do not yet share the native mixed-class cell chains.
  // Query their original cell/shape here; replace this adapter when registration owns them.
  const shrine =
    pointedHead ??
    (!building
      ? w.shrines.find(h => {
          if (!h.active) return false
          if (h.kind !== 'vault') return cell(h) === index
          const n = nativePosition(w, h)
          return buildingFootprintCells({
            object: rules.buildingObjects[18],
            angle: Math.round((h.angle * 1024) / Math.PI) & 2047,
            anchorX: n.x & 0xfe00,
            anchorY: n.y & 0xfe00,
          }).includes(index)
        })
      : undefined)
  const enemy =
    pointedPerson && pointedPerson.team !== team && pointedPerson.team !== 'wild'
      ? pointedPerson
      : undefined
  const nearby =
    !building && !shrine
      ? w.units.find(
          u =>
            u.hp > 0 &&
            u.team !== team &&
            u.team !== 'wild' &&
            u.inside === null &&
            !u.lift &&
            cell(u) === index
        )
      : undefined
  let flags: number = Context.Ground | modifierContext(modifiers)
  if (
    flags & Context.AreaGuard &&
    areaGuardPointAllowed(
      {
        flags: w.land.flags[index],
        category: w.land.categories[index],
        building: w.land.buildingIds[index],
      },
      w.land.walkMasks[0],
      nativePosition(w, point),
      // Browser class-5 scenery: trees/rocks/logs and stone heads (model 9).
      // Guard Posts never block a route point (allowMarker).
      [
        ...w.trees
          .filter(t => t.logs > 0 && cell(t) === index)
          .map(t => ({ class: 5, model: t.model })),
        ...(shrine && shrine.kind !== 'vault' ? [{ class: 5, model: 9 }] : []),
      ]
    )
  )
    flags |= Context.AreaGuardPoint
  // 0x437010: a Guard Post in the pointed cell sets the area-guard context and
  // its validity (0x801000) directly, so a click on it orders command 11.
  if (guardPostsInCell(w.secondaryEffects, guardPostCell(nativePosition(w, point))).length)
    flags |= Context.AreaGuard | Context.AreaGuardPoint
  if (building) {
    flags |=
      building.progress === 1
        ? Context.Building | Context.Completed
        : Context.Plan | Context.Unfinished
    if (building.team === team) {
      flags |= Context.Friendly
      if (challengedFootprint(w, building, tribeForTeam(team))) flags |= Context.Challenged
    }
    if ((building.admission?.activity ?? 0) & 0x8000) flags |= Context.Dismantling
  }
  if (shrine) flags |= shrine.kind === 'vault' ? Context.Building | Context.Vault : Context.Head
  if (pointedTree) flags |= Context.Tree
  if (pointedVehicle) flags |= Context.Vehicle
  if (enemy) flags |= Context.Enemy
  if (nearby) flags |= Context.NearbyEnemy
  if (pointedPerson?.kind === 'shaman' && !pointedPerson.ghost && pointedPerson.team === team)
    flags |= Context.OwnShaman
  const people = selected.reduce((mask, u) => mask | (1 << nativePersonModel(u)), 0)
  const model = chooseContextCommand(flags, people)
  // Forced/manual choices and ghost-only selection require their native lifecycle owners.
  const tribeFlags =
    (w.castingTribes[tribeForTeam(team)].flags & ~64) |
    (w.vehicles.some(v => v.active && v.team === team && !(rules.vehicleRestFlags[v.model] & 1))
      ? 64
      : 0)
  // 0x4380f0 case 11: an invalid route point issues nothing (no move fallback).
  let enabled = true
  if (model === 11) enabled = !!(flags & Context.AreaGuardPoint)
  else if (model === 13) enabled = selected.some(u => acceptsGroundSpySabotage(w, u))
  else if (model === 3)
    enabled = moveCommandAllowed(
      { flags: w.land.flags[index], category: w.land.categories[index] },
      w.land.walkMasks[0],
      nativePosition(w, point),
      tribeFlags
    )
  return {
    model,
    enabled,
    building,
    shrine,
    tree: pointedTree,
    person: enemy ?? nearby,
    vehicle: pointedVehicle,
  }
}

// Player replacement (0x435c40) also cancels the level-start and marker-guard
// orders that ordinary task handoffs preserve.
function releaseForPlayerOrder(w: World, u: Unit) {
  const p = u.native
  const model = p && currentPersonOrder(w.buildingOrders, p)?.model
  if (p && (model === 18 || model === 25)) {
    clearPersonOrders(w.buildingOrders, p, orderEffects(w))
    releasePersonRoute(w.motionRoutes, p)
  }
  return release(w, u)
}

export function walkable(terrain: number[], p: Point) {
  return Math.abs(p.x) < 47 && Math.abs(p.z) < 47 && height(terrain, p.x, p.z) > 0.45
}

function planRoute(w: World, u: Unit, end: Point, owner?: LivePerson) {
  syncNativeTerrain(w)
  syncLandscapeObjects(w)
  return planLivePath(w, u, end, owner)
}

export function findPath(w: World, start: Unit, end: Point): Point[] {
  syncNativeTerrain(w)
  syncLandscapeObjects(w)
  return findLivePath(w, start, end)
}

export function route(w: World, u: Unit, end: Point, preserveOrders = false, owner?: LivePerson) {
  const person = u.native ?? u.fight?.motion
  if (!preserveOrders && person?.guardInputPending) cancelLiveOrder(w, u)
  cancelLiveResting(w, u)
  if (!preserveOrders && (!person || currentPersonOrder(w.buildingOrders, person)?.model !== 28))
    cancelLiveOrder(w, u)
  return acceptLivePath(w, u, planRoute(w, u, end, owner))
}

export function tell(w: World, message: string, presentation: 'banner' | 'order' = 'banner') {
  w.message = message
  w.messageUntil = w.time + 9
  if (presentation === 'order') {
    const serial = w.orderAnnouncementSerial ?? 0
    w.orderAnnouncementSerial = serial === Number.MAX_SAFE_INTEGER ? 1 : serial + 1
  } else if (w.orderAnnouncementSerial !== undefined) delete w.orderAnnouncementSerial
}

function ordinaryGuardOwner(w: World, u: Unit) {
  const p = u.native,
    registeredRoute = w.pathfinding.people.get(u.id)
  if (
    !p ||
    u.team !== 'blue' ||
    u.hp <= 0 ||
    u.ghost ||
    p.class !== 1 ||
    p.model < 2 ||
    p.model > 6 ||
    ![10, 17, 19].includes(p.state) ||
    p.vehicle ||
    p.flags2 & (1 | 0x80000 | 0x100000 | 0x800000) ||
    p.flags4 & 0x800 ||
    u.flight ||
    u.fight ||
    u.fighting ||
    u.casting ||
    u.lift ||
    u.entry ||
    u.builder ||
    u.inside !== null ||
    u.work !== null ||
    u.target !== null ||
    u.tree !== null ||
    u.harvest ||
    u.delivery ||
    u.vault ||
    u.attackReservation ||
    p.workFlags ||
    (registeredRoute && registeredRoute !== p) ||
    (u.path.length && registeredRoute !== p)
  )
    return false
  const ids = [p.immediateCommand, ...p.commands].filter(Boolean)
  // Area guards (11) and routes (25) are ordinary native queue owners as well.
  if (ids.some(id => ![3, 11, 25, 30].includes(w.buildingOrders.records[id]?.model ?? 0)))
    return false
  if (![0, 3, 11, 25, 30].includes(p.commandStatus)) return false
  // Empty legacy state10 has no native order owner. A genuine pending G may
  // have an empty queue after cancellation or exhausted allocation.
  return p.state !== 10 || ids.length > 0 || !!p.guardInputPending
}

// Only a consistent physical occupant of a normal school. This is not generic
// entry/state21 support, and admission never creates or changes a person owner.
function schoolGuardOwner(w: World, u: Unit) {
  const p = u.entry?.person,
    b = w.buildings.find(candidate => candidate.id === u.inside),
    registeredRoute = w.pathfinding.people.get(u.id),
    cell = w.objectCells.objects.get(u.id)
  if (
    !p ||
    u.native ||
    u.entry!.orders !== w.buildingOrders ||
    p.id !== u.id ||
    u.team !== 'blue' ||
    u.hp <= 0 ||
    u.ghost ||
    p.class !== 1 ||
    p.model < 2 ||
    p.model > 6 ||
    p.vehicle ||
    p.flags2 & (1 | 0x80000 | 0x100000) ||
    !(p.flags2 & 0x800000) ||
    p.flags4 & 0x800 ||
    u.flight ||
    u.fight ||
    u.fighting ||
    u.casting ||
    u.lift ||
    u.builder ||
    u.target !== null ||
    u.tree !== null ||
    u.harvest ||
    u.delivery ||
    u.vault ||
    u.attackReservation ||
    p.workFlags ||
    (registeredRoute && registeredRoute !== p) ||
    (cell && cell !== p) ||
    !b ||
    b.team !== 'blue' ||
    b.hp <= 0 ||
    b.progress !== 1 ||
    b.burn ||
    !['camp', 'temple', 'spyHut', 'firewarriorHut'].includes(b.kind) ||
    u.work !== b.id ||
    p.building !== b.id ||
    b.admission?.class !== 2 ||
    b.admission.occupants.filter(id => id === u.id).length !== 1
  )
    return null
  const orders = [p.immediateCommand, ...p.commands]
    .filter(Boolean)
    .map(id => w.buildingOrders.records[id])
  if (p.guardInputPending && (p.state === 21 || (p.state === 10 && p.substate === 13)))
    return p.commandStatus === 0 && orders.every(order => order?.model === 30) ? p : null
  if (p.state === 21) return p.commandStatus === 0 && !orders.length ? p : null
  if (p.state !== 10 || p.substate !== 13) return null
  return p.commandStatus === 8 &&
    orders.length > 0 &&
    orders.every(order => order?.model === 8 && order.a === b.id)
    ? p
    : null
}

export function guardShaman(w: World) {
  const shaman = w.units.find(u => u.team === 'blue' && canOrder(u) && isShaman(u))
  if (!shaman) return
  // Unit-array order is the port's established roster order, independent of
  // selection order. Native linked-list ordering is a remaining compatibility
  // boundary, observable in which follower gets slot0 when the pool is full.
  const selected = w.units.filter(u => w.selected.includes(u.id) && u.id !== shaman.id),
    guards = w.units.filter(
      u => u.team === 'blue' && u.native?.state === 10 && u.native.commandStatus === 30
    ),
    candidates = selected.length ? selected : guards,
    admissions = candidates.map(u => ({
      unit: u,
      person: ordinaryGuardOwner(w, u) ? u.native : schoolGuardOwner(w, u),
      legacy: canOrder(u) && w.selected.includes(u.id) && u.kind !== 'shaman',
    }))
  if (admissions.every(({ person }) => person)) {
    const people = admissions.map(({ unit: u, person }) => {
      const p = person!
      p.selectionFlags = (p.selectionFlags & ~128) | (w.selected.includes(u.id) ? 128 : 0)
      return p
    })
    const changed = guardShamanOrders(
      w.buildingOrders,
      people,
      shaman.id,
      orderEffects(w),
      (p, order) => anchorLiveShamanGuard(w, p, order),
      id => id
    )
    for (const p of changed) {
      p.guardInputPending = true
      w.units.find(u => u.id === p.id)!.guard = false
    }
    // 00443b40 changes the command queue without posting a notification.
    // Preserve active feedback when there was no order to give or release.
    if (!changed.length) return
    tell(
      w,
      selected.length
        ? 'Selected followers will guard your shaman.'
        : 'Your followers stop guarding your shaman.',
      'order'
    )
    return
  }
  // Busy owners retain their old adapter, without discarding an ordinary peer's
  // native owner. Snapshot both admissions before cleanup, then preserve roster
  // visit order: a busy release may free a slot for a later native allocation.
  if (!selected.length) return
  let shared = 0
  for (const { unit: u, person, legacy } of admissions) {
    if (person) {
      person.selectionFlags |= 128
      shared = replaceShamanGuardOrder(
        w.buildingOrders,
        person,
        shaman.id,
        shared,
        orderEffects(w),
        id => id
      )
      person.guardInputPending = true
      u.guard = false
    } else if (legacy) {
      const guard = !u.guard
      release(w, u)
      u.guard = guard
    }
  }
  tell(w, 'Selected followers will guard your shaman.')
}

// Ordinary owners whose retained queue/task can resume after state 43. Other
// live adapters and states are skipped rather than approximated; the complete
// list is in decomp/research/player-scatter.md (Port-only admission limits).
const scatterResumableOrders = [3, 7, 16, 18, 22, 25, 27, 28, 30]
function scatterOwner(w: World, u: Unit) {
  const p = u.native,
    registeredRoute = w.pathfinding.people.get(u.id)
  if (
    u.team !== 'blue' ||
    u.hp <= 0 ||
    u.ghost ||
    u.inside !== null ||
    u.flight ||
    u.fight ||
    u.casting ||
    u.lift ||
    u.entry ||
    u.builder ||
    u.work !== null ||
    u.tree !== null ||
    u.harvest ||
    u.delivery ||
    u.vault ||
    u.attackReservation ||
    (registeredRoute && registeredRoute !== p)
  )
    return null
  if (!p) return u.path.length || registeredRoute ? null : createLivePerson(w, u)
  if (
    p.class !== 1 ||
    ![1, 10, 17, 19, SCATTER_STATE].includes(p.state) ||
    p.guardInputPending ||
    p.workFlags ||
    p.flags2 & 0x80000 ||
    p.flags4 & 0x800
  )
    return null
  const ids = [p.immediateCommand, ...p.commands].filter(Boolean)
  return ids.every(id => scatterResumableOrders.includes(w.buildingOrders.records[id]?.model ?? 0))
    ? p
    : null
}

// Default D (005d61fc) -> process_cmd 0xc0 -> tribe command 0x7e (0x441c62).
// Visit the player's selected people in roster order. Each admitted person keeps
// its selection and queued orders, saves its state and initializes state 43.
// The port applies the queued tribe command at input time, before the next turn,
// matching the native per-tick order where commands precede person processing.
export function scatterSelected(w: World) {
  // land_flags_1 & 2 gates process_cmd stage 2; & 0x800 makes 0x479cf0 drop the command.
  if (w.paused || w.status !== 'playing' || w.inputMask || w.land.landFlags & 0x802) return 0
  const selected = new Set(w.selected)
  let count = 0
  for (const u of w.units) {
    if (!selected.has(u.id)) continue
    const p = scatterOwner(w, u)
    if (!p) continue
    p.selectionFlags |= 128
    if (!nativeScatterEligible(p)) continue
    u.native = p
    registerLivePerson(w, p)
    changeLivePersonState(w, u, SCATTER_STATE, p)
    count++
  }
  return count
}

// N (default record 005d6208 → action 0x62 → tribe command 0x68) for the player
// tribe. Unlike G it ignores the selection; see stopLivePatrols.
export function releasePlayerPatrols(w: World) {
  if (w.paused || w.status !== 'playing') return 0
  return stopLivePatrols(w, w.manaWorld.playerTribe)
}

export function disguiseSelectedSpies(w: World, tribe: number) {
  if (w.paused || w.status !== 'playing' || tribe < 0 || tribe > 3) return false
  const units = w.units.filter(
    u =>
      u.kind === 'spy' && canOrder(u) && w.selected.includes(u.id) && tribeForTeam(u.team) !== tribe
  )
  if (!units.length) return false
  for (const u of units) release(w, u)
  const order = emptyPersonOrder()
  writePersonOrder(order, 16, tribe, 0, 0)
  const result = appendLiveOrders(w, units, order, true)
  tell(
    w,
    result.accepted ? 'Your spies are preparing their disguises.' : 'No command slots available.'
  )
  return result.accepted
}

// 004b98f0(cell, tribe, allowMarker) for a packed native cell: the area-guard
// point predicate shared by Ctrl+Alt routes and Guard Post placement. Posts
// block only placement (allowMarker false), never an assignment.
export function guardPostPointAllowed(w: World, cell: number, allowMarker: boolean) {
  const index = guardPostLandIndex(cell),
    inCell = (p: Point) => {
      const n = nativePosition(w, p)
      return ((n.y & 65535) >> 9) * 128 + ((n.x & 65535) >> 9)
    }
  return areaGuardPointAllowed(
    {
      flags: w.land.flags[index],
      category: w.land.categories[index],
      building: w.land.buildingIds[index],
    },
    w.land.walkMasks[0],
    { x: (cell & 0xfe) << 8, y: cell & 0xfe00 },
    [
      ...w.trees
        .filter(t => t.logs > 0 && inCell(t) === index)
        .map(t => ({ class: 5, model: t.model })),
      ...w.shrines
        .filter(h => h.active && h.kind !== 'vault' && inCell(h) === index)
        .map(() => ({ class: 5, model: 9 })),
      ...guardPostCellObjects(w.secondaryEffects, cell),
    ],
    allowMarker
  )
}

// 004ba9b0(tribe, 1, 0, cell): every selected person (Shaman included) gets
// one shared command-11 record, a = cell and extents 6,6, at slot = chain
// index. Chain 0 clears the queue first; two or more route slots normalize to
// command 25. Without a selection or at chain 8 nothing changes.
function assignGuardPostFollowers(w: World, tribe: number, cell: number) {
  const chain = w.guardPostChain[tribe] ?? 0
  // Only the local player owns a browser selection (tribe +0x931).
  if (tribe !== w.manaWorld.playerTribe || chain >= GUARD_POST_CHAIN_LIMIT) return false
  const team = teamForTribe(tribe)
  const selected = w.units.filter(u => u.team === team && canOrder(u) && w.selected.includes(u.id))
  if (!selected.length) return false
  const units = selected.filter(u => acceptsPersonOrder(combatPerson(u), 11))
  for (const u of units) {
    const person = u.native ?? u.entry?.person ?? u.builder?.person,
      active = person ? (currentPersonOrder(w.buildingOrders, person)?.model ?? 0) : 0
    if ([17, 31, 32].includes(active)) continue
    if (!chain) releaseForPlayerOrder(w, u)
    else if (!person || ![3, 6, 7, 8, 10, 11, 13, 15, 19, 22, 25, 27, 28, 30].includes(active))
      release(w, u)
  }
  const order = emptyPersonOrder()
  writePersonOrder(order, 11, 0x606, cell, 0)
  if (units.length) appendLivePlayerOrders(w, units, order, !chain, chain)
  w.guardPostChain[tribe] = chain + 1
  return true
}

// Tribe command 0x62 (0x440822), applied at input time like the other player
// tribe commands: assign selected followers, scatter unselected idle people
// standing on the cell (state 43), then allocate the owner-local marker.
export function issueGuardPostCommand(w: World, tribe: number, cell: number) {
  cell &= 0xfefe
  if (guardPostPointAllowed(w, cell, true)) assignGuardPostFollowers(w, tribe, cell)
  const team = teamForTribe(tribe)
  for (const u of w.units) {
    // Only people standing on the cell (native cell chain); test it before the
    // browser owner adapter, which may create a native person.
    if (
      u.team !== team ||
      w.selected.includes(u.id) ||
      guardPostCell(u.native ?? nativePosition(w, u)) !== cell
    )
      continue
    const p = scatterOwner(w, u)
    if (
      !p ||
      p.selectionFlags & 128 ||
      guardPostCell(p) !== cell ||
      !(rules.personStateFlags[p.state] & 8) ||
      p.flags2 & 0x100000
    )
      continue
    u.native = p
    registerLivePerson(w, p)
    changeLivePersonState(w, u, SCATTER_STATE, p)
  }
  if (tribe === w.manaWorld.playerTribe && guardPostPointAllowed(w, cell, false))
    return allocateGuardPost(w, cell) !== null
  return false
}

// Tribe command 0x7a from a building-panel button without Shift (0049d9b0).
export function resetGuardPostChain(w: World, tribe = w.manaWorld.playerTribe) {
  if (tribe >= 0 && tribe < 4) w.guardPostChain[tribe] = 0
}

// process_cmd 0x77/0x78 for building-panel model 17 (004acbe2): a valid cell
// places (tribe command 0x62); a cell holding posts loses all of them;
// anything else is rejected. The caller owns sounds and leaving the mode.
export function guardPostClick(w: World, p: Point): 'placed' | 'removed' | 'rejected' {
  if (w.paused || w.status !== 'playing' || !w.unlockedGuardPost) return 'rejected'
  syncNativeTerrain(w)
  syncLandscapeObjects(w)
  const cell = guardPostCell(nativePosition(w, p))
  if (guardPostPointAllowed(w, cell, false)) {
    issueGuardPostCommand(w, w.manaWorld.playerTribe, cell)
    return 'placed'
  }
  if (removeGuardPostsInCell(w.secondaryEffects, cell)) return 'removed'
  return 'rejected'
}

// Action 0x7a (Shift+right release, predicate 004ff360): outside placement
// mode, delete the hovered post locally (004ef180). No tribe command.
export function removeHoveredGuardPost(w: World, p: Point) {
  if (w.paused || w.status !== 'playing' || w.inputMask || w.mode) return false
  const posts = guardPostsInCell(w.secondaryEffects, guardPostCell(nativePosition(w, p)))
  return !!posts.length && removeGuardPost(w.secondaryEffects, posts[0].slot)
}

export function placeBuilding(w: World, kind: BuildingKind, p: Point, retain = false) {
  if (w.paused || w.status !== 'playing') return false
  const spec = BUILDINGS.find(b => b.id === kind)
  if (
    !spec ||
    (kind === 'camp' && !w.unlockedCamp) ||
    (kind === 'tower' && !w.unlockedTower) ||
    (kind === 'temple' && !w.unlockedTemple) ||
    (kind === 'spyHut' && !w.unlockedSpyHut) ||
    (kind === 'firewarriorHut' && !w.unlockedFirewarriorHut) ||
    (kind === 'boatHouse' && !w.unlockedBoatHouse) ||
    (kind === 'balloonHut' && !w.unlockedBalloonHut)
  ) {
    tell(
      w,
      `Your shaman must discover the ${kind === 'temple' ? 'Temple' : kind === 'tower' ? 'Guard Tower' : kind === 'spyHut' ? 'Spy Training Hut' : kind === 'firewarriorHut' ? 'Firewarrior Training Hut' : kind === 'boatHouse' ? 'Boat House' : kind === 'balloonHut' ? 'Balloon Hut' : 'Warrior Training Hut'} at the vault.`
    )
    return false
  }
  const plan = buildingPlanPose(w, kind, p)
  p = browserPosition({ x: plan.anchorX, y: plan.anchorY })
  const error = placementError(w, kind, p)
  if (error) {
    tell(w, error)
    return false
  }
  const selected = w.units.filter(
    u => u.team === 'blue' && canOrder(u) && u.kind === 'brave' && w.selected.includes(u.id)
  )
  // 0043eb18 → 004b9190 → 004ba9b0 uses the current selection.
  // Idle Braves can only join later through the separate person visit.
  const tutorial = w.outcome.level === tutorialLevel
  const workers = (
    selected.length || tutorial
      ? selected
      : w.units.filter(
          u =>
            u.team === 'blue' &&
            canOrder(u) &&
            u.kind === 'brave' &&
            (u.work === null || u.inside !== null)
        )
  )
    .sort((a, b) => distance(a, p) - distance(b, p))
    .map(u => ({ u, path: findPath(w, u, p) }))
    .filter(a => a.path.length)
    .slice(0, rules.buildingMaxWorkers[buildingModel({ kind, level: 1 })])
  const b = addBuilding(w, 'blue', kind, p, false, {
    angle: (plan.angle * Math.PI) / 1024,
    plan: true,
  })
  b.builders = Array<number>(rules.buildingMaxWorkers[buildingModel(b)]).fill(0)
  if (workers.length)
    assignPlanCrew(
      w,
      b,
      workers.map(worker => worker.u)
    )
  if (!retain) w.mode = null
  tell(
    w,
    tutorial && !workers.length
      ? `${spec.name} planned. Select your Braves and click the plan to build.`
      : `${spec.name} planned. Braves will fetch ${spec.cost} logs from nearby trees.`
  )
  return true
}

function planOrder(w: World, b: Building) {
  const order = allocatePersonOrder(w.buildingOrders)
  if (order) writePersonOrder(w.buildingOrders.records[order], 6, b.id, 0, 0)
  return order
}

function startPlanOrder(w: World, u: Unit, order: number) {
  releaseForPlayerOrder(w, u)
  startLiveOrder(w, u, order)
  return startLiveConstructionOrder(w, u)
}

function assignPlanCrew(w: World, b: Building, workers: Unit[]) {
  const order = planOrder(w, b)
  if (!order) return
  for (const u of workers) if (startPlanOrder(w, u, order)) route(w, u, entrance(w, b), true)
}

// 004d9bd0, reached after the resting controller. The first nearby
// plan below the automatic worker threshold wins, including the boundary.
export function joinTutorialPlan(w: World, u: Unit) {
  const p = u.native
  if (
    w.manaWorld.gameFlags & 0x24 ||
    u.team !== 'blue' ||
    u.kind !== 'brave' ||
    !p ||
    p.vehicle ||
    !(rules.personStateFlags[p.state] & 2) ||
    p.stateObject < 256 ||
    !canOrder(u)
  )
    return
  const radius = w.manaTribes[0].playerType === 1 ? 48 : 16
  const origin = guardPostCell(p)
  // 004ed8a0 prepends the new site. addBuilding appends it instead.
  for (let i = w.buildings.length - 1; i >= 0; i--) {
    const b = w.buildings[i]
    if (b.team !== u.team || b.hp <= 0 || b.progress >= 1 || !b.builders) continue
    if (b.builders.filter(Boolean).length >= rules.buildingTimeoutWorkers[buildingModel(b)])
      continue
    const site = guardPostCell(b.anchor ?? nativePosition(w, b))
    if (cellDistanceSquared(origin, site) > radius * radius) continue
    assignPlanCrew(w, b, [u])
    return
  }
}

function insideLivePrison(w: World, shaman: Unit) {
  const prisonId = shaman.inside
  return (
    prisonId !== undefined &&
    prisonId !== null &&
    w.buildings.some(b => b.id === prisonId && b.hp > 0 && b.kind === 'prison')
  )
}

// Ordinary card selection (0049e61d → 0040a3f0) checks the current cell.
// A Move can clear inside before the Shaman leaves the Prison footprint.
export function ordinaryCaptiveBlastBlocked(w: World, spell: Spell) {
  if (spell !== 'blast' || w.manaWorld.gameFlags & 32) return false
  const caster = w.units.find(u => u.team === 'blue' && canOrder(u) && isShaman(u))
  return (
    !!caster &&
    (insideLivePrison(w, caster) || selectionBuilding(w, nativePosition(w, caster))?.model === 19)
  )
}

// Shared browser target adapter: cursor feedback and click rejection must agree.
export function spellTargetError(w: World, spell: Spell, p: Point) {
  const spec = SPELLS.find(s => s.id === spell),
    shaman = w.units.find(u => u.team === 'blue' && canOrder(u) && isShaman(u))
  if (!spec) return { code: -1, message: '' }
  if (!shaman) return { code: -1, message: 'Your shaman is reincarnating.' }
  // Direct targeting outside captivity is separate from selecting the card.
  if (spell === 'blast' && !(w.manaWorld.gameFlags & 32) && insideLivePrison(w, shaman))
    return { code: -1, message: 'Your shaman must escape the Prison before casting Blast.' }
  if (
    shaman.lift > 0 ||
    shaman.casting ||
    !canShamanCast(w.castingTribes[0], w.manaTribes[0].playerType, {
      state: shaman.native?.state === 22 ? 22 : 0,
      flags2: 0,
      flags4: 0,
    })
  )
    return { code: -1, message: 'Your shaman must finish her current action.' }
  if (!spellInRange(w, shaman, spec.model, p))
    return { code: -2, message: 'Beyond your reach. Move your shaman closer.' }
  const target = nativePosition(w, p),
    targetCell = ((target.y & 65535) >> 9) * 128 + ((target.x & 65535) >> 9)
  if (spell === 'bridge') {
    const terrainFlags = rules.terrainCategoryFlags[w.land.categories[targetCell] & 15],
      owner = unitAnimationSource(shaman) ?? shaman.native,
      // Alternate-mode origin ownership is separate; preserve its current path.
      vehicle = w.manaWorld.gameFlags & 32 ? 0 : (owner?.vehicle ?? 0)
    if (!landBridgeTargetAllowed(w.castingTribes[0].flags, vehicle, terrainFlags))
      return {
        code: -3,
        bridge: {
          cell: ((target.x >>> 8) & 254) | (target.y & 0xfe00),
          vehicle,
          terrainFlags,
          flags4: owner?.flags4 ?? 0,
        },
        message:
          terrainFlags & 2
            ? 'Land Bridge must target dry terrain.'
            : 'Your shaman must leave her vehicle to cast Land Bridge.',
      }
  }
  return null
}

// 004ff090 / 004ac45b. The Tutorial explicitly teaches automatic
// casting. Alt inverts Autocast on release, Ctrl retains targeting.
function canApproach(w: World, spell: string): spell is 'blast' | 'lightning' {
  return (
    w.outcome.level === tutorialLevel &&
    (spell === 'lightning' || (spell === 'blast' && !(w.manaWorld.gameFlags & 32)))
  )
}

export function tutorialSpellApproach(w: World, spell: string, target: Point) {
  return canApproach(w, spell) && spellTargetError(w, spell, target)?.code === -2
}

// 0043e8e0 case 0x6e. Capture the unsnapped target and spell byte on
// the Shaman, independently of subsequent selection or camera changes.
function approachSpell(
  w: World,
  u: Unit,
  spell: 'blast' | 'lightning',
  target: Point,
  auto: boolean
) {
  const p = u.native ?? createLivePerson(w, u)
  if (
    u.inside !== null ||
    u.flight ||
    u.fight ||
    u.entry ||
    p.vehicle ||
    p.flags4 & 128 ||
    p.flags2 & (0x100000 | 0x800000)
  )
    return false
  release(w, u, false, true)
  u.native = p
  registerLivePerson(w, p)
  const point = nativePosition(w, target)
  p.goalX = point.x & 65535
  p.goalY = point.y & 65535
  p.animationMode = (spell === 'blast' ? 2 : 3) | (auto ? 128 : 0)
  changeLivePersonState(w, u, 38)
  return true
}

// 004d32b0 case 0x25 calls 004df670 after person physics. The
// on-foot branch sets a direct destination once and checks range every
// fourth person visit. Allocation waits another visit.
export function stepTutorialSpellApproach(w: World, u: Unit, p: LivePerson) {
  stepLivePhysics(w, u, p)
  if (p.state !== 38) return
  const spell = (p.animationMode & 127) === 2 ? 'blast' : 'lightning'
  const point = { x: p.goalX, y: p.goalY }
  const animate = (row: number) =>
    setPersonAnimationRow(p, row, (_, object) => setLivePersonAnimation(w, p, object))
  if (p.substate === 0) {
    if (p.flags2 & 0x40000000) {
      p.flags2 &= ~0x40000000
      p.speed = randomPersonSpeed(w, p)
      animate(p.cargo ? 5 : 1)
      setDirectPersonDestination(w.motionRoutes, p, point)
    }
    if (!(p.counter & 3) && !spellTargetError(w, spell, browserPosition(point))) {
      p.substate = p.animationMode & 128 ? 2 : 1
      p.flags2 |= 0x40000000
    }
    return
  }
  if (p.substate === 2) {
    if (p.flags2 & 0x40000000) {
      p.flags2 &= ~0x40000000
      // 004dfa25 clears the target record. Unlike an in-range Blast,
      // an approach fires at the captured cell even if a person moves.
      if (w.shots[spell] > 0) {
        fireSpell(w, u, spell, browserPosition(point))
        return
      }
      p.timer = 8
    }
    p.timer--
    if (!p.timer) {
      p.substate = 1
      p.flags2 |= 0x40000000
    }
    return
  }
  setPersonAnchor(p, p)
  changeLivePersonState(w, u, 10)
  p.speed = 0
  animate(p.cargo ? 4 : 0)
  setDirectPersonDestination(w.motionRoutes, p, p)
  p.turnAngle = p.heading
  p.flags2 |= 0x1080
}

// Ctrl release retains the spell after accepting the input record.
export function cast(
  w: World,
  spell: Spell,
  p: Point,
  personId?: number,
  retain = false,
  invertAutocast = false
) {
  if (w.paused || w.status !== 'playing') return false
  const direct =
    personId !== undefined && blastPersonTargeting(spell, w.manaWorld.gameFlags)
      ? blastPersonPosition(w, personId, nativePosition)
      : null
  if (direct) p = browserPosition(direct)
  const error = spellTargetError(w, spell, p)
  if (error?.code === -1) {
    if (error.message) tell(w, error.message)
    return false
  }
  if (w.shots[spell] <= 0) {
    if (
      spell === 'blast' &&
      w.outcome.level === tutorialLevel &&
      !(w.manaWorld.spells[0].available & 4)
    ) {
      tell(w, 'No Blast shots left.')
      return false
    }
    tell(
      w,
      spell === 'blast'
        ? 'Blast is charging. Braves working or inside huts generate more mana.'
        : spell === 'flatten' ||
            spell === 'erosion' ||
            spell === 'swamp' ||
            spell === 'firestorm' ||
            spell === 'earthquake' ||
            spell === 'volcano' ||
            spell === 'convertWild' ||
            spell === 'hypnotise' ||
            spell === 'ghostArmy' ||
            spell === 'tornado' ||
            spell === 'shield' ||
            spell === 'invisibility' ||
            spell === 'swarm'
          ? `${SPELLS.find(s => s.id === spell)!.name} is not available in this mission.`
          : 'Worship the stone head to receive this spell.'
    )
    return false
  }
  const shaman = w.units.find(u => u.team === 'blue' && canOrder(u) && isShaman(u))!
  if (error) {
    // Hover and approach are pure. Only a release with a shot available
    // submits the warnings, and never changes the last ordinary order.
    if (error.bridge && !(w.manaWorld.gameFlags & 32)) {
      const { cell, vehicle, flags4, terrainFlags } = error.bridge
      if (!(w.castingTribes[0].flags & 0x80000))
        landBridgeWarnings(terrainFlags, vehicle, flags4, (flags, id) =>
          requestFixedNotice(w, flags, id, cell)
        )
      if (!w.routeNotice) tell(w, error.message, 'order')
      return false
    }
    if (
      error.code === -2 &&
      canApproach(w, spell) &&
      approachSpell(w, shaman, spell, p, !invertAutocast)
    ) {
      if (!retain) w.mode = null
      return true
    }
    tell(w, error.message)
    return false
  }
  fireSpell(w, shaman, spell, p, direct ? personId : undefined)
  if (!retain) w.mode = null
  return true
}

function fireSpell(w: World, shaman: Unit, spell: Spell, p: Point, personId?: number) {
  const person =
    shaman.fight?.motion ?? shaman.native ?? shaman.entry?.person ?? shaman.builder?.person
  release(w, shaman)
  // Releasing a browser fight/task must not discard its native animation phase.
  if (person) shaman.native = person
  const stockBefore = w.shots[spell] & 15
  beginCast(w, shaman, spell, p, personId)
  // Player stock command 0x51 also spends its active gift marker.
  if (w.giftStocks && (w.shots[spell] & 15) === stockBefore - 1) {
    const active = w.giftStocks[spell] ?? 0
    if (active > 0) w.giftStocks[spell] = active - 1
  }
}

export function buildingDoor(b: Building) {
  const point = buildingOutsidePoint(buildingPose(b))
  return browserPosition(point)
}

export function entrance(w: World, b: Point, radius = 4) {
  if ('level' in b && 'team' in b && 'kind' in b && 'angle' in b) {
    return buildingDoor(b as Building)
  }
  const angle = 'angle' in b ? Number(b.angle) : 0
  // Native model doors face -Z. Reflect both the model and the native map coordinates.
  if ('angle' in b) return { x: b.x - Math.sin(angle) * radius, z: b.z + Math.cos(angle) * radius }
  return (
    Array.from({ length: 16 }, (_, i) => ({
      x: b.x + Math.sin((i * Math.PI) / 8) * radius,
      z: b.z + Math.cos((i * Math.PI) / 8) * radius,
    })).find(p => walkable(w.terrain, p)) ?? b
  )
}

type CommandPoint = Point & { id?: number }
type CommandModifiers = { ctrlKey?: boolean; shiftKey?: boolean; altKey?: boolean }

// Input acceptance is separate from later route/allocation success.
export function command(w: World, p: CommandPoint, modifiers: CommandModifiers = {}) {
  return dispatchCommand(w, p, modifiers)
}

type OrdinaryMoveRelease =
  | { kind: 'cancelled' }
  | { kind: 'owned-unmodified-release'; point: CommandPoint }

// Private opt-in seam. Its caller must establish current-world/pointer
// ownership, an unmodified canvas release and actual cancellation.
export function commandWithOrdinaryMoveSelection(
  w: World,
  release: OrdinaryMoveRelease,
  keepSelected: boolean
) {
  if (release.kind === 'cancelled' || w.mode || w.inputMask || !w.selected.length)
    return { accepted: false, finalized: false }
  let finalized = false
  const accepted = dispatchCommand(w, release.point, {}, () => {
    finalized = true
    if (!keepSelected) cancelInteraction(w)
  })
  return { accepted, finalized }
}

function dispatchCommand(
  w: World,
  p: CommandPoint,
  modifiers: CommandModifiers,
  finalizeOrdinaryMove?: () => void
) {
  if (w.paused || w.status !== 'playing') return false
  syncNativeTerrain(w)
  syncLandscapeObjects(w)
  const context = liveCommandContext(w, p, modifiers)
  if (!context?.enabled) return false
  const { model } = context
  w.lastOrderTurn = w.turn
  // 004aa97e records the issued destination alongside the turn. Mode 9 reads it at 0044dad1.
  const destination = nativePosition(w, p)
  w.lastOrderCell = ((destination.x >>> 8) & 255) | (destination.y & 0xff00)
  // Every player order packet reaches 00444f60, which snapshots the selection
  // (00435c10) whether or not any follower accepts the order.
  recordPreviousSelection(w)
  const sharedVehicleMovement =
    model === 3 &&
    w.units.some(
      u =>
        w.selected.includes(u.id) &&
        u.native?.vehicle &&
        w.vehicles.some(v => v.id === u.native!.vehicle && v.active && [1, 3].includes(v.model))
    )
  const sharedBoarding =
    model === 22 &&
    context.vehicle &&
    w.units
      .filter(u => canOrder(u) && w.selected.includes(u.id))
      .every(u => {
        const person = u.native ?? u.entry?.person ?? u.builder?.person
        if (!person?.vehicle) return true
        // Native player input retains an existing passenger. Only an exact,
        // living registered seat owner enters this already-supported controller.
        const vehicle = w.vehicles.find(v => v.id === person.vehicle && v.active),
          slot = vehicle?.passengers.indexOf(u.id) ?? -1
        return (
          u.hp > 0 &&
          u.native === person &&
          person.id === u.id &&
          person.class === 1 &&
          !(person.flags2 & 1) &&
          vehicle &&
          person.vehicle === vehicle.id &&
          slot !== -1 &&
          slot < rules.vehicleCapacity[vehicle.model] &&
          w.objectCells.objects.get(u.id) === person
        )
      })
  if (model === 22 && context.vehicle && !sharedBoarding) {
    const point = browserPosition(vehicleExitTarget(w, context.vehicle)),
      units = w.units.filter(
        u => canOrder(u) && w.selected.includes(u.id) && acceptsPersonOrder(combatPerson(u), 22)
      ),
      order = allocatePersonOrder(w.buildingOrders)
    if (order)
      Object.assign(w.buildingOrders.records[order], {
        model: 22,
        a: context.vehicle.id,
        b: ((context.vehicle.x >>> 8) & 255) | (context.vehicle.y & 0xff00),
      })
    let count = 0
    for (const u of units) {
      if (!order) continue
      releaseForPlayerOrder(w, u)
      const path = planLivePath(w, u, point, undefined, false, true)
      if (!path) continue
      u.native = path
      attachPersonOrder(w.buildingOrders, path, order, 0, orderEffects(w))
      path.commandStatus = 3
      path.state = 10
      path.speed = randomPersonSpeed(w, path)
      acceptLivePath(w, u, path)
      registerLivePerson(w, path)
      changeLivePersonState(w, u, 10)
      // Route setup can board before publishing its final native person.
      if (path.vehicle === context.vehicle.id) syncLiveVehiclePassengers(w, context.vehicle)
      count++
    }
    const name = rules.vehicleRestFlags[context.vehicle.model] & 1 ? 'Balloon' : 'Boat'
    tell(w, count ? `Followers are boarding the ${name}.` : `No land route to the ${name}.`)
    return true
  }
  const queuedBuilding =
    [6, 8, 10].includes(model) &&
    context.building &&
    [
      'hut',
      'camp',
      'tower',
      'temple',
      'spyHut',
      'firewarriorHut',
      'boatHouse',
      'balloonHut',
    ].includes(context.building.kind)
  // 0x444f60 finalizes a plain ground Dismantle click in the same shared
  // pool as staged clicks. Admit ordinary completed Huts without migrating
  // resident, busy, transport or other building owners here.
  const plainHutDismantle =
    model === 10 &&
    !modifiers.ctrlKey &&
    !modifiers.shiftKey &&
    !modifiers.altKey &&
    !w.orderCursor &&
    context.building?.team === 'blue' &&
    context.building.kind === 'hut' &&
    context.building.progress === 1 &&
    w.units.every(
      u =>
        !w.selected.includes(u.id) ||
        !canOrder(u) ||
        u.kind !== 'brave' ||
        (u.inside === null &&
          u.work === null &&
          u.target === null &&
          u.tree === null &&
          !u.entry &&
          !u.builder &&
          !u.native?.vehicle &&
          !u.guard &&
          !u.flight &&
          !u.lift &&
          !u.fight &&
          !u.casting)
    )
  const queuedTree =
    model === 7 && context.tree && !!(rules.sceneryResourceFlags[context.tree.model] & 4)
  if (
    model === 8 &&
    context.building &&
    ['camp', 'temple', 'spyHut', 'firewarriorHut'].includes(context.building.kind) &&
    !modifiers.ctrlKey &&
    !w.orderCursor
  ) {
    const units = w.units.filter(u => u.hp > 0 && w.selected.includes(u.id)),
      input = playerOrderInput(8, 0, false, modifiers.shiftKey, modifiers.altKey),
      order = emptyPersonOrder()
    writePersonOrder(order, 8, context.building.id, 0, input.flags)
    const result = replaceLiveTrainingOrders(w, units, order)
    for (const person of selectionPeople(w))
      person.selectionFlags = (person.selectionFlags & ~1) | (person.selectionFlags >>> 7)
    if (input.deselect) cancelInteraction(w)
    const trained = {
      camp: 'warriors',
      temple: 'preachers',
      spyHut: 'spies',
      firewarriorHut: 'firewarriors',
    }
    let message = 'No command slots available.'
    if (result.accepted) {
      message = 'No selected followers can take this order.'
      if (result.count)
        message = `Braves sent to train as ${trained[context.building.kind as keyof typeof trained]}.`
    }
    tell(w, message)
    return true
  }
  if (
    model === 11 ||
    model === 13 ||
    model === 15 ||
    model === 19 ||
    model === 30 ||
    model === 33 ||
    plainHutDismantle ||
    sharedBoarding ||
    sharedVehicleMovement ||
    ((model === 3 || model === 27 || model === 28 || queuedBuilding || queuedTree) &&
      (modifiers.ctrlKey || w.orderCursor))
  ) {
    const slot = w.orderCursor
    const input = playerOrderInput(
      model,
      slot,
      modifiers.ctrlKey,
      modifiers.shiftKey,
      modifiers.altKey
    )
    const units = w.units.filter(
      u =>
        w.selected.includes(u.id) &&
        (model === 13
          ? acceptsGroundSpySabotage(w, u)
          : canOrder(u) && acceptsPersonOrder(combatPerson(u), model))
    )
    if (!units.length) {
      tell(w, 'No selected followers can take this order.')
      return true
    }
    // Only release the old controller when beginning a new sequence or replacing
    // an order whose ownership has not yet migrated to the shared queue.
    for (const u of units) {
      const person = u.native ?? u.entry?.person ?? u.builder?.person,
        active = person ? (currentPersonOrder(w.buildingOrders, person)?.model ?? 0) : 0
      if (
        ![17, 31, 32].includes(active) &&
        (!slot || !person || ![3, 6, 7, 8, 10, 11, 13, 15, 19, 22, 25, 27, 28, 30].includes(active))
      ) {
        release(w, u, model === 33)
        if (model === 33 && person) u.native = person
      }
    }
    const order = emptyPersonOrder(),
      to = nativePosition(w, p)
    let first =
      context.person?.id ?? context.building?.id ?? context.shrine?.id ?? context.vehicle?.id ?? 0
    // Ctrl+Alt route points carry zero drag extents (0x4382c8 without drag mode 2).
    if (model === 19 || model === 11) first = 0
    // Shift or Ctrl+Alt over the player's own Shaman: command 30 saves her identity.
    else if (model === 30) first = p.id!
    else if (model === 7) first = rules.sceneryResourceFlags[context.tree!.model] & 16 ? 1 : 2
    writePersonOrder(order, model, first, ((to.x >>> 8) & 255) | (to.y & 0xff00), input.flags)
    const result = appendLivePlayerOrders(w, units, order, slot === 0)
    if (model === 15 && result.accepted && context.building)
      for (const u of units) {
        const person = u.native ?? u.entry?.person ?? u.builder?.person
        if (!person || currentPersonOrder(w.buildingOrders, person)?.model !== 15) continue
        u.target = context.building.id
      }
    if (model === 28 && result.accepted)
      for (const u of units) {
        const person = u.native ?? u.entry?.person ?? u.builder?.person
        if (!person || currentPersonOrder(w.buildingOrders, person)?.model !== 28) continue
        u.target = context.person!.id
        route(w, u, context.person!, true)
      }
    for (const p of selectionPeople(w, model === 13 ? units : w.units))
      p.selectionFlags = (p.selectionFlags & ~1) | (p.selectionFlags >>> 7)
    w.orderCursor = input.nextCursor
    if (input.deselect) cancelInteraction(w)
    tell(
      w,
      result.accepted
        ? result.count
          ? plainHutDismantle
            ? 'Braves assigned to dismantle the building and recover timber.'
            : 'Your followers are on the move.'
          : 'No followers can take this order.'
        : 'No command slots available.'
    )
    return true
  }
  // Staged and vehicle Move paths were handled earlier. Limit this to
  // ordinary clean ground and do not alter their existing behavior.
  const plainMove =
    model === 3 && !w.orderCursor && !modifiers.ctrlKey && !modifiers.altKey && !modifiers.shiftKey
  const combatFlightMove =
    plainMove && w.units.some(u => u.flight?.state === 29 && w.selected.includes(u.id))
  const to = model === 3 && !w.orderCursor ? destination : undefined
  const index = to ? ((to.y & 65535) >> 9) * 128 + ((to.x & 65535) >> 9) : -1
  const ownsOrdinaryMove =
    to &&
    isStaySelectedDryTarget(
      p.id,
      context,
      { flags: w.land.flags[index], category: w.land.categories[index] },
      w.land.walkMasks[0],
      to
    )
  const plainDryMove = combatFlightMove && ownsOrdinaryMove
  // Non-ground commands retain their existing controller until mixed queues are live.
  w.orderCursor = 0
  const shrine = model === 27 || model === 33 ? context.shrine : undefined
  const friendly = [6, 8, 10].includes(model) ? context.building : undefined
  const enemy = model === 28 ? context.person : undefined
  const tree = model === 7 ? context.tree : undefined
  const dismantling = model === 10
  const headOrder = shrine && shrine.kind !== 'vault' ? worshipOrder(w, shrine) : 0
  const moveOrder =
    !shrine && !friendly && !enemy ? movementOrder(w, nativePosition(w, tree ?? p)) : 0
  if (
    (shrine && shrine.kind !== 'vault' && !headOrder) ||
    (!shrine && !friendly && !enemy && !moveOrder)
  ) {
    tell(w, 'No command slots available.')
    return true
  }
  const aboardAttack: Unit[] = []
  let constructionOrder = 0
  let count = 0,
    constructionFull = false,
    attackOrdersFull = false
  if (friendly && friendly.progress < 1 && !dismantling) constructionWorkers(w, friendly)
  const recipients = w.units.filter(u => canOrder(u) && w.selected.includes(u.id))
  for (const u of recipients) {
    if (!acceptsPersonOrder(combatPerson(u), model)) continue
    if (
      friendly &&
      (friendly.progress < 1 ||
        ![
          'hut',
          'camp',
          'tower',
          'temple',
          'spyHut',
          'firewarriorHut',
          'boatHouse',
          'balloonHut',
        ].includes(friendly.kind)) &&
      u.kind !== 'brave'
    )
      continue
    if (
      friendly &&
      friendly.progress < 1 &&
      !dismantling &&
      !friendly.builders!.includes(u.id) &&
      !friendly.builders!.includes(0)
    ) {
      constructionFull = true
      continue
    }
    const goal = shrine
      ? headOrder
        ? browserPosition(worshipApproach(worshipHeadPose(w, shrine)))
        : entrance(w, shrine, 2)
      : friendly
        ? entrance(w, friendly)
        : enemy && 'progress' in enemy
          ? entrance(w, enemy)
          : (enemy ?? tree ?? p)
    const order = moveOrder || headOrder,
      path = moveOrder ? null : planLivePath(w, u, goal)
    if (!moveOrder && !path) continue
    const person = u.native
    if (
      enemy &&
      person?.vehicle &&
      ![4, 6].includes(person.model) &&
      w.objectCells.objects.get(u.id) === person &&
      w.vehicles.some(v => v.id === person.vehicle && v.active && v.passengers.includes(u.id))
    ) {
      // Admission is unchanged. Plain and staged packets both own command 28;
      // only the player-input staging bit differs (0x444f60/0x435cb0).
      releasePersonRoute(w.motionRoutes, path!)
      aboardAttack.push(u)
      continue
    }
    // The Tutorial checks current command 6 at each reminder visit.
    // Allocate once, after the first eligible Brave has a route to the plan.
    if (model === 6 && friendly && friendly.progress < 1 && w.outcome.level === tutorialLevel) {
      constructionOrder ||= planOrder(w, friendly)
      if (!constructionOrder) {
        releasePersonRoute(w.motionRoutes, path!)
        tell(w, 'No command slots available.')
        return true
      }
      if (startPlanOrder(w, u, constructionOrder)) {
        acceptLivePath(w, u, path)
        count++
      } else releasePersonRoute(w.motionRoutes, path!)
      continue
    }
    if (friendly && friendly.progress < 1 && !dismantling) assignBuilder(friendly.builders!, u.id)
    if (plainDryMove && moveOrder && replaceCombatFlightMove(w, u, moveOrder)) {
      count++
      continue
    }
    releaseForPlayerOrder(w, u)
    if (order) {
      if (path) releasePersonRoute(w.motionRoutes, path)
      startLiveOrder(w, u, order)
    } else acceptLivePath(w, u, path)
    u.work = shrine?.id ?? friendly?.id ?? null
    if (friendly && friendly.progress < 1 && !dismantling)
      u.builder = { task: BuilderTask.Approach, busy: 0, phase: 0, restart: true }
    u.target = enemy?.id ?? null
    u.tree = tree?.id ?? null
    if (shrine?.kind === 'vault')
      u.vault = { head: shrine.id, phase: 1, entering: true, remaining: 0 }
    count++
  }
  if (enemy && aboardAttack.length) {
    const input = playerOrderInput(28, 0, false, modifiers.shiftKey, modifiers.altKey),
      order = emptyPersonOrder(),
      to = nativePosition(w, enemy)
    for (const u of aboardAttack) release(w, u)
    writePersonOrder(order, 28, enemy.id, ((to.x >>> 8) & 255) | (to.y & 0xff00), input.flags)
    const result = appendLiveOrders(w, aboardAttack, order, true)
    attackOrdersFull = !result.accepted
    if (result.accepted)
      for (const u of aboardAttack) {
        if (!u.native || currentPersonOrder(w.buildingOrders, u.native)?.model !== 28) continue
        u.target = enemy.id
        route(w, u, enemy, true)
        count++
      }
    for (const u of aboardAttack)
      if (u.native)
        u.native.selectionFlags = (u.native.selectionFlags & ~1) | (u.native.selectionFlags >>> 7)
    if (input.deselect) cancelInteraction(w)
  }
  // A sent packet finalizes outside the recipient loop. A packet that
  // never allocated (early return above) has no proven browser-side send.
  if (ownsOrdinaryMove && moveOrder) finalizeOrdinaryMove?.()
  let message = 'No land route. Bring your shaman to the shore and make a Land Bridge.'
  if (count) {
    message = 'Your followers are on the move.'
    if (dismantling) message = 'Braves assigned to dismantle the building and recover timber.'
    else if (shrine) {
      let requirement: string
      if (shrine.kind === 'vault') requirement = 'Only your shaman can learn its secrets.'
      else if (shrine.mode === 3) requirement = 'Only your shaman can worship here.'
      else if (shamanOnlyWorshipWork(shrine))
        requirement = 'Only your shaman can fill the worship meter.'
      else if (shrine.required === 1) requirement = 'One follower is enough.'
      else requirement = `${shrine.required} followers are required.`
      message = `Worshipping ${shrine.name}. ${requirement}`
    } else if (friendly) {
      if (friendly.progress < 1) message = 'Braves assigned to construction.'
      else if (friendly.kind === 'camp') message = 'Braves sent to train as warriors.'
      else if (friendly.kind === 'temple') message = 'Braves sent to train as preachers.'
      else if (friendly.kind === 'spyHut') message = 'Braves sent to train as spies.'
      else if (friendly.kind === 'firewarriorHut') message = 'Braves sent to train as firewarriors.'
      else if (friendly.kind === 'boatHouse') message = 'Braves sent to build a Boat.'
      else if (friendly.kind === 'balloonHut') message = 'Braves sent to build a Balloon.'
      else if (friendly.kind === 'tower') message = 'Followers sent to occupy the guard tower.'
      else message = 'Braves sent to live in the hut.'
    } else if (enemy) message = 'Your followers march to battle.'
  } else if (attackOrdersFull) message = 'No command slots available.'
  else if (constructionFull) message = 'This building already has its full construction crew.'
  else if (shrine?.kind === 'vault')
    message = 'Select your shaman to worship the Vault of Knowledge.'
  // 00437010 resolves a direct tree hit to 7 for Braves. Loose logs
  // and mixed groups keep their existing presentation.
  const gatherTree =
    tree &&
    p.id === tree.id &&
    tree.model >= 1 &&
    tree.model <= 6 &&
    recipients.every(u => u.team === 'blue' && u.kind === 'brave')
  // 004aa8b0 and 00444f60 acknowledge these releases with a marker or
  // target and sound. Keep the text for assistive technology only.
  const ordinaryOrder =
    count > 0 &&
    !modifiers.altKey &&
    (ownsOrdinaryMove ||
      gatherTree ||
      (model === 27 && headOrder > 0) ||
      (enemy && p.id === enemy.id && aboardAttack.length === 0))
  tell(w, message, ordinaryOrder ? 'order' : 'banner')
  return true
}
