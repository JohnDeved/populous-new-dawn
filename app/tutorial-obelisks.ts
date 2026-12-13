import { missionData, tutorialLevel, type Mission } from './mission-data.ts'
import { TURNS_PER_SECOND } from './world-rules.ts'
import type { Shrine, World } from './world-types.ts'
import { worshipAppearanceModel } from './worship-appearance.ts'
import { createWorship, worshipLinks } from './worship.ts'

type ObjectRecord = Mission['level']['objects'][number]

export const tutorialLessons = new Map([
  [112, 'Tutorial training trigger'],
  [113, 'Tutorial Brave trigger'],
  [110, 'Tutorial Warrior trigger'],
])

export function tutorialObelisk(w: World, head: ObjectRecord): Shrine {
  const settings = head.settings!,
    worship = createWorship(settings)
  return {
    ...worship,
    triggerSlot: head.index,
    verifiedDecorationSlot: null,
    nextSlot: 0,
    slotTimer: 0,
    range: settings[1],
    followers: 0,
    forced: false,
    mode: settings[0],
    morph: null,
    model: worshipAppearanceModel(settings[0]),
    angle: ((head.angle & 2047) / 2048) * Math.PI * 2,
    id: w.nextId++,
    x: head.x,
    z: head.z,
    kind: 'inert',
    name: 'Obelisk',
    progress: 0,
    duration: (worship.target * 4) / TURNS_PER_SECOND,
    uses: 0,
  }
}

export function tutorialLinks(slot: number) {
  const { objects } = missionData(tutorialLevel).level,
    head = objects.find(o => o.index === slot)!
  return worshipLinks(head.settings!).map(id => objects.find(o => o.index + 1 === id)!)
}

// Old development saves included the linked population from turn zero.
// Never re-create missing template ownership from live positions on load.
export function validTutorialTemplates(w: World) {
  if (w.outcome.level !== tutorialLevel) return w.tutorialTemplates === undefined
  const pending = w.tutorialTemplates
  if (!Array.isArray(pending)) return false
  // Slot 2 owns the first Obelisk until the opening flyby releases it.
  // Never accept a second live copy or a countdown on a consumed head.
  const roots = w.shrines.filter(s => s.triggerSlot === 2)
  if (roots.length !== 1) return false
  const [root] = roots,
    nested = root.linkedShrine
  if (
    nested &&
    (nested.triggerSlot !== 42 || nested.uses !== 0 || nested.rewardDelay !== undefined)
  )
    return false
  if (root.uses !== (nested ? 0 : 1)) return false
  const heads = nested ? [...w.shrines, nested] : w.shrines
  // Marker commands find the first head in a coarse cell. A moved
  // trigger can miss its own marker or hide a different lesson.
  const { objects } = missionData(tutorialLevel).level
  for (const head of heads) {
    const source = objects.find(o => o.index === head.triggerSlot)
    if (!source || head.x !== source.x || head.z !== source.z) return false
  }
  const opened = heads.some(s => s.triggerSlot === 42 && s.uses === 1)
  for (const slot of [42, 43, 44, 45]) {
    const matches = heads.filter(s => s.triggerSlot === slot)
    if (matches.length !== Number(slot === 42 || opened)) return false
    const [head] = matches
    if (!head) continue
    const { uses, remaining, active, rewardDelay } = head
    if (
      head.kind !== 'inert' ||
      (uses !== 0 && uses !== 1) ||
      active !== (uses === 0) ||
      remaining !== 1 - uses
    )
      return false
    if (uses === 1) {
      if (rewardDelay !== 0) return false
    } else if (
      rewardDelay !== undefined &&
      (!Number.isInteger(rewardDelay) || rewardDelay < 1 || rewardDelay > 50)
    )
      return false
  }
  // Each lesson forces and consumes its trigger within a single turn.
  const spent = new Set<number>()
  for (const slot of tutorialLessons.keys()) {
    const triggers = w.shrines.filter(s => s.triggerSlot === slot)
    if (triggers.length !== 1) return false
    const [trigger] = triggers
    if (
      trigger.kind !== 'linkedEffects' ||
      trigger.linkedShrine !== undefined ||
      trigger.enabled !== true ||
      // Reset clears a force request on the same turn. These one-use
      // triggers never refill after their first visit.
      typeof trigger.reset !== 'boolean' ||
      (trigger.reset && w.turn !== 0) ||
      trigger.forced !== (trigger.uses === 1) ||
      (trigger.uses !== 0 && trigger.uses !== 1) ||
      trigger.active !== (trigger.uses === 0) ||
      trigger.remaining !== 1 - trigger.uses
    )
      return false
    if (trigger.uses) spent.add(slot)
  }
  if (spent.has(112) && !w.shrines.some(s => s.triggerSlot === 44 && s.uses === 1)) return false
  const state = w.ai?.variables?.[1],
    visit = w.ai?.variables?.[36],
    training = w.ai?.variables?.[37]
  // CPSCR057 reads the Obelisk's remaining use into v1 before training.
  // After the second marker, v1 stays zero until the prompt sets it to 2.
  if (spent.has(110)) {
    if (!spent.has(113) || state !== 3) return false
  } else if (state !== 0 && state !== (spent.has(113) ? 2 : 1)) return false
  // The Warrior camera starts one visit after marker 3. Message 45
  // advances both counters together on the third subsequent visit.
  const { 23: camera, 57: delay } = w.ai.variables
  if (camera === 0) {
    if (delay !== 0) return false
  } else {
    if (!spent.has(110)) return false
    if (camera === 1) {
      if (![0, 1, 2].includes(delay)) return false
    } else if (camera !== 2 || delay !== 3) return false
  }
  if (
    !Number.isInteger(training) ||
    training < 0 ||
    (spent.has(112) ? training !== 9 : training > 7)
  )
    return false
  if (!Number.isInteger(visit) || visit < 0 || visit > 5 || spent.has(113) !== (visit === 5))
    return false
  const settlement = w.shrines.some(s => s.triggerSlot === 45 && s.uses === 1)
  const expected = new Set<number>()
  for (const o of objects) {
    if (o.type !== 6 || o.model !== 6 || (settlement && o.index === 45) || spent.has(o.index))
      continue
    for (const linked of tutorialLinks(o.index))
      if (linked.type === 1 || linked.type === 2) expected.add(linked.index)
  }
  return (
    pending.length === expected.size &&
    pending.every(index => expected.delete(index)) &&
    !expected.size
  )
}
