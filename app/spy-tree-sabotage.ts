import { setLivePersonAnimation, type LivePerson } from './live-people.ts'
import { replanLivePath } from './live-pathfinding.ts'
import { positionDistance, short } from './native-math.ts'
import { personReachedOrder, type PersonOrder } from './person-orders.ts'
import { recoverPersonMovement } from './person-state.ts'
import { requestTreeFire } from './world-effects.ts'
import { nativePosition } from './world-terrain-runtime.ts'
import type { Tree, Unit, World } from './world-types.ts'
import rules from './original-rules.json' with { type: 'json' }
import sprites from './original-units.json' with { type: 'json' }

const cell = (x: number, y: number) => ((x >>> 9) & 127) | (((y >>> 9) & 127) << 7)
const entry = 0x40000000

// 0x439a6a: choose the nearest loose log in the addressed cell first
// (0x44fe80), measured from the Spy. Otherwise 0x4a7730 takes the first
// eligible scenery object in that cell's chain. Same traversal as timber search.
export function spyTreeInCell(w: World, from: { x: number; y: number }, order: PersonOrder) {
  const wanted = cell(order.a, order.b)
  let log: Tree | undefined,
    firstTree: Tree | undefined,
    best = Infinity
  for (let i = w.trees.length - 1; i >= 0; i--) {
    const tree = w.trees[i]
    if (tree.logs <= 0) continue
    const point = nativePosition(w, tree)
    if (cell(point.x, point.y) !== wanted) continue
    if (tree.model === 11) {
      const distance = positionDistance(from, point)
      if (distance < best) {
        log = tree
        best = distance
      }
    } else if (!firstTree && rules.sceneryResourceFlags[tree.model] & 0x10) {
      // The port owns tree lifetimes directly; its terrain omits the native
      // cell's scenery-presence bit. A live eligible member supplies presence.
      firstTree = tree
    }
  }
  return log ?? firstTree
}

// 0x439a00, grounded command 13 (separate from building sabotage, command 15).
export function stepSpyTreeSabotage(w: World, u: Unit, p: LivePerson, order: PersonOrder) {
  const advance = (substate: number) => {
    p.substate = substate
    p.flags2 = (p.flags2 | entry) >>> 0
  }
  if (p.substate === 0) {
    if (p.flags2 & entry) {
      p.flags2 = (p.flags2 & ~entry) >>> 0
      recoverPersonMovement(w, p, (_, object) => setLivePersonAnimation(w, p, object))
    }
    if (!(p.counter & 1) && personReachedOrder(p, order, id => w.vehicles.find(v => v.id === id)!))
      advance(1)
    return 0
  }
  if (p.substate === 1) {
    const target = spyTreeInCell(w, p, order)
    p.workTarget = target?.id ?? 0
    if (!target) return 1
    advance(2)
    return 0
  }
  if (p.substate !== 2 && p.substate !== 3) return 0
  const target = w.trees.find(tree => tree.id === p.workTarget && tree.logs > 0)
  if (!target) {
    advance(0)
    return 0
  }
  if (p.substate === 2) {
    if (p.flags2 & entry) {
      p.flags2 = (p.flags2 & ~entry) >>> 0
      replanLivePath(w, u, p, nativePosition(w, target))
    }
    // The native comparisons sign-extend each coordinate before subtracting.
    if (Math.abs(short(p.goalX) - short(p.x)) < 112 && Math.abs(short(p.goalY) - short(p.y)) < 112)
      advance(3)
    return 0
  }
  if (p.flags2 & entry) {
    p.flags2 = (p.flags2 & ~entry) >>> 0
    p.assignment &= ~8
    p.speed = 0
    setLivePersonAnimation(w, p, 0x65)
    p.f2 = 0
    p.f1 = 1
    p.timer = ((rules.animationDescriptors[p.draw]?.step ?? 0) + 1) * sprites.frameCounts[p.object]
  }
  if (--p.timer > 0) return 0
  requestTreeFire(target, true)
  return 1
}
