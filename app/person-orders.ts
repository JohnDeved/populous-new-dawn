import { movePosition } from './native-math.ts'
import { positionsOverlap } from './person-motion.ts'
import type { TimberRecipient } from './timber.ts'
import rules from './original-rules.json' with { type: 'json' }

// Original ten-byte command record: model/flags, reference count, object, payload.
export type PersonOrder = {
  model: number
  flags: number
  references: number
  object: number
  a: number
  b: number
  // Browser representation of the shared model-18 helper on command 7.
  timberRecipients?: TimberRecipient[]
}
export type OrderPool = {
  records: PersonOrder[]
  cursor: number
  active: number
  // Absent in native fixtures and old checkpoints: retain their fixed pool and
  // ushort arithmetic. The scalable world/save policy explicitly opts in.
  scalable?: true
}
export type OrderGroup = { records: PersonOrder[]; count: number; cursor: number }
export type OrderedPerson = {
  id: number
  model: number
  state: number
  substate: number
  x: number
  y: number
  flags2: number
  flags3: number
  flags4: number
  assignment: number
  selectionFlags: number
  commands: number[]
  commandCursor: number
  immediateCommand: number
  orderLocation: number
  commandStatus: number
  workTarget: number
}

// Tribe command 0x1e (0x444f60 / 0x435c10): retain the last selection in bit 0,
// then clear selection. Deselecting does not stop or replace the person's orders.
export function deselectPerson(p: Pick<OrderedPerson, 'selectionFlags' | 'flags3'>) {
  p.selectionFlags = (p.selectionFlags & ~129) | (p.selectionFlags >>> 7)
  p.flags3 = (p.flags3 & ~128) >>> 0
}

// These are required native world consumers, not optional no-op callbacks.
// stopWork resolves the live work target; releaseSpell owns tribe counters/RNG;
// prepare owns native terrain/target correction (0x438730).
export type OrderEffects = {
  prepare: (order: PersonOrder, model: number, a: number, b: number, flags?: number) => void
  stopWork: (person: OrderedPerson) => void
  releaseSpell: (person: OrderedPerson) => void
  deleteObject: (id: number) => void
  releaseFight: (person: OrderedPerson) => void
}

export const emptyPersonOrder = (): PersonOrder => ({
  model: 0,
  flags: 0,
  references: 0,
  object: 0,
  a: 0,
  b: 0,
})
export function createPersonOrderPool(scalable = false): OrderPool {
  return {
    records: Array.from({ length: 800 }, emptyPersonOrder),
    cursor: 1,
    active: 0,
    ...(scalable ? { scalable: true as const } : {}),
  }
}

function changedOrderCount(pool: OrderPool, count: number, delta: number) {
  if (!pool.scalable) return (count + delta) & 65535
  if (
    !Number.isSafeInteger(count) ||
    count < 0 ||
    !Number.isSafeInteger(count + delta) ||
    count + delta < 0
  )
    throw new RangeError('Invalid scalable person-order count')
  return count + delta
}

// Shared by ordinary cancellation and the boarding-only queue cleanup. Check
// both counters before mutating either; malformed saves must not wrap to zero.
export function releasePersonOrderReference(pool: OrderPool, order: PersonOrder) {
  const references = changedOrderCount(pool, order.references, -1),
    active = references ? pool.active : changedOrderCount(pool, pool.active, -1)
  order.references = references
  if (!references && order.timberRecipients) delete order.timberRecipients
  pool.active = active
  return references === 0
}
// Raw command lookup: callers apply their own state/cancellation rules.
export function currentPersonOrder(
  pool: OrderPool,
  person: Pick<OrderedPerson, 'immediateCommand' | 'commands' | 'commandCursor'>
) {
  const id = person.immediateCommand || person.commands[person.commandCursor]
  return id ? pool.records[id] : undefined
}
function descriptor(model: number) {
  const d = rules.personCommands[model]
  if (!d) throw new RangeError(`Unsupported native person command ${model}`)
  return d
}

// 0x436b90: ghost-only people use the descriptor flag instead of its class mask.
export function acceptsPersonOrder(person: { model: number; flags4: number }, model: number) {
  const d = descriptor(model)
  return !!(person.flags4 & 0x800 ? d.flags & 0x4000000 : d.people & (1 << (person.model & 31)))
}

