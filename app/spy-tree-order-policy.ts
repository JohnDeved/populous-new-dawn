import { currentPersonOrder, type OrderedPerson, type PersonOrder } from './person-orders.ts'
import type { World } from './world-types.ts'

type Queued = Pick<OrderedPerson, 'commands' | 'commandCursor' | 'immediateCommand'>

// Scope of this port, not a claim that the original forbids all seated arson.
export function isSpyTreeOrder(w: World, p: Queued) {
  return currentPersonOrder(w.buildingOrders, p)?.model === 13
}

export function hasSpyTransportSeat(w: World, p: { id: number; vehicle: number }) {
  return !!p.vehicle || w.vehicles.some(v => v.active && v.passengers.includes(p.id))
}

export function mayActivateSpyOrder(
  w: World,
  p: { id: number; vehicle: number },
  order?: PersonOrder
) {
  return order?.model !== 13 || !hasSpyTransportSeat(w, p)
}
