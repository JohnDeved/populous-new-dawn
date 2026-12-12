import constants from './original-constants.json' with { type: 'json' }
import rules from './original-rules.json' with { type: 'json' }
import { stepBuildingFetch } from './building-fetch.ts'
import { buildingInsidePoint, buildingOutsidePoint, buildingPose } from './building-shapes.ts'
import { timberCell } from './construction-runtime.ts'
import type { BuildingEntry } from './live-building-entry.ts'
import { nativePersonModel } from './live-combat.ts'
import { collectTimber, liveTimberWorld, timberFetchSource } from './live-construction-runtime.ts'
import { acceptLivePath, clearLivePath, planLivePath } from './live-pathfinding.ts'
import { setLivePersonAnimation } from './live-people.ts'
import { missionData } from './mission-data.ts'
import { movePosition, random, short } from './native-math.ts'
import { positionsOverlap } from './person-motion.ts'
import { currentPersonOrder } from './person-orders.ts'
import { releasePersonRoute, setDirectPersonDestination } from './person-routes.ts'
import { recoverPersonMovement, setPersonAnimationRow } from './person-state.ts'
import { timberTransfer } from './timber.ts'
import { looseTimberInCell } from './timber-search.ts'
import { browserPosition } from './world-coordinates.ts'
import { sound } from './world-effects.ts'
import type { Building, Unit, World } from './world-types.ts'

export const boatTimberCost = constants.WOOD_VEHICLE_BOAT1

// A returning worker can still own the just-finished phase on the turn
// before the next controller starts. Preserve those two one-turn boundaries.
export function validBoatWork(w: World) {
  const seed = w.boatWorkpieceSeed
  if (seed !== undefined && seed !== (seed & 255)) return false
  const houses = new Map<number, Building>()
  for (const b of w.buildings) {
    if (b.kind !== 'boatHouse') {
      if (
        b.boatWorkpiece !== undefined ||
        b.boatTimber !== undefined ||
        b.dockLaneStart !== undefined
      )
        return false
      continue
    }
    const stock = b.boatTimber
    if (stock === undefined || !Number.isInteger(stock) || stock < 0 || stock > boatTimberCost)
      return false
    const piece = b.boatWorkpiece
    if (
      piece !== null &&
      (!piece ||
        Object.getPrototypeOf(piece) !== Object.prototype ||
        !stock ||
        seed === undefined ||
        piece.counter !== (piece.counter & 255) ||
        piece.stage !== (piece.stage & 3) ||
        piece.stage > Math.floor(stock / 100))
    )
      return false
    // Null means idle. Unsigned subtraction also accepts a turn-counter wrap.
    const start = b.dockLaneStart
    if (
      start !== null &&
      (start === undefined || start >>> 0 !== start || (w.turn - start) >>> 0 > 0x7fffffff)
    )
      return false
    houses.set(b.id, b)
  }
  for (const u of w.units) {
    const entry = u.entry
    const task = entry?.workshop
    const b = u.inside === null ? undefined : houses.get(u.inside)
    if (!entry) {
      if (b && u.hp > 0) return false
      continue
    }
    const p = entry.person
    if (!task) {
      if (
        task !== undefined ||
        (b && p.substate === 11 && currentPersonOrder(w.buildingOrders, p)?.model === 8)
      )
        return false
      continue
    }
    if (
      !b ||
      !b.admission?.occupants.includes(u.id) ||
      u.work !== b.id ||
      p.id !== u.id ||
      p.model !== nativePersonModel(u) ||
      p.workTarget !== b.id ||
      p.substate !== 11 ||
      entry.orders !== w.buildingOrders ||
      !Number.isInteger(p.timer) ||
      p.timer < -32768 ||
      p.timer > 32767 ||
      !Number.isFinite(u.cargo) ||
      !Number.isInteger(p.cargo) ||
      p.cargo < 0 ||
      p.cargo > rules.personWood[p.model] ||
      p.cargo !== Math.round(u.cargo * 100) ||
      typeof task.fetching !== 'boolean' ||
      task.restart !== false ||
      !Number.isInteger(task.remaining) ||
      task.remaining < 0 ||
      task.remaining > 47
    )
      return false
    const order = currentPersonOrder(w.buildingOrders, p)
    if (order?.model !== 8 || order.a !== b.id || order.references < 1) return false
    if (p.assignment & 0x100) {
      if (task.phase !== (task.fetching ? 31 : 5)) return false
    } else if (task.fetching) {
      if (![1, 2, 3, 4, 5, 17, 22, 24, 27, 50].includes(task.phase)) return false
      if (
        (task.phase === 24 || task.phase === 4) &&
        (!Number.isSafeInteger(p.target) || p.target < 1 || p.target >= w.nextId)
      )
        return false
    } else if (
      ![31, 47, 48, 49].includes(task.phase) ||
      (task.phase === 49 && !(p.assignment & 16) && !task.remaining)
    )
      return false
  }
  return true
}

export interface WorkshopTask {
  phase: number
  fetching: boolean
  restart: boolean
  remaining: number
}

// 00406600 places the model at the same work point as 004da5b0.
export function boatWorkPoint(pose: ReturnType<typeof buildingPose>) {
  const point = buildingInsidePoint(pose)
  movePosition(point, pose.angle, 512)
  return point
}

// 00484a10 skips authored class 6/model 9. Count direct level records and
// subsequent workpieces only. Other class 6 producers can shift the phase.
function allocateWorkpiece(w: World) {
  let counter = w.boatWorkpieceSeed
  if (counter === undefined) {
    counter = 0
    for (const o of missionData(w.outcome.level).level.objects)
      if (o.type === 6 && o.model !== 9 && (o.owner === 255 || o.owner < w.tribeCount))
        counter = (counter + 1) & 255
  }
  w.boatWorkpieceSeed = (counter + 1) & 255
  return { counter, stage: 0 }
}