// 0x436be0: inspect all eight slots, wrapping from the active cursor.
export function freePersonOrderSlot(person: Pick<OrderedPerson, 'commands' | 'commandCursor'>) {
  for (let offset = 0; offset < 8; offset++) {
    const slot = (person.commandCursor + offset) % 8
    if (!person.commands[slot]) return slot
  }
  return -1
}

// 0x435780. Payload bytes unused by a command retain their previous contents.
export function writePersonOrder(
  order: PersonOrder,
  model: number,
  first: number,
  point: number,
  flags: number,
  objectId?: (stored: number) => number
) {
  const reference = objectId?.(first) ?? first & 65535
  model &= 255
  first &= 65535
  point &= 65535
  const type = descriptor(model).flags
  order.model = model
  order.flags = flags & 254
  if (type & 1) {
    order.a = ((point << 8) + 128) & 65535
    order.b = (point & 0xff00) + 128
  } else if (type & 0x242) order.a = reference
  else if (type & 4) {
    order.a = reference
    order.b = point
  } else if (type & 0x800) {
    order.a = point
    order.b = ((first << 8) | (first >>> 8)) & 65535
  } else if (type & 0x1000400) order.a = (order.a & 0xff00) | (first & 255)
  else {
    order.a = ((point & 254) + 1) << 8
    order.b = (((point >>> 8) & 254) + 1) << 8
  }
  if (model === 7) {
    order.flags &= ~12
    order.flags |= first === 0 ? 12 : first === 1 ? 4 : first === 2 ? 8 : 0
  }
}

// 0x435730 valid queue domain. Native overflow writes outside its eight slots;
// reject that unsupported memory-corruption path rather than overwrite world fields.
export function queuePersonOrder(group: OrderGroup, model: number, first: number, point: number) {
  if (group.cursor < 0 || group.cursor >= 8 || group.count < 0 || group.count >= 8) {
    throw new RangeError('Native group command queue is full or invalid')
  }
  writePersonOrder(group.records[group.cursor], model, first, point, 0)
  group.cursor++
  group.count++
}

// 0x436c20 and allocator in 0x4359b0. Clears identity but does not reserve a slot:
// until attached, its zero-reference record can be allocated again after wrap.
export function allocatePersonOrder(pool: OrderPool, reserved?: ReadonlySet<number>) {
  const capacity = pool.scalable ? pool.records.length : 800
  let index = pool.cursor
  for (let scanned = 0; scanned < capacity; scanned++, index++) {
    if (index >= capacity) index = 1
    const order = pool.records[index]
    if (order.references || (pool.scalable && reserved?.has(index))) continue
    order.model = 0
    order.flags = 0
    order.object = 0
    pool.cursor = index < capacity - 1 ? index + 1 : 1
    return index
  }
  if (pool.scalable && capacity < 0xffffffff) {
    // Grow only on real exhaustion, not once per follower. A shared group order
    // still owns one record. Array indexes and references stay exact integers.
    const count = Math.min(800, 0xffffffff - capacity)
    for (let i = 0; i < count; i++) pool.records.push(emptyPersonOrder())
    pool.cursor = capacity + 1 < pool.records.length ? capacity + 1 : 1
    return capacity
  }
  return 0
}

// 0x43b120. Only inspect slots after the cursor; this predicate does not wrap.
export function hasFollowingPersonOrder(pool: OrderPool, person: OrderedPerson) {
  for (let slot = person.commandCursor + 1; slot < 8; slot++) {
    const id = person.commands[slot]
    if (id && !(pool.records[id].flags & 1)) return true
  }
  return false
}

// 0x43b010: coalesce the first run of route commands, allowing empty slots
// between them. The record is shared, so conversion is visible to other people.
export function normalizePersonRoute(pool: OrderPool, person: OrderedPerson) {
  if (person.immediateCommand) return
  const route = (id: number) => id !== 0 && [11, 25].includes(pool.records[id].model)
  const first = person.commands.findIndex(route)
  if (first < 0) return
  let last = first
  for (let slot = first; slot < 8; slot++) {
    const id = person.commands[slot]
    if (!id) continue
    if (!route(id)) break
    last = slot
  }
  if (first === last) return
  for (let slot = first; slot <= last; slot++) {
    const order = pool.records[person.commands[slot]]
    if (person.commands[slot] && order.model === 11) {
      order.model = 25
      const cell = order.a
      order.a = (cell & 254) << 8
      order.b = cell & 0xfe00
    }
  }
  person.flags2 = (person.flags2 | 16) >>> 0
}

