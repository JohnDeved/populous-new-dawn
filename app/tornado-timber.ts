import { random } from './native-math.ts'
import { stepRecoveredTimber } from './tornado-timber-recovery.ts'
import { terrainSupportsPerson, type CollisionWorld } from './person-collision.ts'
import { stepOwnedPersonPhysics } from './person-physics.ts'
import { damagePerson } from './person-update.ts'
import { placeInTornado, throwFromTornado } from './tornado.ts'
import { browserPosition } from './world-coordinates.ts'
import { nativePosition } from './world-terrain-runtime.ts'
import type { NativePoint, Point, Tree, World } from './world-types.ts'

interface TimberEffects {
  collision: (world: World) => CollisionWorld
  spark: (world: World, point: NativePoint) => void
  sound: (world: World, cue: number, point: Point) => void
}

export interface TimberMotion {
  speed?: number
  countdown?: number
  object?: number
  state: 1 | 2 | 4 | 7
  phase: number
  tornadoId?: number
  h: number
  flags2: number
  heading: number
  life: number
  velocity: { x: number; y: number; z: number }
}

function liveParent(w: World, id: number | undefined) {
  return id === undefined
    ? undefined
    : w.effects.find(f => f.id === id && f.age < f.duration)?.tornado
}

function initialMotion(h: number): TimberMotion {
  return {
    state: 4,
    phase: 0,
    h,
    flags2: 0x20000,
    heading: 0,
    life: 0,
    velocity: { x: 0, y: 0, z: 0 },
  }
}

// 0x50f9da changes only the backlink and airborne flag, even on an already falling log.
export function attachTornadoTimber(w: World, tree: Tree, tornadoId: number) {
  tree.timberMotion ??= initialMotion(nativePosition(w, tree).h)
  const motion = tree.timberMotion
  if (liveParent(w, motion.tornadoId)) return
  motion.tornadoId = tornadoId
  tree.flags4 = ((tree.flags4 ?? 0) | 0x20000400) >>> 0
}

// The loose-log constructor leaves physics index 0. Person-only steering, orders,
// fights and building entry have no owner on this neutral class-5 object.
const timberBody = {
  class: 5,
  model: 11,
  tribe: 255,
  physics: 0,
  flags3: 0x304,
  previousState: 0,
  motionTimer: 0,
  motionMode: 0,
  target: 0,
  workTarget: 0,
  turnAngle: 0,
  turnY: 0,
  slowTurn: 0,
  speed: 0,
  recoveryCounter: 0,
  supportHeight: 0,
  damageAttacker: 255,
}
const noTargets = new Map<number, never>()
const unused = () => {}

// Timber searches walk each cell in reverse insertion order. Crossing a tile
// makes the log its newest entry, including the first displacement of an impulse.
function insertTimber(w: World, tree: Tree, p: NativePoint, to: NativePoint) {
  const moved = !!(((p.x ^ to.x) | (p.y ^ to.y)) & 0xfe00)
  if (moved && w.trees.at(-1) !== tree) {
    const index = w.trees.indexOf(tree)
    if (index !== -1) {
      w.trees.splice(index, 1)
      w.trees.push(tree)
    }
  }
  Object.assign(p, to)
  return moved
}

function moveThrownTimber(
  w: World,
  tree: Tree,
  p: NativePoint,
  motion: TimberMotion,
  effects: TimberEffects
) {
  const body = {
    ...timberBody,
    ...motion,
    ...p,
    flags4: tree.flags4!,
    counter: tree.counter ?? 0,
    angle: motion.heading,
  }
  stepOwnedPersonPhysics(
    {
      land: w.land,
      collision: effects.collision(w),
      gameFlags: w.manaWorld.gameFlags,
      levelFlags: w.manaWorld.levelFlags,
      playerTribe: w.manaWorld.playerTribe,
      buildingModel: () => 0,
      route: () => body,
    },
    body,
    {
      insert: to => insertTimber(w, tree, body, to),
      allocate: (_unitClass, _model, _tribe, to) => effects.spark(w, to),
      damage: (attacker, amount, mode) => damagePerson(body, w.levelFlags2, attacker, amount, mode),
      sound: cue => effects.sound(w, cue, browserPosition(body)),
      animation: unused,
      release: unused,
      initialize: unused,
      class3: unused,
      reveal: unused,
      path: unused,
      canFight: () => false,
      readyToFight: () => false,
    },
    () => noTargets
  )
  Object.assign(p, { x: body.x, y: body.y, h: body.h })
  motion.flags2 = body.flags2
  motion.heading = body.heading
  motion.life = body.life
  tree.flags4 = body.flags4
}

