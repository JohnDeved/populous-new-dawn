import { beginWorshipTurn, finishWorship, type WorshipState } from './worship.ts'
import type { Shrine, Unit, World } from './world-types.ts'
import rules from './original-rules.json' with { type: 'json' }
import { nativeAngle, short } from './native-math.ts'
import { clearLivePath, replanLivePath } from './live-pathfinding.ts'
import { recoverPersonMovement, stopPersonMovement } from './person-state.ts'
import { setLivePersonAnimation, type LivePerson } from './live-people.ts'
import { sound } from './world-effects.ts'
import { currentPersonOrder } from './person-orders.ts'
import { markPersonSelected } from './person-selection.ts'
import { samePersonCell } from './person-idle.ts'
import { unitAnimationSource } from './unit-animation-source.ts'
import { vaultAtPersonCell, vaultPoints, vaultShapePose } from './vault-geometry.ts'
import { releasePersonRoute, setDirectPersonDestination } from './person-routes.ts'
import { setPersonAnchor } from './person-order-update.ts'
import { liveBuildingShape } from './live-building-shapes.ts'
import { buildingOutsidePoint, buildingPosition, buildingShapeCells } from './building-shapes.ts'
import { terrainPointHeight } from './native-terrain.ts'

// 0043c7a0 case 8 starts the closing morph. The spent trigger must stay
// available for reward provenance after its class-2 body retires.
export function stepVaultDescent(w: World, shrine: Shrine) {
  const fall = shrine.descent
  if (!fall) {
    const morph = shrine.morph
    if (
      shrine.model !== 152 ||
      morph?.to !== 155 ||
      (w.turn - morph.started) >>> 0 < morph.duration
    )
      return
    shrine.model = 155
    shrine.morph = null
    const origin = buildingPosition(vaultShapePose(shrine))
    shrine.descent = { height: terrainPointHeight(w.land, origin), wait: 64 }
    return
  }
  // 00407060 -> 0040baf0 marks every nonempty cell one visit before
  // descent. The nine occupied cells stay registered until retirement.
  if (fall.wait) {
    if (--fall.wait === 0)
      for (const { index } of buildingShapeCells(vaultShapePose(shrine)))
        w.land.flags[index] |= 0x100000
    return
  }
  // Authored buildings currently share the port's zero-based turn clock.
  if (!(w.turn & 31)) sound(w, 0x9f, shrine)
  fall.height = short(fall.height - 6)
  if (fall.height < -799) {
    shrine.model = 0
    delete shrine.descent
  }
}

export function validVaultDescent(world: World) {
  return world.shrines.every(shrine => {
    const fall = shrine.descent
    if (shrine.kind !== 'vault') return fall === undefined
    if (shrine.model !== 155) {
      if (fall !== undefined) return false
      const morph = shrine.morph
      if (!morph || (morph.to !== 155 && morph.from !== 153)) return true
      return (
        shrine.model === 152 &&
        morph.from === 153 &&
        morph.to === 155 &&
        morph.duration === 40 &&
        Number.isInteger(morph.started) &&
        morph.started >= 0 &&
        morph.started <= 0xffffffff &&
        (world.turn - morph.started) >>> 0 < 40
      )
    }
    return (
      !shrine.active &&
      !shrine.morph &&
      !!fall &&
      Number.isInteger(fall.wait) &&
      fall.wait >= 0 &&
      fall.wait <= 64 &&
      Number.isInteger(fall.height) &&
      fall.height >= -799 &&
      fall.height <= 32767
    )
  })
}

export function vaultWorkEligible(w: World, shaman: Unit | undefined, head: Shrine) {
  if (!shaman || shaman.hp <= 0 || shaman.lift || shaman.fight || shaman.casting) return false
  const person = unitAnimationSource(shaman)
  if (
    !person ||
    person !== shaman.native ||
    person.model !== 7 ||
    person.state !== 10 ||
    person.commandStatus !== 33 ||
    w.objectCells.objects.get(shaman.id) !== person
  )
    return false
  const order = currentPersonOrder(w.buildingOrders, person),
    target = person.commandPhase ? person.workTarget : person.target
  if (
    order?.model !== 33 ||
    order.flags & 1 ||
    order.a !== target ||
    shaman.vault?.head !== target ||
    !w.shrines.some(shrine => shrine.id === target && shrine.kind === 'vault' && shrine.model)
  )
    return false
  // 004fb270 accepts any occupied model-18 cell or the linked body's outside cell.
  // The current order must be real, but need not target the trigger being sampled.
  return !!vaultAtPersonCell(w, person) || samePersonCell(person, vaultPoints(head).outside)
}

