import { moveDirectedEffect } from './effect-motion.ts'
import { random, short } from './native-math.ts'
import { terrainDrift, terrainPointHeight } from './native-terrain.ts'
import rules from './original-rules.json' with { type: 'json' }
import { terrainSupportsPerson, type CollisionWorld } from './person-collision.ts'
import { bouncePerson, limitPersonVelocity, settlePerson } from './person-physics.ts'
import { browserPosition, shotAngles } from './world-coordinates.ts'
import type { NativePoint, Tree, World } from './world-types.ts'
import type { TimberMotion } from './tornado-timber.ts'

type Insert = (to: NativePoint) => void
type Collision = (world: World) => CollisionWorld

const zeroTarget = { x: 0, y: 0, h: 0 }
const scenery = {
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
}
const noTargets = new Map<number, never>()
const unused = () => {}
const settleEffects = {
  animation: unused,
  release: unused,
  initialize: unused,
  class3: unused,
  canFight: () => false,
  readyToFight: () => false,
}
const drag = (v: number, amount: number) => short(v - Math.sign(v) * Math.min(Math.abs(v), amount))

// 0x4e7a80's free-motion branch. State 1 has consumed the impulse request
// before entering state 7. A second Tornado can still set the airborne bit.
function moveRecoveredTimber(
  w: World,
  tree: Tree,
  m: TimberMotion,
  p: NativePoint,
  collision: Collision
) {
  const to = { ...p }
  if (m.flags2 & 0x4000) return to
  if (!(m.flags2 & 0x80000)) {
    // 0x4e7f00 derives the direction towards the log's cleared destination
    // words. The directed helper accepts that resolved angle pair.
    const [yaw, pitch] = shotAngles(p, zeroTarget)
    const body = {
      ...p,
      yaw,
      pitch,
      speed: m.speed ?? 0,
      flags4: tree.flags4!,
      flags2: m.flags2 | 0x80,
      velocity: m.velocity,
    }
    moveDirectedEffect(w.land, body, 0)
    tree.flags4 = body.flags4
    return { x: body.x, y: body.y, h: body.h }
  }
  const v = m.velocity
  const body = {
    ...scenery,
    ...p,
    flags2: m.flags2,
    state: m.state,
    flags4: tree.flags4!,
    velocity: v,
  }
  if (p.h > terrainPointHeight(w.land, p)) {
    body.flags4 |= 0x400
    v.y = short(v.y - rules.personGravity[0])
    v.x = drag(v.x, 2)
    v.z = drag(v.z, 2)
  } else {
    if (body.flags4 & 0x400 && v.y < -64) v.y = -v.y >> 2
    body.flags4 &= ~0x400
    const drift = terrainDrift(w.land, p)
    const category = w.land.categories[(p.y >>> 9) * 128 + (p.x >>> 9)] & 15
    const friction = rules.personFriction[0][rules.terrainCategoryFlags[category] & 0x3e ? 1 : 0]
    v.x = drag(short(v.x + drift.x), friction)
    v.y = short(v.y + drift.y)
    v.z = drag(short(v.z + drift.z), friction)
  }
  limitPersonVelocity(0, v)
  to.x = (p.x + v.x) & 65535
  to.y = (p.y + v.z) & 65535
  to.h = short(p.h + v.y)
  bouncePerson(collision(w), body, to, true)
  settlePerson(w.land, body, to, w.manaWorld.gameFlags, noTargets, settleEffects)
  to.h = Math.max(to.h, terrainPointHeight(w.land, to))
  m.flags2 = body.flags2
  tree.flags4 = body.flags4
  return to
}

// 0x4a6f40 -> 0x4a80b0 and the state-7 dispatch in 0x4a6480.
export function stepRecoveredTimber(
  w: World,
  tree: Tree,
  m: TimberMotion,
  p: NativePoint,
  collision: Collision,
  insert: Insert
) {
  if (m.state === 7) {
    tree.flags4 = (tree.flags4! | 0x2000) >>> 0
    const to = moveRecoveredTimber(w, tree, m, p, collision)
    insert(to)
    Object.assign(tree, browserPosition(to))
    m.h = to.h
    m.object = 23 + (((to.x >> 6) + (to.y >> 6)) & 3)
    if (!(m.flags2 & 0x80000) && !(tree.flags4! & 0x400)) {
      m.speed = Math.trunc(((m.speed ?? 0) * 22) / 32)
      if (m.speed < 3) {
        m.flags2 |= 4
        m.state = 1
        m.phase = 0
        m.h = terrainPointHeight(w.land, to)
        m.object = 23
        m.countdown = 128
      }
    }
    return false
  }
  if (!m.h) m.flags2 |= 4
  if (m.flags2 & 0x200c) {
    if (m.flags2 & 4) {
      m.flags2 &= ~4
      tree.flags4 = (tree.flags4! & ~0x400) >>> 0
      m.h = terrainPointHeight(w.land, p)
    }
    if (m.flags2 & 0x2000) {
      m.flags2 = (m.flags2 & ~0x2000) | 0x80000
      m.state = 7
      m.phase = 0
      m.speed = 128 + (random(w) & 127)
    }
    if (
      !(tree.flags4! & 0x400) &&
      !terrainSupportsPerson(w.land.categories[(p.y >>> 9) * 128 + (p.x >>> 9)], p)
    ) {
      m.state = 2
      m.phase = 0
      m.life = 0
      m.h = terrainPointHeight(w.land, p)
    }
  }
  if (m.countdown && --m.countdown === 0) {
    tree.logs = 0
    m.flags2 = (m.flags2 & ~0x20000) | 1
    return true
  }
  return false
}
