import { terrainDrift, terrainPointHeight, type NativeTerrain } from './native-terrain.ts'
import { canSettleMotion, leaveBlockedCell, limitPersonVelocity } from './person-physics.ts'
import rules from './original-rules.json' with { type: 'json' }

export interface DirectedEffect {
  x: number
  y: number
  h: number
  flags2: number
  flags4: number
  speed: number
  yaw: number
  pitch: number
  velocity: { x: number; y: number; z: number }
}
const short = (n: number) => (n << 16) >> 16
function drag(n: number, amount = 2) {
  if (Math.abs(n) < amount) return 0
  return short(n < 0 ? n + amount : n - amount)
}

// Directed branch of 0x4e7a80, shared by spell trails and detached building faces.
// Flags 0x40000 suppress gravity; impulses and free-motion objects use other branches.
export function moveDirectedEffect(
  land: Pick<NativeTerrain, 'heights' | 'flags'>,
  p: DirectedEffect,
  physics: number
) {
  if (p.flags2 & 0x4000) return
  if (p.flags2 & 0x82000 || !(p.flags2 & 0x80)) throw new Error('Unported effect motion flags')
  moveAlongDirection(land, p, physics)
}

function moveAlongDirection(
  land: Pick<NativeTerrain, 'heights' | 'flags'>,
  p: DirectedEffect,
  physics: number
) {
  const v = p.velocity
  v.x = 0
  v.z = 0
  if (p.flags2 & 0x40000) v.y = 0
  if (p.speed >= 0) {
    const horizontal = Math.imul(rules.sine[p.pitch & 2047], p.speed) >> 16
    v.x = short(Math.imul(rules.sine[p.yaw & 2047], horizontal) >> 16)
    v.z = short(Math.imul(rules.sine[(p.yaw + 512) & 2047], horizontal) >> 16)
    const vertical = Math.imul(rules.sine[(p.pitch + 512) & 2047], p.speed >> 1) >> 16
    v.y = short(v.y + vertical)
    if (!(p.flags2 & 0x40000)) v.y = short(v.y - short(rules.personGravity[physics]))
    v.x = drag(v.x)
    v.z = drag(v.z)
    limitPersonVelocity(physics, v)
    p.x = (p.x + v.x) & 65535
    p.y = (p.y + v.z) & 65535
    p.h = short(p.h + v.y)
  }
  const ground = terrainPointHeight(land, p)
  p.flags4 = (p.flags4 | 0x400) >>> 0
  if (p.h <= ground) {
    p.flags4 &= ~0x400
    v.y = 0
  }
  if (!(p.flags2 & 2)) p.h = Math.max(p.h, ground)
}

function fragmentCell(point: { x: number; y: number }) {
  return ((point.y & 65535) >> 9) * 128 + ((point.x & 65535) >> 9)
}

// 0x4e7a80 runs the impulse displacement first, then airborne or directed travel.
// Class 10/model 7 uses physics 0 and has no building-entry or fighting state.
export function moveThrownFragment(
  land: Pick<NativeTerrain, 'heights' | 'flags' | 'categories' | 'walkMasks'>,
  p: DirectedEffect
) {
  const v = p.velocity
  const move = () => {
    p.x = (p.x + v.x) & 65535
    p.y = (p.y + v.z) & 65535
    p.h = short(p.h + v.y)
  }
  const bounce = (reflect: boolean) => {
    if (land.flags[fragmentCell(p)] & 0x80200)
      leaveBlockedCell(p, v, reflect, point => land.flags[fragmentCell(point)])
  }
  limitPersonVelocity(0, v, true)
  move()
  v.y = short(v.y - rules.personGravity[0])
  if (!(rules.personPhysicsFlags[0] & 4)) bounce(false)
  p.h = Math.max(p.h, terrainPointHeight(land, p))
  if (!(p.flags2 & 0x80000)) {
    moveAlongDirection(land, p, 0)
    return
  }
  if (p.h > terrainPointHeight(land, p)) {
    p.flags4 |= 0x400
    v.y = short(v.y - rules.personGravity[0])
    v.x = drag(v.x)
    v.z = drag(v.z)
  } else {
    if (p.flags4 & 0x400 && v.y < -64) v.y = -v.y >> 2
    p.flags4 &= ~0x400
    const drift = terrainDrift(land, p)
    const category = rules.terrainCategoryFlags[land.categories[fragmentCell(p)] & 15]
    const friction = rules.personFriction[0][category & 0x3e ? 1 : 0]
    v.x = drag(short(v.x + drift.x), friction)
    v.y = short(v.y + drift.y)
    v.z = drag(short(v.z + drift.z), friction)
  }
  limitPersonVelocity(0, v)
  move()
  bounce(true)
  if (canSettleMotion(land, p, 0, p.flags4, v)) p.flags2 &= ~0x80000
  p.h = Math.max(p.h, terrainPointHeight(land, p))
}
