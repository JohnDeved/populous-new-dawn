import { clearanceDecorations, clearanceRefsInCell } from './removable-clearance.ts'
import { liveBuildingShape } from './live-building-shapes.ts'
import { timberPhaseObjects } from './timber-phase-index.ts'
import {
  tribeForTeam,
  type Building,
  type Point,
  type Tree,
  type Unit,
  type World,
} from './world-types.ts'
import { buildingHp, unitSpeed } from './world-rules.ts'
import { breedingWork } from './world-state.ts'
import { short, positionDistance } from './native-math.ts'
import rules from './original-rules.json' with { type: 'json' }
import { requestDockLane, changedBuildingGround, debrisModels } from './building-runtime.ts'
import { timberCell } from './construction-runtime.ts'
import {
  buildingFootprintCells,
  buildingGradeVertices,
  buildingInsidePoint,
  buildingModel,
  buildingOutsidePoint,
  buildingPose,
} from './building-shapes.ts'
import {
  collisionWorld,
  createLivePerson,
  setLivePersonAnimation,
  stepLiveBuilderPhysics,
  type LivePerson,
} from './live-people.ts'
import { nativePersonModel } from './live-combat.ts'
import { currentPersonOrder, hasFollowingPersonOrder, type PersonOrder } from './person-orders.ts'
import { buildingExitPoint } from './building-occupants.ts'
import { looseTimberPosition } from './loose-timber-placement.ts'
import { deleteCellObject, moveObjectInCells, removeObjectFromCell } from './object-cells.ts'
import { turnPerson } from './person-motion.ts'
import {
  clearLivePath,
  probeLivePathCost,
  buildLiveResourceRoute,
  replanLivePath,
} from './live-pathfinding.ts'
import { acquireQueuedResource } from './queued-resource-search.ts'
import { releasePersonRoute, setDirectPersonDestination } from './person-routes.ts'
import { browserPosition, distance } from './world-coordinates.ts'
import { buildingDoor, entrance, findPath, route } from './live-command.ts'
import { BuilderTask } from './building-workers.ts'
import { stepBuildingFetch, type FetchSite, type FetchEffects } from './building-fetch.ts'
import {
  findTimber,
  looseTimberInCell,
  orderedTimberCells,
  refreshTimberSearch,
  stepTimberSearches,
  type TimberSearch,
  type TimberSearchWorld,
} from './timber-search.ts'
import {
  assignTimberRecipient,
  dropCarriedTimber,
  releaseTimberReservation,
  reserveTimber,
  startTimberHarvest,
  stepTimberHarvest,
  timberRecipients,
  timberTransfer,
  type TimberSite,
} from './timber.ts'
import { depleteTree, sound } from './world-effects.ts'
import { queuedTimberPerson } from './unit-animation-source.ts'
import { changeBuildingWork } from './building-damage.ts'
import {
  stepBuildingPeople,
  stepBuildingScenery,
  type ClearingPerson,
} from './building-clearing.ts'
import { restingCellAvailable } from './resting-slots.ts'
import { release } from './world-tasks.ts'
import { stepBuildingLevel } from './building-preparation.ts'
import {
  nearBuildingPoint,
  stepBuildingApproach,
  stepBuildingDeparture,
  stepBuildingWork,
} from './building-work.ts'
import { faceTribe, recoverPersonMovement, setPersonAnimationRow } from './person-state.ts'
import { hutUpgradeTimber, looseWoodInCell } from './hut-upgrade.ts'
import { nativePosition } from './world-terrain-runtime.ts'
import { personStepCollision } from './person-collision.ts'

// Native slots retain registration order. Browser work orders supply eligibility
// until the complete native person/plan command ownership is connected.

export function completeBuildingConstruction(w: World, b: Building) {
  if (!b.upgrading && !b.damageState) {
    w.stats.built++
    // 0x4049d0 requests the positional bell when model 13 enters completed state.
    if (b.kind === 'boatHouse') {
      requestDockLane(w, b)
      sound(w, 0xd7, b)
    }
  }
  b.upgrading = false
  if (b.kind === 'hut') b.timer = short(breedingWork(w, b) - 54)
}

function builderPerson(w: World, u: Unit) {
  const task = u.builder!
  task.person ??= u.native ?? createLivePerson(w, u)
  return task.person
}