// 0x4fb270, type 4: the shaman task forces completion separately from the work counter.
export function stepVaultWork(s: WorshipState, phase: number, eligible: boolean, forced: boolean) {
  if (s.reset) forced = false
  if (!beginWorshipTurn(s)) return false
  if (!(phase & 3)) {
    if (eligible && s.work < s.target) s.work++
    else if (!eligible && s.work !== 0) s.work--
  }
  if (!forced) return false
  finishWorship(s)
  return true
}

export type VaultTask = {
  head: number
  phase: number
  entering: boolean
  remaining: number
}
export type VaultAction =
  | 'approach'
  | 'face'
  | 'pray'
  | 'open'
  | 'enter'
  | 'trigger'
  | 'exit'
  | 'close'
  | 'leave'

export type VaultInput = {
  target: number
  targetValid: boolean
  arrived: boolean
  ready: boolean
  triggerExists: boolean
  adjacent: boolean
  open: boolean
}

// Complete 0x43c7a0 task phases; world movement and object animation consume actions.
export function stepVaultTask(
  task: VaultTask,
  input: VaultInput,
  consume?: (action: VaultAction) => void,
  visit?: (phase: number) => void
) {
  const actions: VaultAction[] = []
  const act = (action: VaultAction) => {
    actions.push(action)
    consume?.(action)
  }
  const next = (phase: number) => {
    task.phase = phase
    task.entering = true
  }
  if (!task.phase) {
    task.phase = 1
    task.head = input.target
  }
  if (!input.targetValid) return { done: true, actions }
  if (task.phase === 1) {
    let done = false
    const first = task.entering
    task.entering = false
    if (first) {
      act('approach')
      if (!input.triggerExists) {
        if (!input.adjacent) done = true
        else next(7)
      } else if (input.adjacent && input.ready) next(4)
    }
    if (task.phase === 1 && input.arrived) next(input.open ? 4 : 2)
    if (done) return { done: true, actions: [] }
  }
  // Phase 1 can dispatch a new phase immediately. Later transitions
  // (notably 3 to 4 and 8 to 9) take effect on the following visit.
  visit?.(task.phase)
  if (task.phase === 1) return { done: false, actions }
  const first = task.entering
  if (task.phase >= 2 && task.phase <= 5 && !input.triggerExists) return { done: true, actions }
  task.entering = false
  switch (task.phase) {
    case 2:
      if (first) act('face')
      act('pray')
      if (!input.arrived) next(1) // Native task returns to its approach state.
      else if (input.ready) next(3)
      break
    case 3:
      if (first) {
        task.remaining = 40
        act('open')
      }
      if (--task.remaining < 1) next(4)
      break
    case 4:
      if (first) act('enter')
      if (input.arrived) next(5)
      break
    case 5:
      if (first) task.remaining = 24
      if (--task.remaining < 1) {
        act('trigger')
        next(6)
      }
      break
    case 6:
      if (first) task.remaining = 24
      if (--task.remaining < 1) next(7)
      break
    case 7:
      if (first) act('exit')
      if (input.arrived) next(8)
      break
    case 8:
      if (first) {
        task.remaining = 40
        act('face')
        act('close')
      }
      if (--task.remaining < 1) next(9)
      break
    case 9:
      if (first) act('leave')
      if (input.arrived) return { done: true, actions }
      break
    default:
      throw new Error(`Unsupported Vault task phase ${task.phase}`)
  }
  return { done: false, actions }
}

// 0043c7a0 calls 004458d0 for this person only. The live roster also
// owns selection, so clear the same ID there before the next HUD read.
function updateVaultSelection(w: World, p: LivePerson, phase: number) {
  if (phase >= 4 && phase <= 8) {
    p.flags4 = ((p.flags4 | 128) & ~256) >>> 0
    markPersonSelected(p, false)
    p.flags2 = (p.flags2 | 0x10000) >>> 0
    if (w.selected.includes(p.id)) w.selected = w.selected.filter(id => id !== p.id)
  } else {
    p.flags4 = ((p.flags4 & ~128) | 256) >>> 0
    p.flags2 = (p.flags2 & ~0x10000) >>> 0
  }
}