// 0x4364d0. Preserve effect ordering: work, model-specific cleanup, reference
// release, attached-object deletion, person slot, then fight assignment release.
export function removePersonOrder(
  pool: OrderPool,
  person: OrderedPerson,
  slot: number,
  effects: OrderEffects
) {
  const id = slot < 0 ? person.immediateCommand : person.commands[slot]
  if (id) {
    if (person.state === 10 || person.state === 33) {
      const current = person.immediateCommand || person.commands[person.commandCursor]
      const command = current ? pool.records[current] : undefined
      if (
        command &&
        !(command.flags & 1) &&
        [19, 21].includes(command.model) &&
        person.substate === 1
      )
        effects.stopWork(person)
    }
    const order = pool.records[id]
    if (order.model === 7) person.assignment |= 0x8000
    else if (order.model === 30) effects.releaseSpell(person)
    if (releasePersonOrderReference(pool, order) && order.object) effects.deleteObject(order.object)
    if (slot < 0) person.immediateCommand = 0
    else person.commands[slot] = 0
  }
  person.commandStatus = 0
  if (person.assignment & 32) {
    person.assignment &= ~32
    effects.releaseFight(person)
  }
}

// 0x436d00, including immediate replacement after the new reference is acquired.
export function attachPersonOrder(
  pool: OrderPool,
  person: OrderedPerson,
  id: number,
  slot: number,
  effects: OrderEffects
) {
  const order = pool.records[id]
  const references = changedOrderCount(pool, order.references, 1),
    active = order.references ? pool.active : changedOrderCount(pool, pool.active, 1)
  pool.active = active
  order.references = references
  if (slot >= 0) {
    person.flags3 = (person.flags3 & ~0x2000000) >>> 0
    person.orderLocation = 0
    person.commands[slot] = id
    normalizePersonRoute(pool, person)
  } else {
    if (person.immediateCommand) removePersonOrder(pool, person, -1, effects)
    person.immediateCommand = id
    if (!(person.flags3 & 0x2000000))
      person.orderLocation = (((person.x >>> 8) & 254) | (person.y & 0xfe00)) + 1
  }
}

// 0x436ca0, also used when a building hides an occupant and clears its orders.
export function clearPersonOrders(pool: OrderPool, person: OrderedPerson, effects: OrderEffects) {
  person.commandCursor = 0
  for (let slot = 0; slot < 8; slot++)
    if (person.commands[slot]) removePersonOrder(pool, person, slot, effects)
  if (person.immediateCommand) removePersonOrder(pool, person, -1, effects)
  person.flags2 = (person.flags2 & ~0x8000000) >>> 0
  person.flags4 = (person.flags4 & ~512) >>> 0
}

// Complete 0x4366b0: circular queue advancement, cancellation cleanup and
// same-model repeating commands. Removing an order can change commandStatus.
export function advancePersonOrder(
  pool: OrderPool,
  p: OrderedPerson,
  effects: {
    remove: (slot: number) => void
    resumeVehicle: () => boolean
    resumeBuilding: () => boolean
    canConfigure?: (order: PersonOrder) => boolean
    prepareNext: () => void
    configure: () => void
    recover: () => void
  }
) {
  const repeat = !!(descriptor(p.commandStatus).flags & 0x8000)
  let found = -1
  for (let n = 0, slot = (p.commandCursor + 1) % 8; n < 8; n++, slot = (slot + 1) % 8) {
    const id = p.commands[slot]
    if (!id) continue
    const order = pool.records[id]
    if (order.flags & 1 || effects.canConfigure?.(order) === false) effects.remove(slot)
    else if (!repeat || order.model === p.commandStatus) {
      found = slot
      break
    }
  }
  if (found < 0 && !repeat && (effects.resumeVehicle() || effects.resumeBuilding())) found = 0
  if (found >= 0) {
    p.commandCursor = found
    if (!repeat) effects.prepareNext()
    effects.configure()
    effects.recover()
    return true
  }
  if (repeat) {
    p.commandCursor = 0
    for (let slot = 0; slot < 8; slot++) if (p.commands[slot]) effects.remove(slot)
    if (p.immediateCommand) effects.remove(-1)
    p.flags2 = (p.flags2 & ~0x8000000) >>> 0
    p.flags4 = (p.flags4 & ~512) >>> 0
  }
  return false
}