export function adoptLiveBuilderMotion(w: World, u: Unit) {
  const p = builderPerson(w, u)
  // Older in-session/checkpoint builders kept browser motion and a separate
  // route record. Transfer that ownership once without another path search.
  if (u.native !== p) {
    const to = nativePosition(w, u)
    if (w.objectCells.objects.get(p.id) === p && p.flags2 & 0x20000)
      moveObjectInCells(w.objectCells, p, to)
    else Object.assign(p, { x: to.x & 65535, y: to.y & 65535, h: to.h })
  }
  const previous = w.pathfinding.people.get(u.id)
  if (previous && previous !== p) {
    releasePersonRoute(w.motionRoutes, p)
    for (const field of [
      'motionGroup',
      'motionIndex',
      'goalX',
      'goalY',
      'destinationX',
      'destinationY',
      'turnAngle',
      'turnY',
      'recoveryCounter',
    ] as const)
      p[field] = previous[field]
    // Transfer ground-route steering/search bits, not person/order or seated ownership.
    p.flags2 = ((p.flags2 & ~0x82001080) | (previous.flags2 & 0x82001080)) >>> 0
    p.flags4 = ((p.flags4 & ~0x14000000) | (previous.flags4 & 0x14000000)) >>> 0
    previous.motionGroup = 0
    previous.motionIndex = 0
    w.pathfinding.people.set(u.id, p)
  }
  u.native = p
  return p
}

// The M7 Chumara construction producer issues a real order 6 to each registered
// worker. Other producers and player routes still use compatibility movement.
export function processBuilderWork(w: World, u: Unit, b: Building) {
  const owner = u.builder?.person ?? u.native
  if (
    w.outcome.level === 7 &&
    u.team === 'yellow' &&
    b.team === u.team &&
    u.work === b.id &&
    owner
  ) {
    const order = currentPersonOrder(w.buildingOrders, owner)
    if (order?.model === 6 && order.a === b.id) {
      const p = adoptLiveBuilderMotion(w, u)
      stepLiveBuilderPhysics(w, u, p, () => processBuilderState(w, u, b, p))
      return true
    }
  }
  processBuilderState(w, u, b)
  return false
}