export function processVaultTask(w: World, u: Unit) {
  const p = u.native!,
    task: VaultTask = {
      head: p.workTarget,
      phase: p.commandPhase,
      entering: !!(p.flags2 & 0x40000000),
      remaining: p.timer,
    },
    target = task.phase ? task.head : p.target,
    head = w.shrines.find(s => s.id === target && s.kind === 'vault' && s.model),
    points = head && vaultPoints(head)
  const previous = task.phase
  const recover = () =>
    recoverPersonMovement(w, p, (person, object) =>
      setLivePersonAnimation(w, person as LivePerson, object)
    )
  const directDestination = (goal: { x: number; y: number }) => {
    clearLivePath(w, u)
    setDirectPersonDestination(w.motionRoutes, p, goal)
  }
  const destination = (goal: { x: number; y: number }, direct = false) => {
    if (direct) directDestination(goal)
    else replanLivePath(w, u, p, goal)
    recover()
  }
  const { done } = stepVaultTask(
    task,
    {
      target,
      targetValid: !!head,
      // First-entry actions install their goal before this is read. A saved task
      // with entering=false instead retains its already-dispatched route endpoint.
      get arrived() {
        return (
          Math.abs(short(p.x) - short(p.goalX)) <= 11 && Math.abs(short(p.y) - short(p.goalY)) <= 11
        )
      },
      ready: !!head && head.work >= head.target,
      triggerExists: !!head?.active,
      adjacent: !!vaultAtPersonCell(w, p),
      open: head?.model === 153,
    },
    action => {
      if (!head || !points) return
      if (action === 'approach') destination(points.outside)
      if (action === 'enter') {
        // 0043c7a0 grants only the linked building, then uses 004e9dd0.
        p.flags4 = ((p.flags4 & ~0x10007) | 2) >>> 0
        destination(points.inside, true)
      }
      if (action === 'exit') {
        p.flags4 = (p.flags4 & ~0x10007) >>> 0
        destination(points.outside, true)
      }
      if (action === 'leave') {
        // 0043c7a0 case9 recovers first, corrects only the idle anchor for an
        // occupied leave cell, then directly dispatches the unchanged leave goal.
        recover()
        const cell = (points.leave.y >>> 9) * 128 + (points.leave.x >>> 9)
        let anchor = points.leave
        if (w.land.flags[cell] & 512) {
          const shape = liveBuildingShape(w, w.land.buildingIds[cell] & 1023)
          if (!shape) throw new Error('Missing building at Vault departure anchor')
          anchor = buildingOutsidePoint(shape)
        }
        setPersonAnchor(p, anchor)
        directDestination(points.leave)
      }
      if (action === 'open' || action === 'close') {
        sound(w, 0x9f, head)
        head.model = 152
        head.morph = {
          from: action === 'open' ? 154 : 153,
          to: action === 'open' ? 153 : 155,
          started: w.turn,
          duration: 40,
        }
      }
      if (action === 'trigger') head.forced = true
      if (action === 'face') {
        // 0043c7a0 stops before facing on both entries. Only closing
        // calls 004d4ee0 to return to the standing animation.
        if (previous === 8)
          stopPersonMovement(p, (person, object) =>
            setLivePersonAnimation(w, person as LivePerson, object)
          )
        else p.speed = 0

        // 0040a980 replaces the route target with a fixed turn angle.
        const angle = nativeAngle(short(points.inside.x - p.x), -short(points.inside.y - p.y))
        p.heading = angle
        p.angle = p.flags2 & 0x8000 ? (angle + 1024) & 2047 : angle
        releasePersonRoute(w.motionRoutes, p)
        clearLivePath(w, u)
        p.turnAngle = angle
        p.flags2 = (p.flags2 | 0x1080) >>> 0
        u.heading = Math.PI - (p.angle * Math.PI) / 1024
      }
      if (action === 'pray')
        setLivePersonAnimation(w, p, rules.personAnimationObjects[27 + p.model])
    },
    phase => updateVaultSelection(w, p, phase)
  )
  if (done) updateVaultSelection(w, p, 0)
  p.workTarget = task.head
  p.commandPhase = task.phase
  p.timer = task.remaining
  p.flags2 = (task.entering ? p.flags2 | 0x40000000 : p.flags2 & ~0x40000000) >>> 0
  u.vault = done ? null : { ...task }
  u.work = done ? null : task.head
  if (head && previous === 3 && task.phase === 4) {
    head.model = 153
    head.morph = null
  }
  return Number(done)
}