// 0x4359b0. Pool exhaustion leaves old person orders intact, but always clears
// the group queue. Cancelled/ineligible commands still consume queue positions.
export function commitPersonOrders(
  pool: OrderPool,
  group: OrderGroup,
  people: OrderedPerson[],
  models: [number, number, number],
  effects: OrderEffects
) {
  const ids: number[] = []
  const reserved = pool.scalable ? new Set<number>() : undefined
  let success = true
  for (let i = 0; i < group.count; i++) {
    const id = allocatePersonOrder(pool, reserved)
    ids.push(id)
    reserved?.add(id)
    if (!id) {
      success = false
      break
    }
  }
  if (success)
    for (const person of people) {
      if (!(person.selectionFlags & 128) || (models[0] !== -1 && !models.includes(person.model)))
        continue
      clearPersonOrders(pool, person, effects)
      let position = person.commandCursor
      for (let slot = 0; slot < group.count; slot++, position = (position + 1) % 8) {
        const command = group.records[slot]
        if (command.flags & 1) continue
        if (!acceptsPersonOrder(person, command.model)) continue
        effects.prepare(pool.records[ids[slot]], command.model, command.a, command.b)
        attachPersonOrder(pool, person, ids[slot], position, effects)
      }
    }
  group.count = 0
  group.cursor = 0
  for (const order of group.records) Object.assign(order, emptyPersonOrder())
  return success
}

// Player-click branch of 0x4aa8b0 / 0x444f60, with default keep-selection setting.
// The eighth order finishes and deselects even while Ctrl remains held.
export function playerOrderInput(
  model: number,
  cursor: number,
  ctrl = false,
  shift = false,
  alt = false
) {
  const staged = ctrl && cursor < 7 && !(descriptor(model).flags & 0x2000)
  return {
    flags: (staged ? 128 : 0) | (shift ? 64 : 0),
    nextCursor: staged ? cursor + 1 : 0,
    deselect: cursor === 7 || (!staged && alt),
  }
}

// 0x435cb0: one shared record per click, appended at each selected person's
// first empty circular slot. A full queue uses the native immediate-order slot.
export function appendPersonOrders(
  pool: OrderPool,
  command: PersonOrder,
  people: OrderedPerson[],
  effects: OrderEffects & {
    acknowledge: (first: number, counts: number[]) => void
    special: (parameter: number) => boolean
  },
  replace = false,
  fixedSlot?: number
) {
  const d = descriptor(command.model)
  if (d.flags & 0x2000000) return command.model === 34 ? effects.special(command.a & 255) : true
  const id = allocatePersonOrder(pool)
  if (!id) return false
  const counts = Array<number>(9).fill(0)
  let first = 0
  for (const person of people) {
    if (!(person.selectionFlags & 128)) continue
    if (!acceptsPersonOrder(person, command.model)) continue
    if (replace) clearPersonOrders(pool, person, effects)
    const slot = fixedSlot ?? freePersonOrderSlot(person)
    // Browser divergence: native 00436d00 overwrites an occupied fixed slot and
    // leaks the old record's reference. Release it so every reference keeps an
    // owner (checkpoint ownership invariant, capacity-policy.ts).
    if (fixedSlot !== undefined && person.commands[slot] && person.commands[slot] !== id)
      removePersonOrder(pool, person, slot, effects)
    effects.prepare(pool.records[id], command.model, command.a, command.b, command.flags)
    attachPersonOrder(pool, person, id, slot, effects)
    if (!first) first = person.id
    counts[person.model]++
  }
  effects.acknowledge(first, counts)
  return true
}

// 0x438730, command 8: retain unchanged records and resolve dismantling on issue.
export function prepareBuildingEntryOrder(
  order: PersonOrder,
  a: number,
  b: number,
  flags: number,
  dismantling: boolean
) {
  if (order.model === 8 && order.a === a && order.b === b) return
  Object.assign(order, { model: dismantling ? 10 : 8, a, b, flags: order.flags | flags })
}

