import { vehicleApparentTribe, type World, type Vehicle } from './world-types.ts'
import { selectVehicleOccupants } from './vehicle-panel.ts'
import { vehicleExit } from './live-vehicles.ts'
import { vehicleReady } from './vehicle-routing.ts'
import { unloadVehiclePeople, vehicleUnloadReady } from './vehicle-unload.ts'
import { clearPersonOrders } from './person-orders.ts'
import { orderEffects } from './live-movement.ts'
import { publishLiveVehicleLaunch } from './live-people.ts'
import rules from './original-rules.json' with { type: 'json' }

export function liveVehiclePassengers(w: World, v: Vehicle) {
  return v.passengers.slice(0, rules.vehicleCapacity[v.model]).flatMap(id => {
    const unit = w.units.find(u => u.id === id && u.hp > 0),
      person = w.pathfinding.people.get(id) ?? unit?.native
    return unit && person ? [{ unit, person }] : []
  })
}
export function selectVehiclePassenger(w: World, v: Vehicle, id: number, all: boolean) {
  const people = liveVehiclePassengers(w, v).map(({ person }) => ({
    id: person.id,
    model: person.model,
    flags3: person.flags3,
    flags4: person.flags4,
    selectionFlags: (person.selectionFlags & ~128) | (w.selected.includes(person.id) ? 128 : 0),
  }))
  selectVehicleOccupants(people, id, all)
  for (const p of people) {
    const source = w.pathfinding.people.get(p.id) ?? w.units.find(u => u.id === p.id)?.native
    if (source) {
      source.selectionFlags = p.selectionFlags
      source.flags3 = p.flags3
    }
  }
  const ids = new Set(people.map(p => p.id))
  w.selected = [
    ...w.selected.filter(selectedId => !ids.has(selectedId)),
    ...people.filter(p => p.selectionFlags & 128).map(p => p.id),
  ]
}
export function canUnloadVehicle(w: World, v: Vehicle) {
  return (
    !!v.active &&
    !!v.passengerCount &&
    vehicleUnloadReady(v, vehicleReady(w.land, v), vehicleExit(w, v).found)
  )
}
export function unloadLiveVehicle(w: World, v: Vehicle) {
  if (!canUnloadVehicle(w, v)) return false
  runUnloadCommand(w, v, true)
  return true
}

// 004ff1d0 checks the apparent owner and the first seat's selection bit.
// Action 0x75 emits 0x60(vehicle, 0) even if the exit search will fail.
export function releaseVehicleDriver(w: World, id: number) {
  const v = w.vehicles.find(vehicle => vehicle.id === id)
  if (!v?.active || !v.passengerCount || vehicleApparentTribe(v) !== w.manaWorld.playerTribe)
    return false
  const driver = liveVehiclePassengers(w, v).find(({ person }) => person.id === v.passengers[0])
  if (driver && driver.person.selectionFlags & 128) return false
  runUnloadCommand(w, v, false)
  return true
}

function runUnloadCommand(w: World, v: Vehicle, all: boolean) {
  unloadVehiclePeople(
    w,
    v,
    new Map(liveVehiclePassengers(w, v).map(({ person }) => [person.id, person])),
    {
      exit: () => vehicleExit(w, v),
      clearOrders: p => clearPersonOrders(w.buildingOrders, p, orderEffects(w)),
      launched: p => publishLiveVehicleLaunch(w, p),
    },
    all
  )
}