function processBuilderState(w: World, u: Unit, b: Building, owner?: LivePerson) {
  const task = u.builder!,
    p = builderPerson(w, u),
    pose = buildingPose(b)
  if (!owner) {
    if (u.native === p) {
      if (p.flags2 & 0x20000) removeObjectFromCell(w.objectCells, p)
      deleteCellObject(w.objectCells, p.id)
      u.native = null
    }
    Object.assign(p, nativePosition(w, u))
    p.x &= 65535
    p.y &= 65535
    p.counter = w.turn & 255
    p.state = 10
  }
  p.cargo = Math.round(u.cargo * 100)
  const leaving = task.task === BuilderTask.Leave
  if (
    !owner &&
    (leaving || task.task === BuilderTask.ClearScenery || task.task === BuilderTask.ClearPeople)
  )
    turnPerson(p)
  // 0x495520 clears movement mode when a construction subtask restarts.
  if (task.restart) p.flags4 = (p.flags4 & 0xfffefff8) >>> 0
  if (leaving && task.restart) {
    u.tree = null
    u.harvest = undefined
    u.delivery = undefined
  }
  const cell = (p.y >> 9) * 128 + (p.x >> 9)
  const destination = (to: { x: number; y: number }, direct = false) => {
    clearLivePath(w, u)
    setDirectPersonDestination(w.motionRoutes, p, to)
    if (direct) u.path = [browserPosition(to)]
    else if (!route(w, u, browserPosition(to), true, owner).length) {
      // ponytail: short construction fallback; remove when the person solver handles plan edges.
      u.path = [browserPosition(to)]
    }
  }
  const animation = (_: unknown, object: number) => {
    setLivePersonAnimation(w, p, object)
    if (!p.speed) clearLivePath(w, u)
  }
  const releaseMotion = () => {
    releasePersonRoute(w.motionRoutes, p)
    clearLivePath(w, u)
  }
  const allocateLog = () => {
    w.trees.push({
      ...(w.scenerySource ? { authoredSlot: null, sceneryBirth: 'loose-log' as const } : {}),
      id: w.nextId++,
      ...browserPosition(p),
      logs: 1,
      model: 11,
    })
    return true // ponytail: unbounded scenery until native object-pool allocation is connected.
  }
  let finished = 0
  if (task.task === BuilderTask.Fetch) {
    const searchWorld = liveTimberWorld(w),
      site = {
        id: b.id,
        class: 9,
        model: buildingModel(b),
        building: b.preparation ? 0 : b.id,
        flags3: b.woodUnavailable ? 0x1000 : 0,
        searchIndex: b.timberSearch ?? -1,
        angle: pose.angle,
        inside: buildingInsidePoint(pose),
        outside: buildingOutsidePoint(pose),
        occupied: w.land.buildingIds[cell],
      }
    finished = stepBuildingFetch(w, p, task, site, {
      animation,
      destination,
      directDestination: to => destination(to, true),
      releaseMotion,
      sound: cue => sound(w, cue, u),
      ...timberFetchSource(w, u, b, p, site, searchWorld),
      looseWood: to => {
        const targetCell = ((to.y & 65535) >> 9) * 128 + ((to.x & 65535) >> 9)
        return (
          w.trees.find(tree => {
            const point = nativePosition(w, tree)
            return (
              tree.logs > 0 &&
              ((point.y & 65535) >> 9) * 128 + ((point.x & 65535) >> 9) === targetCell
            )
          })?.id ?? 0
        )
      },
      transfer: (from, _to, requested) => {
        if (from !== p.id) return collectTimber(w, p, from, requested)
        const capacity = b.preparation
            ? rules.buildingPreparationWork[site.model]
            : rules.buildingLife[site.model],
          work =
            b.preparation?.work ??
            b.damageState?.plan.remaining ??
            Math.round(b.progress * capacity),
          amount = timberTransfer(short(p.cargo), work, capacity, requested),
          wasIncomplete = b.progress < 1
        p.cargo = (p.cargo - amount) & 65535
        if (b.preparation) {
          b.preparation.work = work + amount
          b.logs = (work + amount) / 100
        } else if (b.damageState) {
          const state = b.damageState
          changeBuildingWork(state.plan, amount, state, null, {
            move: () => {},
            release: () => {},
            init: () => requestDockLane(w, b),
          })
          b.progress = Math.max(0, state.plan.remaining) / capacity
          b.logs = Math.max(0, state.plan.remaining) / 100
          b.hp = buildingHp(b.kind) * b.progress
        } else {
          b.progress = (work + amount) / capacity
          b.logs = (work + amount) / 100
        }
        if (wasIncomplete && b.progress === 1) completeBuildingConstruction(w, b)
      },
    })
    b.woodUnavailable = !!(site.flags3 & 0x1000)
    if (finished === 2) u.tree = null
  } else if (task.task === BuilderTask.ClearScenery) {
    const scenery = w.trees.map(tree => ({
      ...nativePosition(w, tree),
      id: tree.id,
      class: tree.logs > 0 ? 5 : 0,
      model: tree.model,
      flags2: 0,
    }))
    const decorations = clearanceDecorations(w)
    for (const d of decorations)
      scenery.push({
        ...nativePosition(w, d),
        id: d.id,
        model: d.model,
        class: d.status === 'retired' ? 0 : 5,
        flags2: 0,
      })
    const target = (id: number) => scenery.find(tree => tree.id === id)
    const cells = buildingFootprintCells(pose)
    finished = stepBuildingScenery(
      w,
      p,
      task,
      {
        outside: buildingOutsidePoint(pose),
        scalableOrders: w.buildingOrders.scalable,
        target,
        scenery: () =>
          cells.flatMap(i =>
            scenery
              .filter(
                object =>
                  object.id >= 0 &&
                  object.class &&
                  ((object.y & 65535) >> 9) * 128 + ((object.x & 65535) >> 9) === i
              )
              .concat(
                clearanceRefsInCell(w, i)
                  .map(id => target(id)!)
                  .filter(o => o?.class)
              )
          ),
      },
      {
        animation,
        destination,
        releaseMotion,
        sound: cue => sound(w, cue, u),
        transfer: (id, capacity) => {
          const tree = w.trees.find(t => t.id === id)!
          const amount = timberTransfer(
            Math.round(tree.logs * 100),
            short(p.cargo),
            capacity,
            capacity
          )
          if (amount) releaseTimberReservation(tree)
          tree.logs -= amount / 100
          p.cargo = (p.cargo + amount) & 65535
          if (amount && tree.logs < 1) depleteTree(w, tree, w.manaTribes[p.tribe].playerType === 1)
        },
        remove: id => {
          const decoration = decorations.find(d => d.id === id)
          if (decoration) {
            // Repeated requests leave the original eligible-visit sequence intact.
            if (decoration.status === 'active') decoration.status = 'burn-requested'
            return
          }
          const tree = w.trees.find(t => t.id === id)!
          // State 5 starts a 76-turn fire; timber depletion can remove it sooner.
          tree.burn ??= {
            remaining: 76,
            started: false,
            wood: Math.round(tree.logs * 100),
            scale: debrisModels[tree.model + 12]?.scale ?? 0,
          }
        },
        dropTimber: () => dropCarriedTimber(p, allocateLog, () => sound(w, 11, u)),
      }
    )
  } else if (task.task === BuilderTask.ClearPeople) {
    const people: ClearingPerson[] = w.units
      .filter(u => u.hp > 0 && u.inside === null)
      .map(u => {
        const person = u.native,
          tribe = tribeForTeam(u.team)
        // Task 4 needs only the canonical live owner's unfinished ordinary Guard Post
        // order here. Other browser task and resting-slot adapters remain unchanged.
        const handle = person?.immediateCommand || person?.commands[person.commandCursor] || 0
        const order =
          person?.id === u.id &&
          u.team === b.team &&
          person.class === 1 &&
          person.tribe === tribe &&
          person.state === 10 &&
          !(person.flags2 & 1) &&
          w.objectCells.objects.get(u.id) === person &&
          Number.isSafeInteger(handle) &&
          handle > 0 &&
          handle < w.buildingOrders.records.length
            ? currentPersonOrder(w.buildingOrders, person)
            : undefined
        const guard =
          order?.model === 11 &&
          Number.isSafeInteger(order.references) &&
          order.references > 0 &&
          !(order.flags & 1)
            ? person
            : null
        return {
          ...nativePosition(w, u),
          id: u.id,
          class: 1,
          model: nativePersonModel(u),
          tribe,
          state: person?.state ?? (u.work === null ? 1 : 10),
          speed: person?.speed ?? (u.path.length ? unitSpeed(u) : 0),
          flags2: person?.flags2 ?? 0,
          commands: guard?.commands ?? [],
          commandCursor: guard?.commandCursor ?? 0,
          immediateCommand: guard?.immediateCommand ?? 0,
        }
      })
    const cellPeople = (i: number) =>
      people.filter(o => ((o.y & 65535) >> 9) * 128 + ((o.x & 65535) >> 9) === i)
    const orders = { records: [], cursor: 0, active: 0 }
    // Browser commands still own routes; this supplies the existing terrain/cell
    // predicate without pretending browser orders are native command records.
    const resting = { land: w.land, orders, cellObjects: () => [] }
    let displacement: Point | null = null
    finished = stepBuildingPeople(
      w,
      p,
      task,
      {
        tribe: p.tribe,
        orders: w.buildingOrders,
        search: w.indexedSearch,
        flags: w.land.flags,
        occupants: () => buildingFootprintCells(pose).flatMap(cellPeople),
        cellPeople,
        available: i => restingCellAvailable(resting, ((i & 127) << 1) | ((i >> 7) << 9)),
      },
      {
        animation,
        destination,
        releaseMotion,
        // ponytail: browser orders have no native pool limit; connect command ownership.
        allocateOrder: to => {
          displacement = browserPosition(to)
          return 1
        },
        displace: other => {
          const follower = w.units.find(u => u.id === other.id)!
          release(w, follower)
          route(w, follower, displacement!)
        },
      }
    )
  } else if (task.task === BuilderTask.Level && b.preparation) {
    if (!owner) turnPerson(p)
    const result = stepBuildingLevel(
      w,
      p,
      task,
      b.preparation,
      w.land,
      () => buildingGradeVertices(pose),
      {
        animation,
        destination: to => destination(to, true),
        releaseMotion,
        terrainChanged: index => changedBuildingGround(w, index),
        sound: cue => sound(w, cue, u),
      }
    )
    if (result === 2) {
      task.task = BuilderTask.Work
      task.restart = true
    }
  } else {
    const step =
      task.task === BuilderTask.Approach
        ? stepBuildingApproach
        : task.task === BuilderTask.Leave
          ? stepBuildingDeparture
          : stepBuildingWork
    step(
      w,
      p,
      task,
      {
        model: buildingModel(b),
        building: b.preparation ? 0 : b.id,
        occupied: w.land.buildingIds[cell],
        onBuilding: !!(w.land.flags[cell] & 512),
        angle: 0,
        center: buildingInsidePoint(pose),
        outside: buildingOutsidePoint(pose),
      },
      {
        destination,
        animation,
        releaseMotion,
        outsideBuilding: point => {
          const index = (point.y >> 9) * 128 + (point.x >> 9)
          if (!(w.land.flags[index] & 512)) return point
          const shape = liveBuildingShape(w, w.land.buildingIds[index] & 1023)
          if (!shape) throw new Error('Missing building at construction resting anchor')
          return buildingOutsidePoint(shape)
        },
        allocateLog,
        sound: cue => sound(w, cue, u),
        rest: () =>
          faceTribe(
            {
              instantFacing: false,
              // Shared live selection adapter supplies tribe interest until camera
              // ownership is connected to native tribe records.
              tribes: w.manaTribes.map(() => ({ x: 0, y: 0, angle: 0 })),
            },
            p,
            { releaseMotion }
          ),
      }
    )
  }
  if (finished === 2) {
    task.task = BuilderTask.Work
    task.restart = true
  }
  u.cargo = p.cargo / 100
  u.heading = Math.PI - (p.angle * Math.PI) / 1024
}

