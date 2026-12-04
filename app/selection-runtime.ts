import { type Building, type Shrine, type Unit, type World } from './world-types.ts'
import { BuilderTask } from './building-workers.ts'
import { SceneryPhase } from './building-clearing.ts'
import { buildingModel } from './building-shapes.ts'
import { type UnitKind } from './unit-kinds.ts'
import { nativePosition } from './world-terrain-runtime.ts'
import { distance } from './world-coordinates.ts'
import { nativePersonModel } from './live-combat.ts'
import { EncounterPhase } from './melee-encounter.ts'
import { type HudSelectionMode, selectHudPeople } from './hud-selection.ts'
import { hudPersonSource } from './hud-person-source.ts'
import rules from './original-rules.json' with { type: 'json' }
import { sound } from './world-effects.ts'
import {
  markPersonSelected,
  clickPersonSelection,
  selectedPersonVoice,
  canDragPerson,
  selectedGroupVoices,
} from './person-selection.ts'
import {
  dragCommandCorners,
  unwrapDragCorners,
  dragCellBounds,
  inDragCells,
  inDragSelection,
} from './drag-selection.ts'
import { currentPersonOrder, deselectPerson } from './person-orders.ts'
import { builderActivity, unitAnimationSource } from './unit-animation-source.ts'
export { builderActivity, unitAnimationSource } from './unit-animation-source.ts'

export function unitAnimation(
  w: World,
  u: Unit,
  selectedIds?: ReadonlySet<number>,
  buildingsById?: ReadonlyMap<Unit['work'], Building>,
  shrinesById?: ReadonlyMap<Unit['work'], readonly Shrine[]>
) {
  if (u.lift > 0) return 'airborne'
  if (u.casting) return 'cast'
  if (u.fight?.animation) return u.fight.animation
  if (u.fight?.action === 'encounter') {
    const p = u.fight.motion!
    return p.substate === EncounterPhase.Strike
      ? 'attack'
      : p.substate === EncounterPhase.Knockback
        ? 'stagger'
        : p.speed
          ? 'walk'
          : 'idle'
  }
  if (u.fight)
    return u.fight.action === 'approach'
      ? 'walk'
      : u.fight.action === 'ready'
        ? 'idle'
        : u.fight.action === 'push'
          ? 'walk'
          : u.fight.action
  if (u.fighting) return 'attack'
  if (builderActivity(u) && u.builder?.person) {
    if (u.builder.person.speed) return u.cargo ? 'carry' : 'walk'
    if (u.builder.task === BuilderTask.Level && u.builder.phase === 28) return 'dance'
    if (u.builder.task === BuilderTask.ClearScenery && u.builder.phase === SceneryPhase.Harvest)
      return 'work'
    if (u.builder.task === BuilderTask.Work) {
      let building: Building | undefined
      if (buildingsById === undefined) building = w.buildings.find(b => b.id === u.work)
      else if (!Number.isNaN(u.work)) building = buildingsById.get(u.work)
      if (!building?.preparation) return 'work'
    }
    return u.cargo ? 'carryIdle' : 'idle'
  }
  if (u.path.length) return u.cargo ? 'carry' : 'walk'
  if (u.cargo) return 'carryIdle'
  if (u.harvest) return 'work'
  let shrines: readonly Shrine[] | undefined
  if (shrinesById === undefined) {
    const { shrines: liveShrines } = w
    shrines = liveShrines
  } else if (!Number.isNaN(u.work)) shrines = shrinesById.get(u.work)
  if (
    shrines?.some(
      s =>
        s.id === u.work &&
        s.active &&
        distance(s, u) < 3 &&
        (s.kind !== 'vault' || u.vault?.phase === 2)
    )
  )
    return 'pray'
  return (selectedIds?.has(u.id) ?? w.selected.includes(u.id)) ? 'selected' : 'idle'
}

export function selectionBuilding(w: World, point: { x: number; y: number }) {
  const cell = ((point.y & 65535) >> 9) * 128 + ((point.x & 65535) >> 9)
  const b =
    w.land.flags[cell] & 512
      ? w.buildings.find(b => b.id === (w.land.buildingIds[cell] & 1023))
      : undefined
  return b && { model: buildingModel(b), state: b.damageState?.state ?? (b.progress === 1 ? 2 : 1) }
}

