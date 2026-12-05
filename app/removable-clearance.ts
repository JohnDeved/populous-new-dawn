// Detached CPU prototype only. No published save codec or graphic owner.
// Negative IDs are local discriminants for this number-valued TS target field,
// not purported native pool handles. The general allocator remains untouched.
import {
  createObjectCells,
  setCellObject,
  insertObjectIntoCell,
  objectsInCell,
  removeObjectFromCell,
  deleteCellObject,
} from './object-cells.ts'
import { nativePosition } from './world-terrain-runtime.ts'
import type { CellObject, ObjectCells } from './object-cells.ts'
import type { World } from './world-types.ts'
export interface ClearanceDecoration {
  id: number
  slot: number
  model: 7 | 8
  x: number
  z: number
  angle: number
  status: 'active' | 'burn-requested' | 'burning' | 'retired'
  visit?: number
  budget?: number
}
// Logical state belongs to World. This derived index never enters world snapshots,
// nor the live person's shared cell registry.
export interface ClearanceState {
  version: 1
  decorations: ClearanceDecoration[]
}
const cachedIndexes = new WeakMap<World, { state: ClearanceState; cells: ObjectCells }>()
function insertDecoration(w: World, cells: ObjectCells, d: ClearanceDecoration) {
  const n = nativePosition(w, d)
  const record = {
    id: d.id,
    ...n,
    flags2: 0,
    flags3: 0,
    cellNext: 0,
    cellPrevious: 0,
    displacement: { x: 0, y: 0, h: 0 },
  }
  setCellObject(cells, record.id, record)
  insertObjectIntoCell(cells, record, record)
}
export function rebuildClearanceIndex(w: World) {
  cachedIndexes.delete(w)
  const state = w.clearance
  if (!state) return
  const cells = createObjectCells()
  for (const d of state.decorations) if (d.status !== 'retired') insertDecoration(w, cells, d)
  const index = { state, cells }
  cachedIndexes.set(w, index)
  return index
}
function clearanceIndex(w: World) {
  const known = cachedIndexes.get(w)
  return known && known.state === w.clearance ? known : rebuildClearanceIndex(w)
}
export function clearanceCellRecord(w: World, id: number): Readonly<CellObject> | undefined {
  return clearanceIndex(w)?.cells.objects.get(id)
}
export function clearanceDecorations(w: World): readonly ClearanceDecoration[] {
  return w.clearance?.decorations ?? []
}
export function admitDecoration(
  w: World,
  o: {
    type: number
    model: number
    owner: number
    index: number
    x: number
    z: number
    angle: number
  }
) {
  if (o.type !== 5 || o.owner !== 255 || (o.model !== 7 && o.model !== 8)) return
  const state = (w.clearance ??= { version: 1, decorations: [] })
  const index = clearanceIndex(w)!
  const d: ClearanceDecoration = {
    id: -1 - o.index,
    slot: o.index,
    model: o.model,
    x: o.x,
    z: o.z,
    angle: o.angle,
    status: 'active',
  }
  if (state.decorations.some(row => row.slot === d.slot))
    throw new Error('Duplicate authored clearance slot')
  state.decorations.push(d)
  insertDecoration(w, index.cells, d)
}

export function clearanceRefsInCell(w: World, i: number): number[] {
  const index = clearanceIndex(w)
  return index
    ? Array.from(objectsInCell(index.cells, ((i & 127) << 1) | ((i >> 7) << 9)), o => o.id)
    : []
}

export function stepClearanceLifecycle(w: World) {
  const index = clearanceIndex(w)
  if (!index) return
  for (const d of index.state.decorations) {
    if (d.status === 'burn-requested') {
      d.status = 'burning'
      d.visit = 1
      d.budget = 100
      // The separate class-5 model-10 flame and allocator cadence are held.
    } else if (d.status === 'burning') {
      d.visit = 2
      d.budget = 96
      const record = index.cells.objects.get(d.id)
      if (!record || !(record.flags2 & 0x20000))
        throw new Error('Missing owned clearance cell record')
      removeObjectFromCell(index.cells, record)
      deleteCellObject(index.cells, d.id)
      d.status = 'retired'
    }
  }
}