// Door arrival for timber delivery and the remaining temple admission adapter.
export function atBuildingEntrance(w: World, p: Point, b: Building) {
  const door = entrance(w, b)
  return Math.abs(p.x - door.x) < 112 / 256 && Math.abs(p.z - door.z) < 112 / 256
}
export function entranceWood(w: World, b: Building) {
  return looseWoodInCell(
    buildingOutsidePoint(buildingPose(b)),
    w.trees.map(t => ({
      ...nativePosition(w, t),
      model: t.model,
      wood: Math.round(t.logs * 100),
    }))
  )
}

function* liveTimberObjects(w: World, cell: number) {
  // ponytail: scan the live tree array; index it by native cell if scenery scale makes this hot.
  for (let i = w.trees.length - 1; i >= 0; i--) {
    const tree = w.trees[i],
      point = nativePosition(w, tree),
      index = ((point.y & 65535) >> 9) * 128 + ((point.x & 65535) >> 9)
    if (index === cell)
      yield {
        id: tree.id,
        class: tree.logs > 0 ? 5 : 0,
        model: tree.model,
        flags4: tree.flags4 ?? 0,
        wood: Math.round(tree.logs * 100),
      }
  }
}

// Construction plans and completed workshops share the same source records.
// Each caller owns its entrance policy and the recipient of the return trip.
export function timberFetchSource(
  w: World,
  u: Unit,
  b: Building,
  p: LivePerson,
  site: FetchSite,
  world: TimberSearchWorld
): Pick<FetchEffects, 'target' | 'reserve' | 'refreshSearch' | 'findWood'> {
  return {
    target: id => {
      const tree = w.trees.find(tree => tree.id === id)
      return tree
        ? {
            ...nativePosition(w, tree),
            id,
            class: tree.logs > 0 ? 5 : 0,
            model: tree.model,
            flags2: 0,
          }
        : { x: p.goalX, y: p.goalY, id, class: 0, model: 0, flags2: 1 }
    },
    reserve: id => {
      const tree = w.trees.find(tree => tree.id === id)
      if (tree) reserveTimber(tree, Math.round(tree.logs * 100))
      u.tree = id
    },
    refreshSearch: (point, angle) => {
      refreshTimberSearch(w.timberSearches, site, timberCell(point), angle, p, id => id)
      b.timberSearch = site.searchIndex
    },
    findWood: index => findTimber(w.timberSearches, world, index, p.id, true, false).target,
  }
}

