// Browser-side observers for the authored Mission 10 route. No setup or commands.
import { liveVehicleCellObjects } from '../app/live-vehicles.ts'
import { short } from '../app/native-math.ts'
import rules from '../app/original-rules.json' with { type: 'json' }
import { vehicleCanApproach, vehicleCanDisembark } from '../app/vehicle-routing.ts'
import { browserPosition, wrappedDistance } from '../app/world-coordinates.ts'
import { nativePosition } from '../app/world-terrain-runtime.ts'

export const cellIndex = ({ x, y }) => ((y & 65535) >>> 9) * 128 + ((x & 65535) >>> 9)
const center = cell => ({ x: (cell % 128) * 512 + 256, y: (cell >>> 7) * 512 + 256 })
const category = (w, cell) => rules.terrainCategoryFlags[w.land.categories[cell] & 15]
const vehicleLand = w => ({
  flags: w.land.flags,
  categories: w.land.categories,
  cellObjects: cell => liveVehicleCellObjects(w, cell),
})

export function nearOrder(boat, order) {
  return Math.hypot(short(boat.x - order.a), short(boat.y - order.b)) <= 512 * Math.SQRT2
}

export function openWater(w, boat, point) {
  return !!(category(w, cellIndex(point)) & 2) && vehicleCanApproach(vehicleLand(w), boat, point)
}

// The ferry accepts an inland order. Its actual unload can be on another
// coast, so keep the full four-connected ground mask separate from the shore.
export function rootIsland(w, boat, root) {
  const start = cellIndex(nativePosition(w, root)),
    ground = new Uint8Array(128 * 128),
    shore = new Map(),
    queue = [start],
    land = vehicleLand(w)
  if (!(category(w, start) & 1)) throw new Error('Root is not on dry ground')
  ground[start] = 1
  for (const cell of queue) {
    const x = cell & 127,
      y = cell >>> 7
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const next = ((y + dy) & 127) * 128 + ((x + dx) & 127)
      if (ground[next] || shore.has(next)) continue
      if (category(w, next) & 1) {
        ground[next] = 1
        queue.push(next)
      } else if (vehicleCanDisembark(land, boat, center(next))) {
        shore.set(next, cell)
      }
    }
  }
  const candidates = Array.from(shore, ([coast, cell]) => {
    const target = browserPosition(center(cell))
    return { coast, cell, target, distance: wrappedDistance(target, root) }
  }).toSorted((a, b) => a.distance - b.distance)
  return { ground, shore, candidates }
}

function unitCell(unit) {
  const x = Math.round((unit.x + 8) * 256),
    y = Math.round((-unit.z - 8) * 256)
  return cellIndex({ x, y })
}

export function onIsland(island, unit) {
  return !!island.ground[unitCell(unit)]
}

export function landed(island, boat, crew) {
  return (
    boat.passengerCount === 0 &&
    boat.passengers.every(id => id === 0) &&
    crew.length > 0 &&
    crew.every(
      u =>
        u &&
        u.team === 'blue' &&
        u.hp > 0 &&
        u.native?.vehicle === 0 &&
        !u.flight &&
        !u.fight &&
        u.native.commandStatus === 0 &&
        onIsland(island, u)
    )
  )
}

export function boatSnapshot(w, island, boat, crew) {
  const cell = cellIndex(boat)
  return {
    id: boat.id,
    turn: w.turn,
    x: boat.x,
    y: boat.y,
    cell,
    adjacent: island.shore.has(cell),
    legal: vehicleCanDisembark(vehicleLand(w), boat, boat),
    seats: [...boat.passengers],
    count: boat.passengerCount,
    crew: crew.map(
      u =>
        u && {
          id: u.id,
          x: u.x,
          z: u.z,
          vehicle: u.native?.vehicle,
          cell: unitCell(u),
          inFlight: !!u.flight,
          onIsland: onIsland(island, u),
        }
    ),
  }
}

// A click on a coast or an empty boat alone cannot prove where the crew left.
export function departingCrew(before, after) {
  const ids = before.seats.filter(id => id && !after.seats.includes(id))
  if (
    !before.legal ||
    !before.adjacent ||
    !after.legal ||
    !after.adjacent ||
    before.cell !== after.cell ||
    before.id !== after.id ||
    after.turn !== before.turn + 1
  )
    throw new Error('Unobserved or illegal shore at departure')
  if (
    !ids.length ||
    ids.length !== before.count - after.count ||
    [before, after].some(s => s.seats.filter(Boolean).length !== s.count)
  )
    throw new Error('Passenger count disagrees with seats')
  for (const id of ids) {
    const rider = before.crew.find(u => u?.id === id),
      launched = after.crew.find(u => u?.id === id)
    if (
      rider?.vehicle !== before.id ||
      launched?.vehicle !== 0 ||
      !launched.inFlight ||
      launched.cell !== after.cell
    )
      throw new Error(`Missing departure for follower ${id}`)
  }
  return ids
}

// Load publishes the exact stored selection, then clears bit 7 and the
// active IDs on resume. Clone together to preserve the object-cell aliases.
export function expectedResume(world) {
  const copy = structuredClone(world)
  copy.paused = false
  copy.selected = []
  for (const unit of copy.units)
    for (const person of [
      unit.native,
      unit.flight,
      unit.entry?.person,
      unit.builder?.person,
      unit.fight?.motion,
      unit.resident?.person,
    ]) {
      if (!person) continue
      person.flags3 = (person.flags3 & ~128) >>> 0
      if ('selectionFlags' in person) person.selectionFlags &= ~128
    }
  return copy
}

// The two store updates happen synchronously inside a single Load click.
// Snapshot them immediately, before the next update can change the same object.
export function watchLoad(store, serialize) {
  const prior = store.getWorld(),
    publications = []
  let restored
  const stop = store.subscribe(() => {
    const world = store.getWorld()
    if (world === prior) return
    restored ??= world
    publications.push({
      sameWorld: world === restored,
      turn: world.turn,
      paused: world.paused,
      selected: [...world.selected],
      serialized: serialize(world),
    })
    if (publications.length === 2) stop()
  })
  return { publications, stop, isCurrent: () => restored === store.getWorld() }
}
