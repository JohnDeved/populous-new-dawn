import type { Building, Effect, Unit, World } from './world-types.ts'
import { tribeForTeam } from './world-types.ts'
import rules from './original-rules.json' with { type: 'json' }
import { nativeAngle, short } from './native-math.ts'
import { browserPosition, nativeDistance, nativeStep3D } from './world-coordinates.ts'
import { nativePosition } from './world-terrain-runtime.ts'
import { terrainPointHeight } from './native-terrain.ts'
import { effect, sound } from './world-effects.ts'
import { applyUnitDamage } from './combat-runtime.ts'
import { damageBuilding, ensureBuildingDamage } from './building-damage.ts'
import { TURNS_PER_SECOND } from './world-rules.ts'
import { stepFirewarriorPoint } from './firewarrior-point.ts'
import { automaticTowerFirewarriorTarget } from './live-combat.ts'
import { engagementRange, firewarriorCircleLength } from './melee-engagement.ts'
import constants from './original-constants.json' with { type: 'json' }
import { firewarriorTerrainClear } from './firewarrior-clearance.ts'

export const firewarriorRange = rules.personModels[6].idleRange
export const firewarriorCooldown = 25 / TURNS_PER_SECOND
export const towerFirewarriorCooldown = 36 / TURNS_PER_SECOND

function locate(fx: Effect, p: { x: number; y: number; h: number }) {
  Object.assign(fx, browserPosition(p))
  fx.height = p.h / 45
}

export function launchFirewarrior(w: World, source: Unit, target: Unit | Building) {
  const origin = nativePosition(w, source),
    destination = nativePosition(w, target),
    tower = w.buildings.find(
      building => building.id === source.inside && building.kind === 'tower'
    ),
    yaw = nativeAngle(short(destination.x - origin.x), -short(destination.y - origin.y))
  let tracked = 0
  const heightOffset = tower
    ? (source.entry?.person.supportHeight ?? source.supportHeight ?? 0) + 16
    : 80
  for (const side of [-1, 1]) {
    const position = nativeStep3D(origin, yaw + side * 512, 512, 0x60),
      fx = effect(w, 'firewarriorShot', browserPosition(position))
    position.h = Math.max(position.h, terrainPointHeight(w.land, position)) + heightOffset
    fx.height = position.h / 45
    fx.duration = Infinity
    fx.sprite = { sequence: 'blastShot', frame: 0, fixed: true }
    fx.firewarriorShot = {
      source: source.id,
      target: target.id,
      attacker: tribeForTeam(source.team),
      remaining: 16,
      tower: !!tower,
      bloodlust: !!source.bloodlust,
      impact: side === 1,
      destination: { ...destination, h: destination.h + 80 },
    }
    tracked = fx.id
  }
  const cooldown = (tower ? 36 : 25) >> (source.bloodlust ? constants.BLOODLUST_SW_BLAST_X : 0)
  source.cooldown = cooldown / TURNS_PER_SECOND
  sound(w, 0xa1, source)
  return tracked
}

export function stepTowerFirewarrior(w: World, source: Unit) {
  const target = automaticTowerFirewarriorTarget(w, source)
  if (!target || !towerFirewarriorReady(w, source, target)) return
  const origin = nativePosition(w, source),
    destination = nativePosition(w, target)
  source.heading = Math.atan2(short(destination.x - origin.x), -short(destination.y - origin.y))
  source.fighting = true
  launchFirewarrior(w, source, target)
}

// Ground command 28. Both 00438af0 and 0051f990 compare signed coordinates
// per axis before the terrain walk. The order-dependent scan range differs.
export function directFirewarriorReady(w: World, source: Unit, target: Unit) {
  const origin = nativePosition(w, source),
    destination = nativePosition(w, target)
  origin.h = firewarriorObjectHeight(source) ?? origin.h
  const limit = firewarriorCircleLength(origin.h, false, w.manaWorld.gameFlags) * 256 + 56
  if (Math.abs(destination.x - origin.x) >= limit || Math.abs(destination.y - origin.y) >= limit)
    return false
  destination.h = firewarriorObjectHeight(target) ?? destination.h
  return firewarriorTerrainClear(w.land, origin, destination)
}