export function collectTimber(w: World, p: LivePerson, from: number, requested: number) {
  const tree = w.trees.find(tree => tree.id === from)
  if (!tree) return
  const amount = timberTransfer(
    Math.round(tree.logs * 100),
    short(p.cargo),
    short(rules.personWood[p.model]),
    requested
  )
  if (!amount) return
  releaseTimberReservation(tree)
  tree.logs -= amount / 100
  p.cargo = (p.cargo + amount) & 65535
  if (tree.logs < 1) depleteTree(w, tree, w.manaTribes[p.tribe].playerType === 1)
}

export function liveTimberWorld(w: World): TimberSearchWorld {
  return {
    landFlags: w.land.landFlags,
    levelFlags: w.manaWorld.levelFlags,
    playerTribe: w.manaWorld.playerTribe,
    land: w.land,
    objects: cell => liveTimberObjects(w, cell),
    building: id => {
      const b = w.buildings.find(b => b.id === id)
      if (!b) return
      const model = buildingModel(b),
        life = rules.buildingLife[model],
        work = b.damageState?.plan.remaining ?? Math.round(b.progress * life)
      return {
        class: b.preparation ? 9 : 2,
        flags2: b.hp > 0 ? 0 : 1,
        outside: timberCell(buildingOutsidePoint(buildingPose(b))) & 0xfefe,
        // 00494490 uses the two output arguments of 0040b4f0. Completed
        // Huts need the next model's full cost before counting door stock.
        needed:
          b.kind === 'hut' &&
          b.progress === 1 &&
          b.level < 3 &&
          tribeForTeam(b.team) === w.manaWorld.playerTribe
            ? rules.buildingLife[model + 1]
            : Math.max(0, life - work),
      }
    },
  }
}