// 0x438730 for point commands 3/9/32, including unchanged-record short circuit.
// Coast correction happens first; building lookup still uses the original cell.
export function prepareMovementOrder(
  order: PersonOrder,
  point: { x: number; y: number },
  flags: number,
  land: { categories: Uint8Array; flags: Uint16Array | Uint32Array; buildingIds: Uint16Array },
  outside: (id: number) => { x: number; y: number },
  model: 3 | 9 | 32 = 3
) {
  const x = point.x & 65535,
    y = point.y & 65535
  if (order.model === model && order.a === x && order.b === y) return
  order.model = model
  order.flags |= flags & 255
  order.a = x
  order.b = y
  const cell = (y >> 9) * 128 + (x >> 9)
  const coastal = coastalDestination(land.categories, x, y)
  if (coastal) {
    order.a = coastal.x
    order.b = coastal.y
  }
  if (land.flags[cell] & 512) {
    const to = outside(land.buildingIds[cell] & 1023)
    order.a = to.x & 65535
    order.b = to.y & 65535
  }
}

function coastalDestination(categories: Uint8Array, x: number, y: number) {
  const category = categories[(y >> 9) * 128 + (x >> 9)] & 15
  if (!(rules.terrainCategoryFlags[category] & 60)) return null
  const to = { x: (x & 0xfe00) + 256, y: (y & 0xfe00) + 256 }
  movePosition(to, (rules.terrainCategoryDirections[category] & 7) << 8, 512)
  return to
}

// 0x438730: a packed area center (19/21) or target location (10) moves
// off coastal cells; the other payload word and unchanged-record flags survive.
export function prepareCellOrder(
  order: PersonOrder,
  payload: { a: number; b: number },
  flags: number,
  categories: Uint8Array,
  model: 10 | 11 | 19 | 21 = 21
) {
  const a = payload.a & 65535,
    b = payload.b & 65535
  if (order.model === model && order.a === a && order.b === b) return
  order.model = model
  order.flags |= flags & 255
  order.a = a
  order.b = b
  const field = model === 10 ? 'b' : 'a',
    cell = order[field]
  const coastal = coastalDestination(categories, (cell & 254) << 8, cell & 0xfe00)
  if (coastal) order[field] = ((coastal.x >>> 8) & 254) | (coastal.y & 0xfe00)
}

// 0x43bb60: command payloads use raw points or packed cell centers. The square
// overlap shares the original 65535 seam fold with person/physics comparisons.
export function personReachedOrder(
  p: { x: number; y: number; model: number; flags4: number; vehicle: number },
  order: PersonOrder,
  vehicle: (id: number) => { x: number; y: number }
) {
  const flags = descriptor(order.model).flags
  let to = { x: order.a, y: order.b }
  if (flags & 0x804) {
    const cell = flags & 4 ? order.b : order.a
    to = { x: ((cell & 254) + 1) * 256, y: (((cell >>> 8) & 254) + 1) * 256 }
  }
  const radius = p.vehicle ? (p.flags4 & 0x2000000 ? 320 : 256) : rules.personArrivalRadius[p.model]
  return positionsOverlap(p.vehicle ? vehicle(p.vehicle) : p, radius, to, 56)
}

// 0x4336c0, ordinary movement command 3 (also used by command 25).
export function stepMovementOrder(
  p: {
    x: number
    y: number
    model: number
    flags4: number
    vehicle: number
    counter: number
    goalX: number
    goalY: number
  },
  order: PersonOrder,
  categories: Uint8Array,
  vehicle: (id: number) => { x: number; y: number }
) {
  if (p.counter & 3) return false
  const near = (a: { x: number; y: number }, b: { x: number; y: number }, r: number) =>
    Math.abs(((a.x << 16) >> 16) - ((b.x << 16) >> 16)) < r &&
    Math.abs(((a.y << 16) >> 16) - ((b.y << 16) >> 16)) < r
  const goal = { x: p.goalX, y: p.goalY }
  if (p.vehicle) {
    const category = categories[(goal.y >> 9) * 128 + (goal.x >> 9)] & 15
    if (p.flags4 & 0x2000000 || rules.terrainCategoryFlags[category] & 2) {
      goal.x = (goal.x & 0xfe00) + 256
      goal.y = (goal.y & 0xfe00) + 256
    }
    return near(goal, vehicle(p.vehicle), 353)
  }
  return p.flags4 & 0x4000000 ? near(goal, p, 568) : personReachedOrder(p, order, vehicle)
}
