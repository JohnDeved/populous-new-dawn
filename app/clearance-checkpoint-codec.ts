import { missionData, missionNumbers } from './mission-data.ts'
import { rebuildClearanceIndex, type ClearanceDecoration } from './removable-clearance.ts'
import type { World } from './world-types.ts'

type Row = Pick<ClearanceDecoration, 'slot' | 'model' | 'status' | 'visit' | 'budget'> & {
  type: 5
  owner: 255
}
export type Envelope = { version: 4 | 5; world: World; removableScenery?: Row[] }
function canonical(level: number) {
  if (!missionNumbers.some(n => n === level)) throw Error('unknown mission')
  return missionData(level).level.objects.filter(
    s => s.type === 5 && s.owner === 255 && (s.model === 7 || s.model === 8)
  )
}
export function checkEnvelope(raw: unknown): Envelope {
  const e = raw as Envelope
  if (!e || !e.world || ![4, 5].includes(e.version) || Object.hasOwn(e.world, 'clearance'))
    throw Error('invalid envelope')
  if (e.version === 4) {
    if (Object.hasOwn(e, 'removableScenery')) throw Error('unexpected v4 section')
    return e
  }
  const slots = new Map(canonical(e.world.outcome.level).map(s => [s.index, s]))
  if (!Array.isArray(e.removableScenery) || e.removableScenery.length !== slots.size)
    throw Error('membership cardinality')
  for (const item of e.removableScenery) {
    const src = slots.get(item?.slot)
    if (!src || item.type !== 5 || item.owner !== 255 || item.model !== src.model)
      throw Error('authored identity')
    const timed = item.status === 'burning' || item.status === 'retired'
    const keys = ['slot', 'type', 'owner', 'model', 'status', ...(timed ? ['visit', 'budget'] : [])]
    if (Object.keys(item).length !== keys.length || keys.some(k => !Object.hasOwn(item, k)))
      throw Error('row shape')
    if (
      !(
        item.status === 'active' ||
        item.status === 'burn-requested' ||
        (item.status === 'burning' && item.visit === 1 && item.budget === 100) ||
        (item.status === 'retired' && item.visit === 2 && item.budget === 96)
      )
    )
      throw Error('phase tuple')
    slots.delete(item.slot)
  }
  return e
}
export function encodeCheckpoint(w: World): Envelope {
  const world = structuredClone(w)
  const state = world.clearance
  delete world.clearance
  if (!state) return checkEnvelope({ version: 4, world })
  if (state.version !== 1) throw Error('unknown clearance owner')
  return checkEnvelope({
    version: 5,
    world,
    removableScenery: state.decorations.map(({ slot, model, status, visit, budget }) => ({
      slot,
      model,
      status,
      type: 5,
      owner: 255,
      ...(visit === undefined ? {} : { visit }),
      ...(budget === undefined ? {} : { budget }),
    })),
  })
}
export function rebuildCheckpointClearance(world: World, e: Envelope) {
  if (e.version === 4) return
  const rows = new Map(e.removableScenery!.map(row => [row.slot, row]))
  world.clearance = {
    version: 1,
    decorations: canonical(world.outcome.level).map(s => {
      const { slot, model, status, visit, budget } = rows.get(s.index)!
      return {
        slot,
        model,
        status,
        ...(visit === undefined ? {} : { visit }),
        ...(budget === undefined ? {} : { budget }),
        id: -1 - slot,
        x: s.x,
        z: s.z,
        angle: s.angle,
      }
    }),
  }
  rebuildClearanceIndex(world)
}