function residentTimberSource(w: World, u: Unit, search: TimberSearch) {
  if (u.inside === null) return
  const hut = w.buildings.find(b => b.id === u.inside && b.kind === 'hut')
  if (hut?.timberSearch === undefined || w.timberSearches.records[hut.timberSearch] !== search)
    return
  return u.native ?? createLivePerson(w, u)
}

export function stepLiveTimberSearches(w: World) {
  const world = liveTimberWorld(w),
    collision = collisionWorld(w),
    expansionWorld: TimberSearchWorld = {
      ...world,
      objects: timberPhaseObjects(
        w,
        tree => {
          const point = nativePosition(w, tree)
          return ((point.y & 65535) >> 9) * 128 + ((point.x & 65535) >> 9)
        },
        cell => liveTimberObjects(w, cell)
      ),
    }
  stepTimberSearches(
    w.timberSearches,
    world,
    w.indexedSearch,
    (search, candidate) => {
      const u = w.units.find(u => u.id === search.person && u.hp > 0),
        p =
          u?.builder?.person ??
          (u?.entry?.workshop?.fetching ? u.entry.person : undefined) ??
          (u && residentTimberSource(w, u, search))
      if (!u || !p) return { result: 1, cost: candidate.cost }
      for (const { cell } of orderedTimberCells(search.center, candidate.cell)) {
        if (!looseTimberInCell(world, cell, search.tribe)) continue
        const center = {
          x: (((cell & 0xfe) + 1) << 8) & 65535,
          y: ((((cell >>> 8) & 0xfe) + 1) << 8) & 65535,
        }
        if (personStepCollision(collision, p, center)) continue
        const route = probeLivePathCost(w, u, p, search.center, cell)
        if (route.result !== 1) return route
      }
      return { result: 1, cost: candidate.cost }
    },
    id => w.units.some(u => u.id === id && u.hp > 0),
    expansionWorld
  )
}

export function findHutUpgradeWood(w: World, u: Unit, b: Building) {
  const pose = buildingPose(b),
    door = buildingOutsidePoint(pose)
  // Keep the computer's existing nearest reachable source until its linked
  // orders and patrol timing are verified together (#1513).
  if (tribeForTeam(b.team) !== w.manaWorld.playerTribe) {
    const tree = w.trees
      .filter(t => {
        if (t.logs < 1) return false
        const p = nativePosition(w, t)
        return !!(((p.x ^ door.x) | (p.y ^ door.y)) & 0xfe00)
      })
      .toSorted((a, c) => distance(a, u) - distance(c, u))
      .find(t => findPath(w, u, t).length)
    if (!tree) b.woodUnavailable = true
    return tree
  }
  const owner = { searchIndex: b.timberSearch ?? -1 }
  const index = refreshTimberSearch(
    w.timberSearches,
    owner,
    timberCell(door),
    pose.angle,
    { id: u.id, tribe: tribeForTeam(u.team) },
    id => id
  )
  b.timberSearch = index
  const target = hutUpgradeTimber(b, w.timberSearches.records[index], () =>
    findTimber(w.timberSearches, liveTimberWorld(w), index, u.id, true, true)
  )
  return target ? w.trees.find(t => t.id === target) : undefined
}

function timberCredit(w: World, b: Building) {
  const model = buildingModel(b),
    life = rules.buildingLife[model],
    work = b.damageState?.plan.remaining ?? b.preparation?.work ?? Math.round(b.progress * life)
  return { capacity: life, credited: work + entranceWood(w, b) }
}

export function needsDirectTimber(w: World, u: Unit, b: Building) {
  if (b.team !== u.team || b.hp <= 0 || b.progress >= 1) return false
  const { capacity, credited } = timberCredit(w, b)
  return capacity > credited
}

export function directTimberDestination(w: World, u: Unit) {
  const origin = nativePosition(w, u)
  return w.buildings
    .filter(
      b => needsDirectTimber(w, u, b) && positionDistance(origin, nativePosition(w, b)) < 0x2800
    )
    .sort(
      (a, b) =>
        positionDistance(origin, nativePosition(w, a)) -
        positionDistance(origin, nativePosition(w, b))
    )
    .find(b => findPath(w, u, entrance(w, b)).length)
}

// Hut upgrades retain the existing loose-log delivery adapter.
export function harvestAssignedTree(w: World, u: Unit, destination?: Point, queued = false) {
  if (u.tree === null || u.cargo || u.fight || u.native?.immediateCommand) return false
  return harvestResolvedTree(
    w,
    u,
    w.trees.find(t => t.id === u.tree),
    destination,
    queued
  )
}