export function firewarriorReady(w: World, source: Unit, target: Unit | Building, inTower = false) {
  const origin = nativePosition(w, source),
    destination = nativePosition(w, target),
    person = source.entry?.person ?? source.native,
    range = engagementRange(
      {
        model: 6,
        state: person?.state ?? source.native?.state ?? (inTower ? 21 : 17),
        commandStatus: person?.commandStatus ?? 0,
        h: origin.h,
      },
      undefined,
      inTower
    ),
    threshold = range * 256 + 56
  if (
    Math.abs(short(destination.x - origin.x)) >= threshold ||
    Math.abs(short(destination.y - origin.y)) >= threshold
  )
    return false
  // Use the live motion owner's stored height, without changing the established
  // range calculation. Tower support (+0x1c) is not part of native +0x41.
  origin.h = firewarriorObjectHeight(source) ?? origin.h
  destination.h = firewarriorObjectHeight(target) ?? destination.h
  return firewarriorTerrainClear(w.land, origin, destination)
}

function firewarriorObjectHeight(object: Unit | Building) {
  if ('foundation' in object) return Math.round(object.foundation * 45)
  return (
    object.flight ??
    object.fight?.motion ??
    object.native ??
    object.entry?.person ??
    object.builder?.person
  )?.h
}

export const towerFirewarriorReady = (w: World, source: Unit, target: Unit) =>
  firewarriorReady(w, source, target, true)

export function stepFirewarriorShots(w: World) {
  for (const fx of w.effects.filter(effect => effect.firewarriorShot)) {
    if (fx.firewarriorShot!.point) {
      stepFirewarriorPoint(w, fx, nativePosition(w, fx), { effect, sound })
      continue
    }
    const shot = fx.firewarriorShot!,
      unit = w.units.find(unit => unit.id === shot.target && unit.hp > 0),
      building = w.buildings.find(building => building.id === shot.target && building.hp > 0),
      target = unit ?? building
    if (!shot.remaining--) {
      fx.duration = fx.age
      continue
    }
    const position = nativePosition(w, fx),
      destination = target ? nativePosition(w, target) : shot.destination
    if (!destination) {
      fx.duration = fx.age
      continue
    }
    position.h = Math.round((fx.height ?? position.h / 45) * 45)
    if (target) destination.h += 80
    if (nativeDistance(position, destination) <= 0x200) {
      // ponytail: this slice proves the ordinary Brave result. Add the native
      // target table, splash, protection, and LOS as those live paths land.
      const source = w.units.find(unit => unit.id === shot.source && unit.hp > 0),
        // Older in-flight checkpoints may omit the marker; retain their unit
        // impact behavior. Every current launch explicitly identifies its side.
        ownsImpact = shot.impact !== false,
        damaged =
          ownsImpact &&
          unit &&
          applyUnitDamage(
            unit,
            (shot.tower ? 25 : 10) * (shot.bloodlust ? constants.BLOODLUST_DAMAGE_X : 1)
          )
      if (damaged && source) {
        const attacker = tribeForTeam(source.team),
          person = unit.fight?.motion ?? unit.native ?? unit.entry?.person ?? unit.builder?.person
        unit.damageAttacker = attacker
        if (person) person.damageAttacker = attacker
      }
      if (building && shot.impact) {
        const state = ensureBuildingDamage(building),
          position = nativePosition(w, building),
          context = {
            levelFlags2: w.levelFlags2,
            playerTribe: w.manaWorld.playerTribe,
            attackAlert: w.attackAlert,
            attackCell: w.attackCell,
            tribes: w.manaTribes.map(tribe => ({ flags: tribe.flags2 })),
          },
          targetState = { ...state, ...position, tribe: tribeForTeam(building.team) }
        damageBuilding(context, targetState, 40, shot.attacker)
        Object.assign(state, { damage: targetState.damage, attacker: targetState.attacker })
        w.attackAlert = context.attackAlert
        w.attackCell = context.attackCell
        context.tribes.forEach((tribe, i) => (w.manaTribes[i].flags2 = tribe.flags))
      }
      if (target && ownsImpact) effect(w, 'hit', target)
      fx.duration = fx.age
      continue
    }
    const dx = short(destination.x - position.x),
      dy = short(destination.y - position.y),
      yaw = nativeAngle(dx, -dy),
      pitch = nativeAngle(Math.max(Math.abs(dx), Math.abs(dy)), -2 * (destination.h - position.h))
    locate(fx, nativeStep3D(position, yaw, pitch, 0x200))
  }
}
