import { tipTowardSector } from './building-sinking.ts'
import { movePosition, short } from './native-math.ts'
import { terrainPointHeight, type NativeTerrain } from './native-terrain.ts'
import { terrainSupportsPerson } from './person-collision.ts'
import type { Tree } from './world-types.ts'
import rules from './original-rules.json' with { type: 'json' }

export interface TreeSubmergence {
  state: 1 | 2
  h: number
  dirty: boolean
  tilt: number
  roll: number
}
type Ground = Pick<NativeTerrain, 'categories' | 'flags' | 'heights'>
interface Position {
  x: number
  y: number
}
const category = (ground: Ground, point: Position) =>
  ground.categories[((point.y & 65535) >>> 9) * 128 + ((point.x & 65535) >>> 9)] & 15
const validTip = (n: number) =>
  Number.isInteger(n) && n >= 0 && n <= 2047 && (n <= 625 || n >= 1422)

export function createTreeSubmergence(h: number): TreeSubmergence {
  return { state: 1, h, dirty: false, tilt: 0, roll: 0 }
}

export function validTreeSubmergence(tree: Pick<Tree, 'model' | 'logs' | 'burn' | 'submergence'>) {
  const s = tree.submergence
  if (s === undefined) return true
  return (
    tree.model === 3 &&
    Number.isFinite(tree.logs) &&
    tree.logs > 0 &&
    !tree.burn &&
    s !== null &&
    (s.state === 1 || s.state === 2) &&
    Number.isInteger(s.h) &&
    s.h >= -32768 &&
    s.h <= 32767 &&
    typeof s.dirty === 'boolean' &&
    validTip(s.tilt) &&
    validTip(s.roll)
  )
}

// Ordinary detached model 3, states 1 and 2. A terminal visit still tips
// the freed record after unlinking it. Only state 1 at entry runs tree growth.
export function stepModel3Submergence(ground: Ground, point: Position, tree: TreeSubmergence) {
  if (tree.state === 1) {
    if (!tree.dirty && tree.h !== 0) return false
    tree.dirty = false
    tree.h = terrainPointHeight(ground, point)
    if (!terrainSupportsPerson(category(ground, point), point)) {
      tree.state = 2
      tree.tilt = 0
      tree.roll = 0
    }
    return false
  }
  if (terrainSupportsPerson(category(ground, point), point)) {
    tree.state = 1
    tree.h = terrainPointHeight(ground, point)
    return false
  }
  tree.h = short(tree.h - 16)
  const retired = tree.h <= terrainPointHeight(ground, point) - 500
  for (let sector = 0; sector < 8; sector++) {
    const neighbor = { ...point }
    movePosition(neighbor, sector << 8, 512)
    if (rules.terrainCategoryFlags[category(ground, neighbor)] & 2) {
      tipTowardSector(tree, sector)
      break
    }
  }
  return retired
}
