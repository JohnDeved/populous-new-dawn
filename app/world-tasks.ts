import { type Unit, type World } from './world-types.ts'
import { deleteCellObject, removeObjectFromCell } from './object-cells.ts'
import { leaveLiveBuilding, cancelBuildingEntry, type LivePerson } from './live-people.ts'
import { cancelLiveResting } from './live-resting.ts'
import { cancelLiveBuildingAttack } from './live-building-combat.ts'
import { cancelLiveOrder, orderEffects } from './live-movement.ts'
import { clearPersonOrders, type OrderedPerson } from './person-orders.ts'
import { clearLivePath } from './live-pathfinding.ts'

export function clearFightAssignment(u: Unit) {
  if (u.flight && u.flight.workFlags === u.fight?.group) u.flight.workFlags = 0
  if (u.fight?.motion) {
    const p = u.fight.motion
    p.workFlags = 0
    if (p.immediateCommand || p.commands.some(Boolean)) u.native = p
  }
  u.fight = null
}

// Call only after terminal task cancellation, with the captured unique physical
// owners. Ordinary cancellation deliberately preserves some queues for handoffs.
export function clearRetiredPersonOrders(
  w: World,
  people: Iterable<OrderedPerson | null | undefined>
) {
  const effects = orderEffects(w)
  for (const person of people) if (person) clearPersonOrders(w.buildingOrders, person, effects)
}

export function retainedPeople(u: Unit) {
  return [
    ...new Set([u.native, u.flight, u.fight?.motion, u.entry?.person, u.builder?.person]),
  ].filter(Boolean) as LivePerson[]
}

export function releaseRetiredPeople(w: World, source: Unit) {
  const people = retainedPeople(source)
  // Release the physical building slot before task cleanup discards its owner.
  const occupant = release(w, source)
  if (occupant && !people.includes(occupant)) people.push(occupant)
  // Ordinary cancellation deliberately preserves AI patrol orders. Terminal
  // removal retires these people, so every remaining queue owner must release.
  clearRetiredPersonOrders(w, people)
  return people
}

// Immediate person removal, shared by ghost removal and script 1216.
// This path releases the person without a combat death or a corpse.
export function removeLivePerson(w: World, u: Unit) {
  const index = w.units.indexOf(u)
  if (index === -1) return
  for (const person of releaseRetiredPeople(w, u))
    if (person.flags2 & 0x20000) removeObjectFromCell(w.objectCells, person)
  deleteCellObject(w.objectCells, u.id)
  w.selected = w.selected.filter(id => id !== u.id)
  w.units.splice(index, 1)
}

export function release(w: World, u: Unit, preserveOrders = false, preserveResting = false) {
  const occupant = u.inside !== null ? leaveLiveBuilding(w, u) : undefined
  u.inside = null
  releaseTasks(w, u, preserveOrders, preserveResting)
  return occupant
}
export function releaseTasks(w: World, u: Unit, preserveOrders = false, preserveResting = false) {
  // A replacement clears queued G before resting's eager state initializer.
  // Keep native bit16: it legitimately prepares the replacement next turn.
  if (!preserveOrders && u.native?.guardInputPending) cancelLiveOrder(w, u)
  if (!preserveResting) cancelLiveResting(w, u)
  if (preserveOrders) {
    // Combat takes the same person/queue; its state initializer releases training slots.
    u.entry = undefined
  } else {
    cancelLiveBuildingAttack(w, u)
    cancelLiveOrder(w, u)
    cancelBuildingEntry(w, u)
  }
  clearTaskBindings(w, u, preserveOrders)
}

// Detach browser task adapters after their native owner has handled cancellation.
// Player packets restart that owner once, after the shared allocation attempt.
export function clearTaskBindings(w: World, u: Unit, preserveOrders = false) {
  delete u.resident
  const directTree = preserveOrders && u.work === null ? u.tree : null
  clearLivePath(w, u)
  u.vault = null
  u.work = null
  u.tree = directTree
  u.harvest = undefined
  u.delivery = undefined
  u.builder = undefined
  u.target = null
  u.guard = false
  u.timer = 0
  u.casting = null
  u.fighting = false
  u.directFire = undefined
  u.directWait = undefined
  clearFightAssignment(u)
  u.idleTurns = 0
}