export function canOrder(u: Unit) {
  return u.hp > 0 && !((unitAnimationSource(u)?.flags2 ?? 0) & 0x100000)
}

// Called after object-turn retirement. Presence in the surviving roster is the
// policy; retain order/duplicates and the previous strict numeric-ID equality.
export function removeMissingSelectedPeople(w: World) {
  let people: Set<number> | undefined
  const selected = w.selected
  const retained = selected.filter(
    id => !Number.isNaN(id) && (people ??= new Set(w.units.map(unit => unit.id))).has(id)
  )
  // Holding a pointer across a world turn must not revoke an unchanged, nonempty
  // selection owner. Actual retirement and explicit selection still replace it.
  if (!selected.length || retained.length !== selected.length) w.selected = retained
}

export function select(w: World, kind: UnitKind | 'all') {
  setSelection(
    w,
    w.units
      .filter(u => u.team === 'blue' && canOrder(u) && (kind === 'all' || u.kind === kind))
      .map(u => u.id)
  )
  w.mode = null
}

export function selectionPeople(w: World, units = w.units) {
  const selected = new Set(w.selected)
  return units
    .filter(u => u.team === 'blue' && u.hp > 0)
    .map(u => {
      // Selection must not create a simulation owner before a real controller handoff.
      const p = unitAnimationSource(u) ??
        u.native ??
        u.entry?.person ??
        u.builder?.person ?? {
          id: u.id,
          flags3: 0,
          flags4: 0,
          selectionFlags: 0,
        }
      // The displayed roster owns selection until every native input producer is live.
      p.selectionFlags = (p.selectionFlags & ~128) | (selected.has(u.id) ? 128 : 0)
      return p
    })
}

// HUD queries read active positions without taking ownership of legacy simulation.
export function hudPeople(w: World, ownedOnly = true) {
  const selected = new Set(w.selected)
  return w.units
    .filter(u => (!ownedOnly || u.team === 'blue') && u.hp > 0)
    .map(u => {
      const snapshot = hudPersonSource(w, u),
        active = snapshot.active ?? u.native ?? u.entry?.person,
        source = snapshot.source?.vehicle ? snapshot.source : (active ?? u.builder?.person),
        point = source?.vehicle ? source : (active ?? nativePosition(w, u))
      return {
        id: u.id,
        model: nativePersonModel(u),
        x: point.x,
        y: point.y,
        assignment: source?.assignment ?? 0,
        flags3: source?.flags3 ?? 0,
        flags4: source?.flags4 ?? 0,
        selectionFlags: ((source?.selectionFlags ?? 0) & ~128) | (selected.has(u.id) ? 128 : 0),
        vehicle: source?.vehicle ?? 0,
        source,
      }
    })
}

export function selectFollowers(
  w: World,
  model: number,
  point: { x: number; y: number },
  mode: HudSelectionMode
) {
  const people = hudPeople(w, false),
    byId = new Map(people.map(p => [p.id, p])),
    owned = new Set(w.units.filter(u => u.team === 'blue').map(u => u.id)),
    updated = new Set(people.filter(p => owned.has(p.id))),
    vehicles = new Map(w.vehicles.filter(v => v.active && v.passengerCount).map(v => [v.id, v]))
  const result = selectHudPeople(
    people.filter(p => owned.has(p.id)),
    model,
    point,
    mode,
    !!(w.castingTribes[0].flags & 128),
    (p, selected) => {
      markPersonSelected(p, selected)
      const vehicle = vehicles.get(byId.get(p.id)?.vehicle ?? 0)
      if (!vehicle) return
      // The person-command crew traversal does not reapply the class, tribe,
      // range or reservation filter used to acquire the original passenger.
      for (const id of vehicle.passengers.slice(0, rules.vehicleCapacity[vehicle.model])) {
        const passenger = byId.get(id)
        if (passenger && passenger !== p) {
          markPersonSelected(passenger, selected)
          updated.add(passenger)
        }
      }
    }
  )
  for (const p of updated)
    if (p.source) {
      p.source.flags3 = p.flags3
      p.source.selectionFlags = p.selectionFlags
    }
  w.selected = people.filter(p => p.selectionFlags & 128).map(p => p.id)
  w.mode = null
  const speaker = w.units.find(u => u.id === result.speaker)
  if (speaker) for (const cue of result.cues) sound(w, cue, speaker)
}

