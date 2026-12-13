import { missionData, tutorialLevel, type Mission } from './mission-data.ts'
import { TURNS_PER_SECOND } from './world-rules.ts'
import type { Shrine, World } from './world-types.ts'
import { worshipAppearanceModel } from './worship-appearance.ts'
import { createWorship, worshipLinks } from './worship.ts'

type ObjectRecord = Mission['level']['objects'][number]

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
  // A cloned head can own its linked group only once. Reject duplicates
  // before a later countdown can try to release the same slots again.
  const opened = w.shrines.some(s => s.triggerSlot === 42 && s.uses === 1)
  for (const slot of [43, 44, 45]) {
    const heads = w.shrines.filter(s => s.triggerSlot === slot)
    if (heads.length !== Number(opened)) return false
    const [head] = heads
    if (
      head &&
      (head.kind !== 'inert' ||
        (head.uses !== 0 && head.uses !== 1) ||
        head.active !== (head.uses === 0) ||
        (head.uses && head.rewardDelay))
    )
      return false
  }
  const released = w.shrines.some(s => s.triggerSlot === 45 && s.uses === 1)
  const expected = new Set<number>()
  for (const o of missionData(tutorialLevel).level.objects) {
    if (o.type !== 6 || o.model !== 6 || (released && o.index === 45)) continue
    for (const linked of tutorialLinks(o.index))
      if (linked.type === 1 || linked.type === 2) expected.add(linked.index)
  }
  return (
    pending.length === expected.size &&
    pending.every(index => expected.delete(index)) &&
    !expected.size
  )
}
