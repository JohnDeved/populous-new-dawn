import { writeLivePersonOrder as writePersonOrder } from './live-person-order.ts'
import { sound } from './world-effects.ts'
import { nativePosition } from './world-terrain-runtime.ts'
import { browserPosition } from './world-coordinates.ts'
import type { World, Unit, Shrine } from './world-types.ts'
import { setLivePersonAnimation, type LivePerson } from './live-people.ts'
import { planLivePath, clearLivePath, acceptLivePath } from './live-pathfinding.ts'
import { allocatePersonOrder } from './person-orders.ts'
import { setPersonAnchor } from './person-order-update.ts'
import { recoverPersonMovement } from './person-state.ts'
import { releasePersonRoute } from './person-routes.ts'
import { stepWorshipPerson } from './person-worship.ts'
import { leaveLiveVehicle, vehicleExit } from './live-vehicles.ts'
import { findWorshipPlace, worshipPositions } from './worship.ts'
import { moveObjectInCells, objectsInCell } from './object-cells.ts'
import { terrainPointHeight } from './native-terrain.ts'
import { stoneHeadAngle } from './stone-head-orientation.ts'
import { selectTrainingOccupants } from './training.ts'
import sprites from './original-units.json' with { type: 'json' }

export function worshipHeadPose(w: World, head: Shrine) {
  const p = nativePosition(w, head)
  return {
    x: p.x & 65535,
    y: p.y & 65535,
    angle: Math.round((stoneHeadAngle(head, w.outcome.level) * 1024) / Math.PI) & 2047,
  }
}

function* standingPeople(w: World, point: { x: number; y: number }) {
  for (const object of objectsInCell(w.objectCells, (point.x >> 8) | (point.y & 0xff00))) {
    const p = object as LivePerson
    if (p.class === 1 && !p.speed && p.x === point.x && p.y === point.y) yield p
  }
}

// 0x43c600 reads the first stationary friendly at each exact slot, regardless
// of their current task. Reuse the live cell chains rather than a proximity scan.
export function liveWorshippers(w: World, head: Shrine, limit = 50) {
  const people: LivePerson[] = []
  if (limit <= 0) return people
  for (const point of worshipPositions(worshipHeadPose(w, head)))
    for (const p of standingPeople(w, point))
      if (p.tribe === w.manaWorld.playerTribe) {
        people.push(p)
        if (people.length >= limit) return people
        break
      }
  return people
}

export function worshipOrder(w: World, head: Shrine) {
  const id = allocatePersonOrder(w.buildingOrders)
  if (id) writePersonOrder(w.buildingOrders.records[id], 27, head.id, 0, 0)
  return id
}

export function stepLiveWorship(w: World, u: Unit) {
  const p = u.native!,
    head = w.shrines.find(s => s.id === p.target)
  if (!head) return true
  const state = { ...worshipHeadPose(w, head), nextSlot: head.nextSlot, slotTimer: head.slotTimer }
  const occupied = (point: { x: number; y: number }) => {
    for (const other of standingPeople(w, point)) if (other.id !== p.id) return true
    return false
  }
  const done = stepWorshipPerson(w.cosmeticRandom, p, state, sprites.frameCounts, {
    findPlace: () =>
      findWorshipPlace(
        state,
        p,
        occupied,
        point => !!planLivePath(w, u, browserPosition(point), p, true)
      ),
    occupied,
    shamanOnly: () => head.mode === 3,
    destination: point => {
      clearLivePath(w, u)
      acceptLivePath(w, u, planLivePath(w, u, browserPosition(point), p))
    },
    recover: () => recoverPersonMovement(w, p, (_, object) => setLivePersonAnimation(w, p, object)),
    disembark: () => {
      // 0x466c80(p, 0) leaves only when 0x466190 finds a valid exit.
      const vehicle = w.vehicles.find(candidate => candidate.id === p.vehicle && candidate.active)
      if (!vehicle) return
      const exit = vehicleExit(w, vehicle)
      if (exit.found) leaveLiveVehicle(w, vehicle, p, exit.point)
    },
    anchor: point => setPersonAnchor(p, point),
    relocate: point => {
      moveObjectInCells(w.objectCells, p, { ...point, h: terrainPointHeight(w.land, point) })
      Object.assign(u, browserPosition(p))
    },
    releaseRoute: () => {
      releasePersonRoute(w.motionRoutes, p)
      clearLivePath(w, u)
    },
    animation: object => setLivePersonAnimation(w, p, object),
    sound: cue => {
      p.flags4 = (p.flags4 | 16) >>> 0
      sound(w, cue, u, u.id)
    },
  })
  head.nextSlot = state.nextSlot
  head.slotTimer = state.slotTimer
  return done
}

export function selectWorshippers(w: World, head: Shrine, clicked: number, group: boolean) {
  if (w.inputMask || w.land.landFlags & 0x800) return
  const people = liveWorshippers(w, head)
  if (!people.some(person => person.id === clicked)) return
  selectTrainingOccupants(people, clicked, group)
  const selected = new Set(w.selected)
  for (const p of people) {
    if (p.selectionFlags & 128) selected.add(p.id)
    else selected.delete(p.id)
  }
  w.selected = [...selected]
  w.mode = null
}