function harvestResolvedTree(
  w: World,
  u: Unit,
  tree: Tree | undefined,
  destination?: Point,
  queued = false
) {
  if (u.tree === null || (!queued && u.cargo) || u.fight || u.native?.immediateCommand) return false
  if (!tree) {
    u.tree = null
    u.harvest = undefined
    return true
  }
  if (u.path.length) return false
  if (distance(u, tree) >= 1) {
    if (queued) {
      // Reacquiring after a tree disappears during work must restart the
      // stopped worker (004340a0 phase 2), without rerolling a moving Brave.
      const p = queuedTimberPerson(u)
      if (p && !p.speed && p.object === 88) {
        u.harvest = undefined
        recoverPersonMovement(w, p, (_, object) => setLivePersonAnimation(w, p, object))
      }
      replanLivePath(w, u, u.native!, nativePosition(w, tree))
    } else route(w, u, tree)
    return false
  }
  if (!u.harvest) {
    u.harvest = startTimberHarvest(2, tree.model)
    const worker = queued && queuedTimberPerson(u)
    if (worker) {
      // 004340a0 -> 004d50d0. Row 6 inherits the approach frame.
      worker.speed = 0
      setPersonAnimationRow(worker, 6, (_, object) => setLivePersonAnimation(w, worker, object))
    }
    const request = sound(w, 1, u)
    if (worker) request.timberWorker = u.id
  }
  if (!stepTimberHarvest(u.harvest)) {
    if (tree.model === 11) sound(w, 10, u)
    return false
  }
  const wood = timberTransfer(
    Math.round(tree.logs * 100),
    Math.round(u.cargo * 100),
    rules.personWood[2],
    rules.personWood[2]
  )
  if (wood) releaseTimberReservation(tree)
  tree.logs -= wood / 100
  if (wood && tree.logs < 1)
    depleteTree(w, tree, w.manaTribes[tribeForTeam(u.team)].playerType === 1)
  u.cargo += wood / 100
  if (!destination && u.native) u.native.cargo = Math.round(u.cargo * 100)
  u.harvest = undefined
  if (destination) route(w, u, destination)
  else {
    u.tree = null
    if (queued) return true
    const building = directTimberDestination(w, u)
    if (building && route(w, u, entrance(w, building)).length) {
      u.delivery = { target: building.id }
    }
  }
  return true
}

type QueuedTreeOrder = Pick<PersonOrder, 'a' | 'b' | 'flags' | 'timberRecipients'>

// 004340a0 phases 4/5 keep command 7 current until the carrier has left the door.
function stepQueuedTimberDelivery(w: World, u: Unit, order: QueuedTreeOrder) {
  const p = u.native!
  const entering = p.flags2 & 0x40000000
  const arrived = () => !(p.counter & 1) && nearBuildingPoint(p, { x: p.goalX, y: p.goalY }, 112)
  const animation = (_: unknown, object: number) => setLivePersonAnimation(w, p, object)
  if (p.substate === 4) {
    if (entering) {
      p.flags2 = (p.flags2 & ~0x40000000) >>> 0
      order.timberRecipients ??= queuedTimberRecipients(w, u, order)
      const id = assignTimberRecipient(order.timberRecipients)
      const building = w.buildings.find(b => b.id === id && b.team === u.team && b.hp > 0)
      if (!building && id !== undefined) {
        delete order.timberRecipients
        p.flags2 = (p.flags2 | 0x40000000) >>> 0
        return 0
      }
      if (!building) return 1
      p.target = building.id
      recoverPersonMovement(w, p, animation)
      replanLivePath(w, u, p, buildingOutsidePoint(buildingPose(building)))
    }
    const target = w.buildings.find(b => b.id === p.target && b.hp > 0)
    if (
      !target ||
      target.team !== u.team ||
      (!(p.counter & 15) && !needsDirectTimber(w, u, target))
    ) {
      delete order.timberRecipients
      p.flags2 = (p.flags2 | 0x40000000) >>> 0
    } else if (arrived()) {
      p.substate = 5
      p.flags2 = (p.flags2 | 0x40000000) >>> 0
    }
    return 0
  }
  if (entering) {
    p.flags2 = (p.flags2 & ~0x40000000) >>> 0
    dropCarriedTimber(
      p,
      () => {
        w.trees.push({
          ...(w.scenerySource ? { authoredSlot: null, sceneryBirth: 'loose-log' as const } : {}),
          id: w.nextId++,
          ...browserPosition(looseTimberPosition(w, p)),
          logs: 1,
          model: 11,
        })
        return true
      },
      () => sound(w, 11, u)
    )
    u.cargo = p.cargo / 100
    setPersonAnimationRow(p, p.cargo ? 5 : 1, animation)
    const target = w.buildings.find(b => b.id === p.target && b.hp > 0)
    if (target) replanLivePath(w, u, p, buildingExitPoint(buildingPose(target)))
  }
  return Number(arrived())
}