// 0x4a73d0 executes the carry helper and then 0x4e6d00 during the same scenery visit.
export function visitTornadoTimber(w: World, tree: Tree, effects: TimberEffects) {
  if (tree.logs <= 0) return
  const ground = nativePosition(w, tree),
    p = { x: ground.x & 65535, y: ground.y & 65535, h: tree.timberMotion?.h ?? ground.h },
    supported = () => terrainSupportsPerson(w.land.categories[(p.y >>> 9) * 128 + (p.x >>> 9)], p)
  let motion = tree.timberMotion
  if (!motion) {
    if (tree.sceneryBirth !== 'loose-log' || supported()) return
    motion = initialMotion(p.h)
    tree.timberMotion = motion
    tree.flags4 = ((tree.flags4 ?? 0) | 0x20000000) >>> 0
  }
  if (motion.state === 2) {
    if (supported()) {
      motion.state = 1
      motion.h = ground.h
      tree.flags4 = (tree.flags4! & ~0x400) >>> 0
    } else if (p.h <= ground.h) {
      motion.flags2 = (motion.flags2 & ~0x20000) | 1
      tree.logs = 0
      return true
    }
    return
  }
  if (motion.state === 1 || motion.state === 7)
    return stepRecoveredTimber(w, tree, motion, p, effects.collision, to =>
      insertTimber(w, tree, p, to)
    )
  if (tree.flags4! & 0x400) {
    if (motion.tornadoId !== undefined) {
      const parent = liveParent(w, motion.tornadoId)
      if (parent && motion.phase < 19) {
        motion.flags2 = (motion.flags2 | 0x4000) >>> 0
        const to = { ...p }
        placeInTornado(w, to, parent, motion.phase)
        motion.phase++
        insertTimber(w, tree, p, to)
      } else if (!parent || motion.phase === 19) {
        motion.phase = (parent ? motion.phase : random(w) & 7) + 1
        const thrown = { ...p, flags2: motion.flags2, velocity: motion.velocity }
        throwFromTornado(w.land, w, thrown)
        motion.flags2 = thrown.flags2
        delete motion.tornadoId
      }
    }
    if (!(motion.flags2 & 0x4000)) moveThrownTimber(w, tree, p, motion, effects)
    if (!(tree.flags4! & 0x400)) motion.phase = 0
    Object.assign(tree, browserPosition(p))
    motion.h = p.h
  } else if (motion.flags2 & 4) {
    motion.h -= 0x50
    if (motion.h <= ground.h) {
      motion.h = ground.h
      motion.flags2 = (motion.flags2 & ~4) >>> 0
    }
  }
  if (!(tree.flags4! & 0x400) && !(motion.flags2 & 0x100000) && !supported()) {
    motion.state = 2
    motion.phase = 0
    motion.life = 0
    motion.h = nativePosition(w, tree).h
  }
}

const signedWord = (n: number) => Number.isInteger(n) && n >= -32768 && n <= 32767

export function validTimberMotion(tree: Tree) {
  const motion = tree.timberMotion
  if (motion === undefined) return !((tree.flags4 ?? 0) & 0x400) || tree.model !== 11
  return (
    tree.model === 11 &&
    motion !== null &&
    [1, 2, 4, 7].includes(motion.state) &&
    (motion.speed === undefined
      ? motion.state !== 7
      : signedWord(motion.speed) && motion.speed >= 0 && motion.speed <= 255) &&
    (motion.countdown === undefined ||
      (signedWord(motion.countdown) && motion.countdown >= 0 && motion.countdown <= 128)) &&
    (motion.object === undefined ||
      (signedWord(motion.object) && motion.object >= 23 && motion.object <= 26)) &&
    Number.isInteger(motion.phase) &&
    motion.phase >= 0 &&
    motion.phase <= 255 &&
    (motion.tornadoId === undefined ||
      (Number.isSafeInteger(motion.tornadoId) && motion.tornadoId > 0)) &&
    (!(motion.flags2 & 0x4000) ||
      (motion.state === 4 &&
        !!(tree.flags4! & 0x400) &&
        motion.tornadoId !== undefined &&
        motion.phase >= 1 &&
        motion.phase <= 19)) &&
    signedWord(motion.h) &&
    signedWord(motion.life) &&
    Number.isInteger(motion.heading) &&
    motion.heading >= 0 &&
    motion.heading < 2048 &&
    Number.isInteger(tree.flags4) &&
    tree.flags4! >>> 0 === tree.flags4 &&
    Number.isInteger(motion.flags2) &&
    motion.flags2 >>> 0 === motion.flags2 &&
    typeof motion.velocity === 'object' &&
    motion.velocity !== null &&
    [motion.velocity.x, motion.velocity.y, motion.velocity.z].every(signedWord)
  )
}
