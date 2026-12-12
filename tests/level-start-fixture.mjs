import { releaseTasks } from '../app/world-tasks.ts'
import { removeObjectFromCell } from '../app/object-cells.ts'
import { clearPersonOrders } from '../app/person-orders.ts'
import { orderEffects } from '../app/live-movement.ts'
import { createWorld, tick } from '../app/model.ts'

// Unrelated gameplay fixtures begin after the real opening, never by deleting
// its controllers, stamping completed flags, or restoring the removed instant
// conversion shortcut. Startup-specific tests continue to call createWorld.
export function finishLevelStart(world) {
  const pending = () => world.levelStart.some(site =>
    site.phase !== 4 || site.wave || site.carriers.length ||
    site.stoneTurns.some(turn => turn !== null && world.turn - turn < 20))
  for (let turns = 0; pending() && turns < 256; turns++) tick(world, 1 / 12)
  if (pending()) throw Error('original opening must finish through ordinary turns')
  return world
}
export const createStartedWorld = (...args) => finishLevelStart(createWorld(...args))

// For fixtures which remove the original followers but depend on the
// pre-housing draw sequence. Red normally selects a Warrior before the
// opening ends, so removing that Warrior later cannot isolate the fixture.
export function startWithoutRedHousing(...args) {
  const w = createWorld(...args)
  tick(w, 1 / 12)
  w.ai.states &= ~8
  return finishLevelStart(w)
}

// Isolated-mechanics fixtures that remove actors must also release the actual
// opening-era AI orders those actors now acquired while startup was running.
export function retainFixtureUnits(world, keep) {
  for (const unit of world.units) {
    if (keep(unit)) continue
    const person = unit.native ?? unit.entry?.person ?? unit.builder?.person
    releaseTasks(world, unit)
    if (person) {
      clearPersonOrders(world.buildingOrders, person, orderEffects(world))
      if (person.flags2 & 0x20000) removeObjectFromCell(world.objectCells, person)
      world.objectCells.objects.delete(person.id)
    }
  }
  world.units = world.units.filter(keep)
}
