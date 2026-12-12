import type { Effect, NativePoint, Team, World } from './world-types.ts'
import { browserPosition } from './world-coordinates.ts'
import { terrainPointHeight } from './native-terrain.ts'
import { animateEffectSprite, effect, emitGroundSpark, moveVisual, sound } from './world-effects.ts'
import { emitBlastWave } from './spell-effects-runtime.ts'
import { launchVolcanoChild, visitVolcanoChild } from './volcano-flight.ts'

export function emitVolcanoChild(w: World, team: Team, position: NativePoint, large: boolean) {
  const child = launchVolcanoChild(w, position, large)
  const fx = animateEffectSprite(
    effect(w, 'volcanoChild', browserPosition(position)),
    29,
    large ? 1248 : 1120
  )
  fx.sprite = { sequence: large ? 'volcanoLarge' : 'blastShot', frame: 0 }
  fx.volcanoFlight = child
  fx.team = team
  fx.duration = Infinity
  moveVisual(fx, child)
  sound(w, 0xbc, fx)
}

export function advanceVolcanoChild(w: World, fx: Effect) {
  const child = fx.volcanoFlight!
  const team = fx.team!
  const emit = (p: NativePoint, frame: number, trailing: boolean) => {
    let trail: Effect
    if (child.model === 7) {
      const spark = emitGroundSpark(w, p)
      if (trailing) {
        spark.remaining = 0
        spark.flags3 |= 0x100
      }
      trail = w.effects.at(-1)!
    } else {
      trail = animateEffectSprite(effect(w, 'trail', browserPosition(p)), 44, 1224)
      trail.sprite = { sequence: 'smoke', frame: 0 }
      trail.animation!.f1 = frame * 4
      // 004bc660 clears the airborne model 66 countdown. State 0x35
      // removes it on the next visit. Contact keeps the initial 16 visits.
      trail.turnsRemaining = trailing ? 1 : 16
      trail.duration = Infinity
      if (trailing) trail.animation!.flags3 |= 0x100
      moveVisual(trail, p)
    }
    trail.team = trailing ? team : 'blue'
    if (trailing) trail.volcanoTrail = fx.id
  }
  const alive = visitVolcanoChild(
    child,
    p => terrainPointHeight(w.land, p),
    (p, frame) => emit(p, frame, true),
    p => {
      emit(p, 0, false)
      // 0050b6f0(3, 2, 5, 98, 140, 1, 1) overrides the special load mode.
      const wave = emitBlastWave(w, browserPosition(p), team, true)
      wave.scatter = true
    }
  )
  if (!alive) fx.duration = fx.age
  else moveVisual(fx, child)
}
