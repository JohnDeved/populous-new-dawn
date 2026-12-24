import type { Unit, World } from './world-types.ts'
import { BuilderTask } from './building-workers.ts'

export function builderActivity(u: Unit) {
  const task = u.builder?.task
  return (
    task === BuilderTask.Approach ||
    task === BuilderTask.Work ||
    task === BuilderTask.Fetch ||
    task === BuilderTask.Level ||
    task === BuilderTask.ClearScenery ||
    task === BuilderTask.ClearPeople ||
    task === BuilderTask.Leave
  )
}

export function unitAnimationSource(u: Unit) {
  if (u.flight) return u.flight
  if (u.fight?.action === 'encounter') return u.fight.motion!
  if (u.fight?.motion && ['walk', 'idle'].includes(u.fight.animation ?? '')) return u.fight.motion
  // Command 25 routes run the command-3 movement body (0x432590 case 0x16).
  if (
    u.native &&
    (u.native.guardInputPending ||
      u.native.state !== 10 ||
      [3, 6, 13, 15, 16, 17, 18, 19, 21, 25, 27, 30, 31, 32, 33].includes(u.native.commandStatus))
  )
    return u.native
  if (u.entry) return u.entry.person
  return builderActivity(u) && !u.fight && !u.fighting && !u.casting && !u.lift
    ? (u.builder?.person ?? null)
    : null
}

// 00520300 stops the approach before phase 45. Draw 18 starts with
// f1 = 0, so 004ee7b0 advances immediately after the first visible frame.
export function directWaitFrame(w: World, wait: NonNullable<Unit['directWait']>) {
  const age = (w.turn - wait.turn) >>> 0
  return (wait.frame + Math.ceil(age / 2)) % 6
}

// 0051a2a0 phases 44 and 40. Draw precedes 004ee7b0, so f1=1
// holds the first frame twice. Recovery freezes frame zero until the
// tracked shot disappears or the sixth recovery visit completes.
export function directFireFrame(w: World, volley: NonNullable<Unit['directFire']>) {
  const age = (w.turn - volley.turn) >>> 0
  if (age < 5) return Math.max(0, age - 1)
  if (age < 10 && w.effects.some(fx => fx.id === volley.projectile)) return 0
  return undefined
}

export function queuedTimberPerson(u: Unit) {
  const p = u.native
  return p?.commandStatus === 7 &&
    p.state === 10 &&
    p.model === 2 &&
    p.substate < 4 &&
    !p.vehicle &&
    !(p.flags2 & 0x80000) &&
    !p.immediateCommand &&
    !u.flight &&
    !u.fight &&
    !u.fighting &&
    !u.casting &&
    !u.lift
    ? p
    : null
}

// 004a4960 reads the same frame for audio and drawing, then advances it.
// The browser draws after the logical visits, including on catch-up frames.
export const timberDrawFrames = new WeakMap<NonNullable<Unit['native']>, number>()

// Fight artwork owns a native phase without changing AI, command or selection
// queries that still use the existing gameplay adapter above.
export function unitRenderAnimationSource(u: Unit) {
  const worker = queuedTimberPerson(u)
  if (
    worker &&
    (u.harvest
      ? worker.object === 88
      : u.path.length && (worker.object === 40 || worker.object === 72))
  )
    return worker
  if (
    !u.flight &&
    u.fight?.motion &&
    u.fight.nativeAttackAnimation === true &&
    ['attack', 'strike', 'special', 'approach'].includes(u.fight.action)
  )
    return u.fight.motion
  if (
    !u.flight &&
    u.fight?.motion &&
    u.fight.nativeRecoilAnimation === true &&
    ['recoil', 'push', 'approach'].includes(u.fight.action)
  )
    return u.fight.motion
  return unitAnimationSource(u)
}
