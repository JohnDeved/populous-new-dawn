import rules from './original-rules.json' with { type: 'json' }
import type { Tree } from './world-types.ts'

export const LOOSE_TIMBER_LIFETIME = 10_800

export function validTimberAge(tree: Tree) {
  if (tree.model !== 11 || tree.logs <= 0) return true
  // A newly dropped log has never been visited. A byte counter alone loses whole 256-turn cycles.
  if (tree.timberAge === undefined) return tree.counter === undefined
  return (
    Number.isInteger(tree.timberAge) &&
    tree.timberAge > 0 &&
    tree.timberAge < LOOSE_TIMBER_LIFETIME &&
    (tree.timberAge & 255) === tree.counter
  )
}

// 0x4a8e20: starting an approach reserves a timber share and resets its 64-turn timer.
export function reserveTimber(
  tree: {
    flags4?: number
    wood?: number
    reservations?: number
    reservationTimer?: number
  },
  wood = tree.wood ?? 0
) {
  if ((tree.flags4 ?? 0) & 0x100000) return
  tree.reservationTimer = 64
  tree.reservations = ((tree.reservations ?? 0) + 1) & 255
  if (tree.reservations >= Math.max(1, Math.trunc(((wood << 16) >> 16) / 100)))
    tree.flags4 = ((tree.flags4 ?? 0) | 0x100000) >>> 0
}

// 0x4a6480: reopen after 63 turns, then drain one reservation per object turn.
export function stepTimberReservations(tree: {
  flags4?: number
  reservations?: number
  reservationTimer?: number
}) {
  if (!tree.reservationTimer) return
  if (tree.reservationTimer > 1) {
    if (--tree.reservationTimer === 1) tree.flags4 = (tree.flags4 ?? 0) & ~0x100000
  } else if (tree.reservations) tree.reservations--
  else tree.reservationTimer = 0
}

// 0x4a79f0: taking timber releases one reserved share immediately.
export function releaseTimberReservation(tree: { flags4?: number; reservations?: number }) {
  tree.flags4 = (tree.flags4 ?? 0) & ~0x100000
  if (tree.reservations) tree.reservations--
}

// 0x4d58c0: one loose log per hundred carried units; failed allocation preserves
// the remainder. World allocation/insertion and the cue belong to the caller.
export function dropCarriedTimber(
  person: { cargo: number },
  allocate: () => boolean,
  sound: () => void
) {
  let cargo = (person.cargo << 16) >> 16
  while (cargo > 0) {
    if (!allocate()) break
    cargo -= 100
    sound()
  }
  person.cargo = Math.max(0, cargo)
}

export type TimberRecipient = { id: number; quota: number; assigned: number }
export type TimberSite = { id: number; distance: number; capacity: number; credited: number }

// 0x5032a0 narrows the timber amount before rounding. For example, 200
// becomes -56 and yields zero reserved trips, while 300 yields one.
const timberShares = (wood: number) => Math.trunc((((wood << 24) >> 24) + 99) / 100) || 0

export function timberRecipients(sites: TimberSite[]) {
  const ranked = sites.slice(0, 64).sort((a, b) => a.distance - b.distance)
  const slots: TimberRecipient[] = []
  for (const { id, capacity, credited } of ranked) {
    if (capacity > credited)
      slots.push({ id, quota: timberShares(capacity - credited), assigned: 0 })
  }
  // The fallback pass starts at the head again, even if a site already
  // appeared in the first pass. Only the original candidate count is visible.
  for (const { id, credited } of ranked) {
    if (slots.length >= ranked.length || slots.length >= 16) break
    slots.push({ id, quota: 0, assigned: timberShares(credited) })
  }
  return slots.slice(0, 16)
}

// 0x5034e0. All carriers on the same queued command share these counts.
export function assignTimberRecipient(slots: TimberRecipient[]) {
  if (!slots.length) return
  let choice = slots[0]
  for (const slot of slots) {
    if (slot.quota > slot.assigned) {
      choice = slot
      break
    }
    if (slot.assigned < choice.assigned) choice = slot
  }
  choice.assigned = ((choice.assigned + 1) << 24) >> 24
  return choice.id
}

// 0x4340a0's harvesting phase. Routing and follow-up orders belong to its caller.
export function startTimberHarvest(personModel: number, sceneryModel: number) {
  return { remaining: sceneryModel === 11 ? 3 : rules.personHarvestTurns[personModel] }
}

export function stepTimberHarvest(work: { remaining: number }) {
  work.remaining = ((work.remaining - 1) << 16) >> 16
  return work.remaining <= 0
}

// 0x496750 phase 5 transfers carried timber after exactly eight object turns.
// Unlike harvesting, this shared native wait finishes only when the short reaches zero.
export function stepTimberDelivery(work: { remaining: number }) {
  work.remaining = ((work.remaining - 1) << 16) >> 16
  return work.remaining === 0
}

// 0x4a7860: transfer cannot exceed the source, request or recipient capacity.
export function timberTransfer(
  available: number,
  carried: number,
  capacity: number,
  requested: number
) {
  return Math.max(0, Math.min(available, requested, capacity - carried))
}

// 0x4a79f0, shared by harvesting and burning. Only surviving scenery is resized.
export function timberScale(wood: number, capacity: number, modelScale: number) {
  const base = Math.trunc(modelScale / 6)
  return Math.trunc(((modelScale - base) * wood) / capacity) + base
}