// 004fa8f0 -> 004fc090 visits an existing workpiece independently of staffing.
export function stepBoatWorkpiece(w: World, b: Building) {
  const piece = b.boatWorkpiece
  if (!piece) return
  piece.counter = (piece.counter + 1) & 255
  if (piece.counter & 7) return
  const p = boatWorkPoint(buildingPose(b)),
    cell = (p.y >> 9) * 128 + (p.x >> 9)
  if (!(w.land.flags[cell] & 512)) {
    b.boatWorkpiece = null
    return
  }
  if ((w.land.buildingIds[cell] & 1023) === b.id)
    piece.stage = Math.min(3, Math.floor(b.boatTimber! / 100))
}

// 00406600 selects in physical slot order. A worker collecting wood cannot board.
export function boatDriver(w: World, b: Building, occupants: Unit[]) {
  const available = b.admission
    ? b.admission.occupants
        .map(id => occupants.find(u => u.id === id))
        .filter((u): u is Unit => !!u)
    : occupants
  const working = available.filter(u => !u.entry?.workshop?.fetching)
  const driver = working[0]
  const entry = driver?.entry
  if (
    entry?.workshop &&
    (available.length === 1
      ? entry.person.timer >= 80
      : available.length - working.length < Math.ceil(available.length / 2))
  ) {
    entry.workshop.phase = 31
    entry.person.assignment |= 16
  }
  if (driver && available.length >= 2 && b.boatTimber && !b.boatWorkpiece)
    b.boatWorkpiece = allocateWorkpiece(w)
  return driver
}

// 004da5b0. Work at the dock and timber collection share the admitted
// person's order, cargo and motion. The worker keeps the same admission slot.
export function stepBoatWorker(w: World, u: Unit, b: Building, entry: BuildingEntry) {
  const p = entry.person
  const task = (entry.workshop ??= { phase: 47, fetching: false, restart: false, remaining: 0 })
  const pose = buildingPose(b)
  const stop = () => {
    releasePersonRoute(w.motionRoutes, p)
    clearLivePath(w, u)
  }
  const animation = (_: unknown, object: number) => setLivePersonAnimation(w, p, object)
  const directDestination = (point: { x: number; y: number }) => {
    stop()
    setDirectPersonDestination(w.motionRoutes, p, point)
  }
  if (p.assignment & 0x100) {
    p.assignment = (p.assignment & ~0x100) | 16
    p.flags4 = ((p.flags4 & 0xfffefff8) | 2) >>> 0
    task.phase = task.fetching ? 2 : 47
    if (!task.fetching) p.timer = 0
  }
  if (!task.fetching) {
    p.supportHeight = rules.buildingSupportHeight[13]
    const entering = !!(p.assignment & 16)
    p.assignment &= ~16
    if (task.phase === 49) {
      if (entering) {
        p.speed = 0
        setPersonAnimationRow(p, 6, animation)
        task.remaining = (random(w) & 31) + 16
      }
      p.timer = short(p.timer + 1)
      if (!--task.remaining) {
        task.phase = 47
        p.assignment |= 16
      }
      return
    }
    if (entering) {
      const point = task.phase === 31 ? buildingInsidePoint(pose) : boatWorkPoint(pose)
      if (task.phase === 48) {
        const angle = random(w) & 2047
        movePosition(point, angle, rules.buildingWorkRadius[13])
        directDestination(point)
        if (p.flags2 & 128) p.turnAngle = angle
        p.heading = angle
        p.angle = p.flags2 & 0x8000 ? (angle + 1024) & 2047 : angle
      } else {
        recoverPersonMovement(w, p, animation)
        directDestination(point)
      }
    }
    if (
      !(p.counter & 1) &&
      positionsOverlap(p, 56, { x: p.goalX, y: p.goalY }, task.phase === 47 ? 512 : 56)
    ) {
      if (task.phase === 31) {
        task.fetching = true
        p.assignment |= 0x100
      } else {
        task.phase++
        p.assignment |= 16
      }
    }
    return
  }
  p.supportHeight = 0
  const outside = buildingOutsidePoint(pose)
  const site = {
    id: b.id,
    class: 2,
    building: b.id,
    angle: pose.angle,
    inside: buildingInsidePoint(pose),
    outside,
    searchIndex: b.timberSearch ?? -1,
    flags3: b.woodUnavailable ? 0x1000 : 0,
    occupied: w.land.buildingIds[(p.y >> 9) * 128 + (p.x >> 9)],
  }
  const world = liveTimberWorld(w)
  const done = stepBuildingFetch(w, p, task, site, {
    animation,
    releaseMotion: stop,
    directDestination,
    destination: point => {
      stop()
      const path = planLivePath(w, u, browserPosition(point), p)
      acceptLivePath(w, u, path)
      if (!path) p.flags4 = (p.flags4 | 0x10000000) >>> 0
    },
    sound: cue => sound(w, cue, u),
    ...timberFetchSource(w, u, b, p, site, world),
    looseWood: (point, tribe) => looseTimberInCell(world, timberCell(point), tribe),
    transfer: (from, _to, requested) => {
      if (from === p.id) {
        const amount = timberTransfer(short(p.cargo), b.boatTimber!, boatTimberCost, requested)
        p.cargo -= amount
        b.boatTimber! += amount
        return
      }
      collectTimber(w, p, from, requested)
      u.tree = null
    },
  })
  b.woodUnavailable = !!(site.flags3 & 0x1000)
  if (done) {
    task.fetching = false
    p.assignment |= 0x100
    u.tree = null
  }
}