function queuedTimberRecipients(w: World, u: Unit, order: QueuedTreeOrder) {
  const origin = { x: order.a, y: order.b }
  const sites: TimberSite[] = []
  // Class 9 plans precede class 2 construction. Use newest-first within
  // each browser list to break distance ties.
  for (const plan of [true, false]) {
    for (let i = w.buildings.length - 1; i >= 0 && sites.length < 64; i--) {
      const b = w.buildings[i]
      if (Boolean(b.preparation) !== plan || b.team !== u.team || b.hp <= 0 || b.progress >= 1)
        continue
      const pose = buildingPose(b)
      const position = plan
        ? { x: pose.anchorX + 256, y: pose.anchorY + 256 }
        : nativePosition(w, b)
      const distance = positionDistance(origin, position)
      if (distance > 0x2800) continue
      const credit = timberCredit(w, b)
      if (credit.capacity) sites.push({ id: b.id, distance, ...credit })
    }
  }
  return timberRecipients(sites)
}

export function stepQueuedTreeOrder(w: World, u: Unit, order: QueuedTreeOrder) {
  const person = u.native!
  if (person.substate === 4 || person.substate === 5) return stepQueuedTimberDelivery(w, u, order)
  let owned = u.tree === null ? undefined : w.trees.find(tree => tree.id === u.tree)
  if (u.tree !== null && (!owned || !(owned.logs > 0))) {
    // Native phases 2/3 schedule reacquisition for the next visit. Ordinary
    // manual harvesting retains its existing owner/transfer behavior.
    u.tree = null
    u.harvest = undefined
    return 0
  }
  if (u.tree === null) {
    const p = u.native!
    // Rebuild from current positions and insertion order when the worker seeks a new target.
    interface Resource {
      id: number
      class: number
      model: number
      x: number
      y: number
      tree: Tree
    }
    let cells: Map<number, Resource[]> | undefined
    const empty: Resource[] = [],
      centerX = (order.a >>> 9) & 127,
      centerY = (order.b >>> 9) & 127
    const objects = (cell: number) => {
      if (!cells) {
        cells = new Map()
        for (let i = w.trees.length - 1; i >= 0; i--) {
          const tree = w.trees[i]
          if (!(tree.logs > 0)) continue
          const point = nativePosition(w, tree),
            x = (point.x >>> 9) & 127,
            y = (point.y >>> 9) & 127
          // A conservative superset of rings 0..8, not an eligibility test:
          // retain wrapping boundary cells and native order inside each bucket.
          if (
            Math.abs(((x - centerX + 64) & 127) - 64) > 8 ||
            Math.abs(((y - centerY + 64) & 127) - 64) > 8
          )
            continue
          const index = y * 128 + x,
            object = { id: tree.id, class: 5, model: tree.model, ...point, tree },
            row = cells.get(index)
          if (row) row.push(object)
          else cells.set(index, [object])
        }
      }
      return cells.get(cell) ?? empty
    }
    const tree = acquireQueuedResource(
      w.indexedSearch,
      { x: order.a, y: order.b },
      p.angle,
      order.flags,
      objects,
      target => {
        if (p.vehicle && p.flags4 & 0x02000000) personStepCollision(collisionWorld(w), p, target)
        else if (!buildLiveResourceRoute(w, u, p, target)) p.flags4 = (p.flags4 & ~0x10000000) >>> 0
      }
    )
    if (!tree) return 1
    // Keep native acquisition effects ahead of the browser approach handoff.
    // The chosen owner now replaces the coarse-click or retired-target path.
    clearLivePath(w, u)
    u.tree = tree.id
    owned = tree.tree
  }
  if (!harvestResolvedTree(w, u, owned, undefined, true)) return 0
  if (hasFollowingPersonOrder(w.buildingOrders, person)) return 1
  person.substate = 4
  person.flags2 = (person.flags2 | 0x40000000) >>> 0
  return 0
}

export function haulBuildingWood(w: World, b: Building, workers: Unit[]) {
  for (const u of workers) {
    if (u.cargo && atBuildingEntrance(w, u, b) && !u.path.length) {
      const point = buildingDoor(b)
      w.trees.push({
        ...(w.scenerySource ? { authoredSlot: null, sceneryBirth: 'loose-log' as const } : {}),
        ...point,
        id: w.nextId++,
        model: 11,
        logs: u.cargo,
      })
      sound(w, 0xb, u)
      u.cargo = 0
      u.tree = null
    }
    harvestAssignedTree(w, u, entrance(w, b))
  }
}
