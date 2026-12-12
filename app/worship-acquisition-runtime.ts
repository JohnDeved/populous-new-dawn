import {
  createWorshipAcquisitionState,
  startWorshipAcquisition,
  startBuildingAcquisition,
  stepWorshipAcquisition,
  type WorshipAcquisitionGeometry,
  type WorshipAcquisitionState,
  type WorshipAcquisitionDrawCommand,
  type WorshipAcquisitionFamily,
  type WorshipTargetModel,
} from './worship-acquisition.ts'
import { random } from './native-math.ts'
import type { Gift, World } from './world-types.ts'

export interface WorshipAcquisitionRuntime {
  controllers: WorshipAcquisitionState
  requests: number[]
  previousDrawCommands: WorshipAcquisitionDrawCommand[]
  clock: {
    elapsed: number
    nextVisit: number
    lastVisit: number
    limiter: number
    normalRate: number
  }
}

export function createWorshipAcquisitionRuntime(): WorshipAcquisitionRuntime {
  return {
    controllers: createWorshipAcquisitionState(),
    requests: [],
    previousDrawCommands: [],
    clock: { elapsed: 0, nextVisit: 0, lastVisit: 0, limiter: 0, normalRate: 40 },
  }
}

// Source-derived nominal periods. The native loop samples both candidates
// before drawing, then selects using the limiter after the UI controllers run.
export function worshipDeadline(
  clock: WorshipAcquisitionRuntime['clock'],
  preLimiter: number,
  start = clock.nextVisit
) {
  const helperRate = preLimiter & 2 ? 14 : preLimiter & 4 ? 20 : preLimiter & 1 ? 24 : 60,
    normalRate = Math.max(12, Math.min(60, Math.trunc(clock.normalRate)))
  return start + Math.trunc(1000 / (clock.limiter ? helperRate : normalRate))
}

export interface WorshipHandoffBridge {
  geometry: (gift: Gift) => WorshipAcquisitionGeometry | null
  cue: (cue: number) => void
  failed: (gift: Gift) => void
}

export function startPendingWorshipAcquisitions(world: World, bridge: WorshipHandoffBridge) {
  const requests = world.worshipAcquisition.requests
  world.worshipAcquisition.requests = []
  const gifts = requests.flatMap(id => {
    const gift = world.gifts.find(candidate => candidate.id === id)
    return (gift?.ordinaryWorship || gift?.buildingAcquisition) &&
      gift.recipient === world.manaWorld.playerTribe
      ? [gift]
      : []
  })
  // Completion-time clones prepend to the native list. Same-turn heads are
  // visited newest authored head first, then their links in ascending slot order.
  // Reverse that clone order here only; the browser payout traversal is unchanged.
  gifts.sort((a, b) => {
    const first = (a.ordinaryWorship ?? a.buildingAcquisition)!,
      second = (b.ordinaryWorship ?? b.buildingAcquisition)!
    return (
      second.completedTurn - first.completedTurn ||
      first.head - second.head ||
      second.slot - first.slot ||
      second.serial - first.serial
    )
  })
  // Notification failures must not abandon the already-detached request batch.
  // Finish its ordered handoffs, then preserve the first thrown value verbatim.
  let notificationFailed = false
  let notificationFailure: unknown
  const notify = (callback: () => void) => {
    try {
      callback()
    } catch (error) {
      if (!notificationFailed) notificationFailure = error
      notificationFailed = true
    }
  }
  for (const gift of gifts) {
    if (gift.buildingAcquisition) {
      notify(() => bridge.cue(0xcc))
      notify(() => bridge.cue(0xcb))
    } else notify(() => bridge.cue(0x71))
    let geometry: WorshipAcquisitionGeometry | null = null
    try {
      geometry = bridge.geometry(gift)
    } catch {
      // A detached/failed HUD must not throw out of the clock or defer a handoff.
    }
    if (!geometry) {
      notify(() => bridge.failed(gift))
      continue
    }
    if (gift.buildingAcquisition) {
      startBuildingAcquisition(
        world.worshipAcquisition.controllers,
        { giftId: gift.id, geometry, model: gift.buildingAcquisition.model },
        () => random(world.cosmeticRandom)
      )
      continue
    }
    startWorshipAcquisition(world.worshipAcquisition.controllers, {
      giftId: gift.id,
      model: gift.ordinaryWorship!.model,
      geometry,
    })
  }
  if (notificationFailed) throw notificationFailure
}

export function visitWorshipAcquisition(
  world: World,
  reselectPanel: (model: WorshipTargetModel, family: WorshipAcquisitionFamily) => void
) {
  const state = world.worshipAcquisition,
    paused = world.paused || !!(world.land.landFlags & 2)
  state.previousDrawCommands = state.controllers.drawCommands
  state.clock.lastVisit = state.clock.nextVisit
  const result = stepWorshipAcquisition(state.controllers, {
    paused,
    random: () => random(world.cosmeticRandom),
  })
  if (result.buildingPanel) reselectPanel(result.buildingPanel, 'building')
  for (const arrival of result.arrivals) {
    // Native panel reopening precedes the arrival flag/handle/timer checks.
    reselectPanel(arrival.model, 'spell')
    if (world.land.landFlags & 8) continue
    const gift = world.gifts.find(candidate => candidate.id === arrival.giftId)
    if (gift?.ordinaryWorship && gift.remaining > 1) gift.remaining = 1
  }
  state.clock.limiter = result.limiterActive ? state.clock.limiter | 4 : state.clock.limiter & ~4
}
