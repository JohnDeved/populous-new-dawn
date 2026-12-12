import { HOME, sound, tick, TURNS_PER_SECOND, type World, type TurnObserver } from './model.ts'
import { animateLiveObjects } from './live-people.ts'
import { stepMessages } from './messages.ts'
import { animateAngelPresentations } from './angel-presentation.ts'
import { animateStoneHeads } from './stone-head-animation.ts'
import { worshipDeadline } from './worship-acquisition-runtime.ts'

export interface GameClock extends TurnObserver {
  animationTime: number
  animationFrame: number
  worshipVisit?: () => void
  templeVisit?: () => void
  nextModelVisit?: number
  modelFrame?: number
  pausedPanelTurns?: number
  presentationHidden?: () => boolean
  // One original draw-loop iteration (main_3 0x4a4450 -> draw_main). The
  // original keeps drawing while paused (land_flags_1 & 2); only 0x4ee770's
  // sprite animation stops. Running visits coincide with the 24 Hz presentation
  // visit; paused visits continue at the same adapter rate of elapsed time.
  drawVisit?: () => void
  pausedDrawTime?: number
  // 004a5590 at 004a5985: once 004314c0 has requested the campaign message box
  // (0089bb81 state 2/3), 004af640 replaces every later simulation turn. The
  // page opens the box and pauses the world; until then nothing advances.
  messageBoxRequested?: () => boolean
}

interface TurnPhase {
  active: boolean
  callbacks: (() => void)[]
  observer: TurnObserver
}
const turnPhases = new WeakMap<GameClock, TurnPhase>()

// Transient presentation work can finish after the current fixed turn, including
// multiple turns in a catch-up frame. Nothing is stored in World/checkpoints.
export function afterCurrentGameTurn(clock: GameClock, callback: () => void) {
  const phase = turnPhases.get(clock)
  if (!phase?.active) return false
  phase.callbacks.push(callback)
  return true
}

function turnPhase(clock: GameClock) {
  const existing = turnPhases.get(clock)
  if (existing) return existing
  const phase: TurnPhase = {
    active: false,
    callbacks: [],
    observer: {
      beforeTurn: () => {
        phase.active = true
        clock.beforeTurn?.()
      },
      afterTurn: () => {
        try {
          clock.afterTurn?.()
          phase.active = false
          for (const callback of phase.callbacks) callback()
        } finally {
          phase.active = false
          phase.callbacks.length = 0
        }
      },
    },
  }
  turnPhases.set(clock, phase)
  return phase
}

// Advance animation and simulation in chronological order. Animation fields are
// also read by person controllers, so batching all turns before all animations
// changes gameplay at low refresh rates. The renderer itself remains uncapped.
export function advanceGame(
  w: World,
  clock: GameClock,
  seconds: number,
  metrics?: { steps: number }
) {
  if (!Number.isFinite(seconds) || seconds < 0) throw new RangeError('Invalid elapsed game time')
  const presentation = clock.worshipVisit && !clock.presentationHidden?.()
  if (w.paused && !presentation && !clock.drawVisit) return
  if (clock.messageBoxRequested?.()) return
  const interval = 1 / 24,
    phase = turnPhase(clock),
    limiter = presentation ? w.worshipAcquisition.clock.limiter : 0
  while (seconds > 0) {
    const active = !w.paused,
      ui = w.worshipAcquisition.clock,
      untilUi = presentation ? Math.max(0, (ui.nextVisit - ui.elapsed) / 1000) : Infinity,
      untilTurn =
        active && w.speed > 0
          ? Math.max(0, (1 / TURNS_PER_SECOND - w.pendingTime) / w.speed)
          : Infinity,
      untilDraw =
        !active && clock.drawVisit ? Math.max(0, interval - (clock.pausedDrawTime ?? 0)) : Infinity,
      elapsed = Math.min(
        seconds,
        active ? interval - clock.animationTime : Infinity,
        untilUi,
        untilTurn,
        untilDraw
      )
    const previousTurn = w.turn,
      pending = w.pendingTime,
      gameSeconds = elapsed * w.speed
    try {
      if (active) tick(w, gameSeconds, phase.observer, metrics)
    } finally {
      // A failing beforeTurn/body must not leave a later UI event inside a turn.
      phase.active = false
      phase.callbacks.length = 0
    }
    // 0043e871 accepts commands even when 004ec6f0 skips object work.
    // Space freezes pendingTime. Land pause still runs tick, so only add
    // whole visits it consumed. The panel already reads its remainder.
    if (
      clock.pausedPanelTurns !== undefined &&
      (!active || (w.turn === previousTurn && w.land.landFlags & 2)) &&
      !clock.presentationHidden?.()
    ) {
      clock.pausedPanelTurns += active
        ? Math.round((pending + gameSeconds - w.pendingTime) * TURNS_PER_SECOND)
        : gameSeconds * TURNS_PER_SECOND
    }
    // Observers finish first; the next controller turn must see this visit's
    // frame. Direct tick() remains simulation-only. A land-paused tick has no turn.
    if (w.turn !== previousTurn) {
      animateLiveObjects(w, 'logical')
      animateStoneHeads(w, 'logical')
    }
    seconds = Math.max(0, seconds - elapsed)
    if (presentation) ui.elapsed += elapsed * 1000
    if (active) clock.animationTime += elapsed
    if (active && clock.animationTime + 1e-9 >= interval) {
      clock.animationTime = 0
      animateLiveObjects(w)
      animateStoneHeads(w)
      animateAngelPresentations(w)
      stepMessages(w.messages, () => sound(w, 0xe4, HOME))
      clock.animationFrame++
      w.secondaryEffects.animationFrame++
      clock.drawVisit?.()
      if (clock.messageBoxRequested?.()) return
    }
    if (active) clock.pausedDrawTime = 0
    else if (clock.drawVisit) {
      clock.pausedDrawTime = (clock.pausedDrawTime ?? 0) + elapsed
      if (clock.pausedDrawTime + 1e-9 >= interval) {
        clock.pausedDrawTime = 0
        clock.drawVisit()
      }
    }
    if (presentation && ui.elapsed + 1e-7 >= ui.nextVisit) {
      const preLimiter = ui.limiter
      clock.worshipVisit!()
      ui.nextVisit = worshipDeadline(ui, preLimiter)
    }
  }
  // 004a4450 updates the shared texture bank and draws models once per visit.
  // A slow frame starts a fresh deadline. Only the controllers catch up.
  if (presentation) {
    const ui = w.worshipAcquisition.clock,
      now = Math.floor(ui.elapsed + 1e-7)
    if (now >= (clock.nextModelVisit ?? 0)) {
      clock.modelFrame = (clock.modelFrame ?? 0) + 1
      clock.templeVisit?.()
      clock.nextModelVisit = worshipDeadline(ui, limiter, now)
    }
  }
}