export function setSelection(w: World, ids: number[]) {
  const selected = new Set(ids)
  const people = selectionPeople(w)
  for (const p of people) {
    const next = selected.has(p.id) && !(p.flags4 & 128)
    if (next !== !!(p.selectionFlags & 128)) markPersonSelected(p, next)
  }
  w.selected = people.filter(p => p.selectionFlags & 128).map(p => p.id)
}

export function selectUnit(w: World, id: number, extend: boolean) {
  const people = selectionPeople(w)
  const newlySelected = clickPersonSelection(people, id, extend)
  w.selected = people.filter(p => p.selectionFlags & 128).map(p => p.id)
  if (newlySelected) {
    const u = w.units.find(unit => unit.id === id)!
    sound(w, selectedPersonVoice(nativePersonModel(u)), u)
  }
}

export function selectArea(
  w: World,
  start: { x: number; y: number },
  packed: number,
  extend: boolean
) {
  const wrapped = dragCommandCorners(start, packed)
  const corners = unwrapDragCorners(wrapped),
    bounds = dragCellBounds(wrapped, (packed & 1023) * 2)
  const people = selectionPeople(w)
  const ids = new Set(
    w.units
      .filter(u => {
        if (u.team !== 'blue' || u.hp <= 0) return false
        const active = unitAnimationSource(u) ?? u.native ?? u.entry?.person
        const p = active ?? u.builder?.person
        // Registered native occupants retain their actual land-list membership.
        // Legacy people have no list owner yet; keep their existing occupancy gate.
        if (p && w.objectCells.objects.get(u.id) === p) {
          if (!(p.flags2 & 0x20000)) return false
        } else if (u.inside !== null) return false
        const point = active ?? nativePosition(w, u)
        if (!inDragCells(point, bounds) || !inDragSelection(point, corners)) return false
        if (!p) return true
        return canDragPerson(
          p,
          currentPersonOrder(w.buildingOrders, p),
          selectionBuilding(w, point)
        )
      })
      .map(u => u.id)
  )
  const eligible = new Set(people.filter(p => ids.has(p.id) && !(p.flags4 & 128)).map(p => p.id))
  // The original clears the previous group only after finding an eligible member.
  if (!eligible.size) return
  if (!extend) {
    w.orderCursor = 0
    for (const p of people) markPersonSelected(p, false)
  }
  for (const p of people) if (eligible.has(p.id)) markPersonSelected(p, true)
  w.selected = people.filter(p => p.selectionFlags & 128).map(p => p.id)
  const selected = new Set(w.selected),
    group = w.units.filter(u => selected.has(u.id))
  const speaker = w.units.findLast(u => eligible.has(u.id))!
  for (const cue of selectedGroupVoices(group.map(nativePersonModel))) sound(w, cue, speaker)
}

// Order finalization 00444f60 ends every player order packet and the deselect
// command 0x1e with 00435c10: each tribe person's +0x7a bit 0 becomes its current
// selection bit. Shift+Backspace (follower-group slot 0) re-selects that snapshot.
// It lives on Unit.groups beside groups 1-6 so representation handoffs keep it.
export function recordPreviousSelection(w: World) {
  const selected = new Set(w.selected)
  for (const u of w.units) {
    if (u.team !== 'blue' || u.hp <= 0) continue
    const groups = ((u.groups ?? 0) & ~1) | (selected.has(u.id) ? 1 : 0)
    if (groups) u.groups = groups
    else delete u.groups
  }
}

// Native right-click/Escape cancels a targeting mode before clearing followers.
export function cancelInteraction(w: World) {
  if (w.mode) {
    w.mode = null
    return
  }
  w.orderCursor = 0
  if (!w.selected.length) return
  recordPreviousSelection(w)
  const selected = new Set(w.selected)
  for (const u of w.units) {
    if (u.team !== 'blue') continue
    // The displayed roster still owns selection across the legacy/native boundary.
    // Clear every retained representation so resuming work cannot resurrect it.
    for (const p of new Set([
      u.native,
      u.flight,
      u.fight?.motion,
      u.entry?.person,
      u.builder?.person,
    ])) {
      if (!p) continue
      p.selectionFlags = (p.selectionFlags & ~128) | (selected.has(u.id) ? 128 : 0)
      deselectPerson(p)
    }
  }
  w.selected = []
}
