import type { Effect, World } from './world-types.ts'
import { missionData } from './mission-data.ts'
import { animateEffectSprite, effect } from './world-effects.ts'
import { setAnimationObject } from './animation.ts'
import { nativePosition } from './world-terrain-runtime.ts'
import { random } from './native-math.ts'

export type FaultComponent = { model: 75 | 79 | 85; source: number; remaining: number }

// Only the initial visual trio in cpscr040. The action names a cell, and
// the trigger at that cell supplies up to ten one-based links in slot order.
function firstFaultSources(w: World, marker: number) {
  const sources = []
  const level = missionData(21).level
  const trigger = level.objects.find(o => {
    if (o.type !== 6 || o.model !== 6) return false
    const p = nativePosition(w, o)
    return ((p.y & 0xfe00) | ((p.x >>> 8) & 254)) === (level.markers[marker] & 0xfefe)
  })
  if (!trigger?.settings) throw new Error('Unbound first-fault trigger')
  for (let i = 6; i < 26; i += 2) {
    const link = trigger.settings[i] | (trigger.settings[i + 1] << 8)
    if (!link) continue
    const source = level.objects.find(o => o.index === link - 1)
    if (!source || source.type !== 7) throw new Error('Unbound first-fault link')
    sources.push(source)
  }
  return sources
}

export function activateFault(w: World, marker: number) {
  if (w.outcome.level !== 21 || marker < 91 || marker > 93 || !Number.isInteger(marker))
    return false
  for (const source of firstFaultSources(w, marker)) {
    const { model } = source
    if (model !== 75 && model !== 79 && model !== 85)
      throw new Error('Unknown first-fault component')
    const fx = effect(w, 'trail', source)
    fx.duration = Infinity
    fx.fault = { model, source: source.index, remaining: model === 75 ? 16 : 0 }
    fx.height = nativePosition(w, source).h / 45
    if (model === 75) {
      animateEffectSprite(fx, 40, 1385)
      fx.sprite = { sequence: 'hutSmokePartial', frame: 0 }
    } else if (model === 79) {
      animateEffectSprite(fx, 31, 1369)
    } else {
      animateEffectSprite(fx, 51, 1574)
      fx.animation!.flags3 |= 0x100
      fx.animation!.f1 = (random(w.cosmeticRandom) % 10) * 4
    }
  }
  return true
}

// 004f1ed0 walks an inclusive coarse square. Mask both low bits before
// comparing and do the subtraction on the wrapped 128-by-128 cell grid.
export function cleanFault(w: World, x: number, y: number, radius: number) {
  if (w.outcome.level !== 21) return
  const inside = (coordinate: number, origin: number) =>
    (((coordinate >>> 9) - (origin >> 1) + radius) & 127) <= 2 * radius
  for (const fx of w.effects) {
    if (!fx.fault) continue
    const p = nativePosition(w, fx)
    if (!inside(p.x, x) || !inside(p.y, y)) continue
    if (fx.fault.model === 79) {
      setAnimationObject(fx.animation!, 40, 1369)
      fx.fault.remaining = 16
    } else fx.duration = fx.age
  }
}

// The campaign dispatch precedes this turn's newest-first effect visits.
export function visitFault(w: World, fx: Effect) {
  const fault = fx.fault!,
    a = fx.animation!
  if (fault.model === 75) {
    // 0050c260 keeps authored subtype zero alive while hidden.
    if (a.renderFlags & 16 && (random(w.cosmeticRandom) & 15) < 3) {
      fault.remaining = 16
      a.renderFlags &= ~16
      a.f1 = a.f2 = 0
    }
    if (fault.remaining > 0 && --fault.remaining === 0) a.renderFlags |= 16
  } else if (fault.model === 79 && fault.remaining > 0) {
    fx.height = nativePosition(w, fx).h / 45
    if (!a.f1 || (a.f1 & 65535) > 59) a.renderFlags |= 16
    if (--fault.remaining === 0) fx.duration = fx.age
  }
}

// A saved trigger cannot fire again once variable 19 is latched. Reject an
// incomplete live group before publishing a restored world.
export function validFirstFault(w: World) {
  if (w.outcome.level !== 21) return true
  const vars = w.campaignAIs[1]?.variables
  if (!vars) return false
  const records = w.effects.filter(f => f.fault !== undefined)
  const resolved = vars[22] === 2
  if (!vars[19]) return records.length === 0
  if (resolved && !records.length) return true
  const expected = new Map(
    [91, 92, 93]
      .flatMap(marker => firstFaultSources(w, marker))
      .filter(source => !resolved || source.model === 79)
      .map(source => [source.index, source] as const)
  )
  const ids = new Set<number>()
  let remaining: number | undefined
  for (const f of records) {
    const info = f.fault,
      a = f.animation
    if (
      !info ||
      !a ||
      f.kind !== 'trail' ||
      // Only the component's own visit or regional cleanup can retire it.
      f.duration !== Infinity ||
      f.turnsRemaining !== undefined ||
      !Number.isFinite(f.age) ||
      f.age < 0 ||
      !Number.isFinite(f.height) ||
      !Number.isInteger(info.remaining) ||
      !Number.isInteger(a.f1)
    )
      return false
    const source = expected.get(info.source)
    if (
      !source ||
      !Number.isSafeInteger(f.id) ||
      f.id <= 0 ||
      f.id >= w.nextId ||
      source.model !== info.model ||
      f.x !== source.x ||
      f.z !== source.z ||
      ids.has(f.id)
    )
      return false
    ids.add(f.id)
    expected.delete(info.source)
    const { model } = info
    if (model !== 79 && model !== 75 && model !== 85) return false
    if (resolved) {
      if (model !== 79 || info.remaining <= 0 || info.remaining > 16) return false
      remaining ??= info.remaining
      if (info.remaining !== remaining) return false
    } else if (info.remaining < 0 || info.remaining > (model === 75 ? 16 : 0)) return false
    if (model === 75 && f.sprite?.sequence !== 'hutSmokePartial') return false
    const draw = model === 85 ? 51 : model === 79 && !resolved ? 31 : 40
    if (
      a.draw !== draw ||
      a.object !== (model === 79 ? 1369 : model === 85 ? 1574 : 1385) ||
      a.f1 < 0 ||
      a.f1 >= (draw === 51 ? 40 : draw === 31 ? 48 : 64)
    )
      return false
  }
  return expected.size === 0 && !w.effects.some(f => !f.fault && ids.has(f.id))
}
