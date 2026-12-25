import { writeLivePersonOrder as writePersonOrder } from './live-person-order.ts'
import type { World } from './world-types.ts'
import {
  headAt,
  campaignInternal,
  campaignPeopleInMarker,
  campaignAttackEntity,
  campaignAttackTarget,
  forceHead,
  campaignPosition,
  campaignTeam,
  campaignTribe,
  markerHeight,
} from './campaign-runtime.ts'
import {
  computerSelectionWorld,
  computerTrainingBuilding,
  requestComputerPreacher,
  returnComputerGuards,
  recallComputerMarkerGuards,
} from './computer-runtime.ts'
import { availableTrainingPeople } from './computer-selection.ts'
import {
  requestAttack,
  requestConstruction,
  requestMarkerTask,
  requestShamanGuard,
  requestTowerStaffing,
  requestTraining,
} from './computer.ts'
import { release, removeLivePerson } from './world-tasks.ts'
import { objectsInCell } from './object-cells.ts'
import { isShaman, SPELLS, TURNS_PER_SECOND } from './world-rules.ts'
import { cellsNear, random, short } from './native-math.ts'
import { activateFault, cleanFault } from './live-fault.ts'
import { sound } from './world-effects.ts'
import { flybyCommand } from './flyby.ts'
import { addMessage, messageStringId, staggerMessageExpiry } from './messages.ts'
import { runScript, scriptValue, type PopScript } from './popscript.ts'
import { missionData, missionScript, tutorialLevel } from './mission-data.ts'
import { buildingFootprintCells, buildingModel, buildingPose } from './building-shapes.ts'
import { residentPerson } from './building-resident.ts'
import { nativePersonModel } from './live-combat.ts'
import { selectionPeople, unitAnimationSource } from './selection-runtime.ts'
import { buildingCounterattack } from './live-building-combat.ts'
import { appendLiveOrders, returnLivePerson } from './live-movement.ts'
import { currentPersonOrder, emptyPersonOrder } from './person-orders.ts'
import { route } from './live-command.ts'
import { nativePosition } from './world-terrain-runtime.ts'
import { nativeCellPoint } from './world-coordinates.ts'
import { beginCast } from './spell-casting.ts'
import rules from './original-rules.json' with { type: 'json' }

function forceCampaignAttack(w: World) {
  const tribe = campaignTribe(w),
    team = campaignTeam(w, tribe),
    state = w.manaTribes[tribe],
    retry = state.flags2 & 0x400,
    target = w.units.find(u => u.team === 'blue' && isShaman(u) && u.hp > 0),
    fallback = campaignPosition(w, 'blue'),
    order = emptyPersonOrder()
  if (target) writePersonOrder(order, 28, target.id, 0, 0)
  else {
    const point = nativePosition(w, fallback)
    writePersonOrder(order, 3, 0, ((point.x >>> 8) & 255) | (point.y & 0xff00), 0)
  }
  for (const unit of w.units.filter(u => {
    const person = u.native ?? u.entry?.person ?? u.builder?.person ?? u.fight?.motion
    return (
      u.team === team &&
      u.hp > 0 &&
      !u.ghost &&
      u.inside === null &&
      !(person && rules.personStateFlags[person.state] & 0x20)
    )
  }))
    if (appendLiveOrders(w, [unit], order, true).count === 1) {
      // 0041cc20 records the target mode only after allocating an order.
      // 0041cb40 compares it with the Shaman's presence every 16 turns.
      state.flags2 = ((state.flags2 & ~0x80) | (target ? 0x80 : 0)) >>> 0
      unit.target = target?.id ?? null
      route(w, unit, target ?? fallback, true)
    }
  // The live move adapter initializes state immediately. Native 0041cc20
  // only attaches command 3, so that initialization must not request a retry.
  if (!target) state.flags2 = ((state.flags2 & ~0x400) | retry) >>> 0
}

export function stepForcedCampaignAttack(w: World) {
  const state = w.manaTribes[campaignTribe(w)],
    shaman = w.units.some(u => u.team === 'blue' && isShaman(u) && u.hp > 0),
    periodic = !(w.turn & 15) && Boolean(state.flags2 & 0x80) !== shaman,
    retry = !(w.turn & 31) && !!(state.flags2 & 0x400)
  if (!state.active || state.defeatTimer || !(state.flags2 & 0x40) || (!periodic && !retry)) return
  if (retry) state.flags2 = (state.flags2 & ~0x400) >>> 0
  forceCampaignAttack(w)
}

export function removeHead(w: World, x: number, y: number) {
  const head = headAt(w, x, y)
  if (!head) return
  w.shrines.splice(w.shrines.indexOf(head), 1)
  head.active = false
  for (const u of w.units) if (u.work === head.id) release(w, u)
}
// Reviewed DO query handlers. Unknown commands/unsupported world state fail explicitly.
export function campaignCommand(
  w: World,
  opcode: number,
  args: number[],
  script: PopScript = missionScript(w.outcome.level, campaignTribe(w)),
  openingMessageRng?: { randomState: number }
) {
  const level = missionData(w.outcome.level).level
  const arity = (
    {
      1028: 1,
      1030: 1,
      1038: 3,
      1059: 13,
      1064: 3,
      1068: 4,
      1069: 2,
      1073: 1,
      1081: 1,
      1082: 2,
      1091: 7,
      1092: 4,
      1093: 4,
      1074: 1,
      1103: 0,
      1095: 2,
      1097: 3,
      1102: 1,
      1108: 6,
      1109: 0,
      1110: 0,
      1111: 3,
      1112: 0,
      1117: 0,
      1196: 1,
      1198: 0,
      1199: 3,
      1204: 1,
      1076: 3,
      1077: 3,
      1085: 2,
      1131: 3,
      1132: 1,
      1136: 0,
      1138: 2,
      1139: 1,
      1140: 1,
      1141: 0,
      1142: 2,
      1143: 1,
      1144: 2,
      1151: 1,
      1155: 1,
      1156: 1,
      1160: 1,
      1163: 2,
      1165: 1,
      1166: 4,
      1168: 2,
      1169: 0,
      1170: 0,
      1171: 2,
      1172: 1,
      1173: 2,
      1174: 1,
      1176: 1,
      1177: 4,
      1179: 1,
      1113: 0,
      1115: 2,
      1180: 0,
      1187: 0,
      1190: 3,
      1192: 2,
      1197: 0,
      1200: 1,
      1201: 0,
      1202: 1,
      1205: 0,
      1206: 0,
      1207: 0,
      1208: 1,
      1209: 4,
      1210: 3,
      1211: 3,
      1212: 4,
      1213: 5,
      1214: 4,
      1215: 2,
      1216: 3,
      1217: 0,
      1221: 1,
      1222: 1,
      1223: 1,
    } as Record<number, number>
  )[opcode]
  if (
    arity === undefined ||
    ((opcode === 1132 ||
      opcode === 1140 ||
      opcode === 1144 ||
      opcode === 1155 ||
      opcode === 1156 ||
      opcode === 1160 ||
      opcode === 1163 ||
      opcode === 1216) &&
      w.outcome.level !== tutorialLevel)
  )
    throw new Error(`Unbound campaign command ${opcode}`)
  if (args.length !== arity) throw new Error(`Invalid campaign command arguments ${opcode}`)
  const read = (index: number) => scriptValue(script, w.ai, index, id => campaignInternal(w, id))
  const writeVariable = (token: number, value: number) => {
    const index = script.fields[token]?.[1]
    if (!Number.isInteger(index) || index < 0 || index >= 64)
      throw new RangeError('Invalid campaign query destination')
    w.ai.variables[index] = value | 0
  }

  // 0048cc60 cases 89/8a. The enable token is literal. The four search
  // parameters are field references resolved by 00491490 before 004f2220.
  if (w.outcome.level === 9 && campaignTribe(w) === 2) {
    if (opcode === 1165) {
      if (args[0] === 1022) w.ai.flags = (w.ai.flags | 0x20000) >>> 0
      else if (args[0] === 1023) w.ai.flags = (w.ai.flags & ~0x20000) >>> 0
      return
    }
    if (opcode === 1166) {
      const [inner, outer, x, y] = args.map(index => read(index) & 255)
      w.ai.timberSearch = { inner, outer, center: x | (y << 8) }
      return
    }
  }

  if (opcode === 1216) {
    // 00490a10 → 004f1e00. Only the authored Tutorial retry is bound.
    // Scan the linked people, including both tribes, in row order.
    const [x, y, radius] = args.map(read)
    if (x !== 32 || y !== 80 || radius !== 5)
      throw new RangeError('Unexpected Tutorial clear region')
    const people = new Map(w.units.map(u => [u.id, u]))
    for (let row = y - 2 * radius; row <= y + 2 * radius; row += 2) {
      for (let col = x - 2 * radius; col <= x + 2 * radius; col += 2) {
        // Keep the rest of the chain when removal unlinks this person.
        for (const object of [...objectsInCell(w.objectCells, (row << 8) | col)]) {
          const u = people.get(object.id)
          if (u) removeLivePerson(w, u)
        }
      }
    }
    return
  }
  if (opcode === 1111 && w.outcome.level === tutorialLevel) {
    // 004901e0 requests a smooth camera focus at the coarse cell centre.
    if (!(w.inputMask & 1)) {
      const [x, y, angle] = args.map(read)
      w.tutorialCameraRequest = {
        x: ((x & 254) + 1) << 8,
        y: ((y & 254) + 1) << 8,
        angle: short(angle),
      }
    }
    return
  }
  if (opcode === 1141 && w.outcome.level === tutorialLevel) {
    // 004f27a0 clears only the Blue person selection bit.
    for (const person of selectionPeople(w)) person.selectionFlags &= ~128
    w.selected = []
    return
  }
  if (opcode === 1139) {
    writeVariable(args[0], Number(w.drawMode === 2))
    return
  }
  if (opcode === 1142) {
    const record = read(args[0])
    // 00491810 maps 16 to the Shaman portrait and 0 to the Hut icon.
    if (
      w.outcome.level !== tutorialLevel ||
      (record !== 16 && record !== 0) ||
      (args[1] !== 1022 && args[1] !== 1023)
    )
      throw new RangeError('Unsupported tutorial interface highlight')
    if (args[1] === 1022) w.tutorialHighlight = record === 16 ? 41 : 2
    else delete w.tutorialHighlight
    return
  }
  if (opcode === 1140) {
    // 0048d758. The reminder releases idle Braves to look for plans.
    if (args[0] === 1022) w.manaWorld.gameFlags = (w.manaWorld.gameFlags & ~4) >>> 0
    else if (args[0] === 1023) w.manaWorld.gameFlags = (w.manaWorld.gameFlags | 4) >>> 0
    else throw new RangeError('Invalid Tutorial builder mode')
    return
  }
  if (opcode === 1156) {
    // 004f2670 counts people over qualifying building cells. Entry and
    // stored residents keep the occupancy flag even without an animation.
    let occupants = 0
    for (const u of w.units) {
      if (u.team !== 'blue' || u.hp <= 0) continue
      const p = unitAnimationSource(u) ?? u.native ?? residentPerson(w, u)
      if (!p || !(p.flags2 & 0x800000)) continue
      const cell = ((p.y & 0xffff) >>> 9) * 128 + ((p.x & 0xffff) >>> 9)
      const id = w.land.buildingIds[cell] & 1023
      const b = w.buildings.find(site => site.id === id)
      if (!b || b.preparation) continue
      const model = buildingModel(b)
      if (model !== 4 && rules.buildingFlags[model] & 32) occupants++
    }
    writeVariable(args[0], occupants)
    return
  }
  if (opcode === 1160) {
    // 004f25f0 counts current Blue construction orders, regardless of site.
    let builders = 0
    for (const u of w.units) {
      if (u.team !== 'blue' || u.hp <= 0) continue
      const p = unitAnimationSource(u) ?? u.native
      if (!p || (p.state !== 10 && p.state !== 33)) continue
      const order = currentPersonOrder(w.buildingOrders, p)
      if (order?.model === 6 && !(order.flags & 1)) builders++
    }
    writeVariable(args[0], builders)
    return
  }
  if (opcode === 1155) {
    // 004f2720 counts Blue class 9 plans with no linked building
    // (+0x92). Allocation ends preparation before construction finishes.
    let plans = 0
    for (const b of w.buildings) if (b.team === 'blue' && b.preparation) plans++
    writeVariable(args[0], plans)
    return
  }
  if (opcode === 1144 || opcode === 1163) {
    // 004916f0 and 00491570 dispatch by field id. The fighting
    // section grants and removes Blue's Blast and Lightning.
    const [kind, field] = script.fields[args[1]]
    if (read(args[0]) !== 0 || kind !== 2 || (field !== 1185 && field !== 1186))
      throw new RangeError('Unsupported Tutorial knowledge command')
    const spells = w.manaWorld.spells[0],
      model = read(args[1]),
      bit = 1 << model
    if (opcode === 1144) spells.available = (spells.available | bit) >>> 0
    else {
      // Clear the entire byte, including the gift count. The next
      // mana update also reads the player's separate shot count.
      spells.available = (spells.available & ~bit) >>> 0
      spells.stocks[model] = 0
      const spell = model === 2 ? 'blast' : 'lightning'
      w.shots[spell] = 0
      if (w.giftStocks) delete w.giftStocks[spell]
    }
    return
  }
  if (opcode === 1143) {
    const panel = read(args[0])
    if (w.outcome.level !== tutorialLevel || (panel !== 0 && panel !== 1 && panel !== 2))
      throw new RangeError('Unsupported tutorial interface record')
    w.tutorialPanelRequest = panel === 0 ? 'buildings' : panel === 1 ? 'spells' : 'followers'
    return
  }

  if (opcode === 1028 || opcode === 1030) {
    const bit = 1 << (opcode - 1028)
    if (args[0] === 1022) w.ai.states = (w.ai.states | bit) >>> 0
    else if (args[0] === 1023) w.ai.states = (w.ai.states & ~bit) >>> 0
    return
  }
  if (opcode === 1172) {
    const mode = (args[0] << 16) >> 16
    if (mode === 1022) w.ai.flags = (w.ai.flags | 0x40000) >>> 0
    else if (mode === 1023) w.ai.flags = (w.ai.flags & ~0x40000) >>> 0
    return
  }
  if (opcode === 1173) {
    const spells = w.castingTribes[campaignTribe(w)].spells,
      index = read(args[0])
    if (!Number.isInteger(index) || index < 0 || index >= spells.length)
      throw new RangeError('Invalid computer spell interval')
    spells[index].interval = read(args[1]) & 255
    return
  }

  if (opcode === 1069) {
    const [x, y] = args.map(read)
    w.ai.flags = (w.ai.flags | 0x20) >>> 0
    w.ai.coordinateLatch = (x & 255) | ((y & 255) << 8)
    return
  }
  if (opcode === 1073) {
    const marker = read(args[0]),
      target = level.markers[marker]
    if (!Number.isInteger(marker) || target === undefined)
      throw new RangeError('Invalid computer marker override')
    w.ai.flags = (w.ai.flags | 0x40) >>> 0
    w.ai.coordinateLatch = target
    return
  }
  if (opcode === 1082) {
    const [x, y] = args.map(read)
    requestConstruction(w.ai, 4, (x & 255) | ((y & 255) << 8), true)
    return
  }
  if (opcode === 1097) {
    const [model, x, y] = args.map(read),
      target = w.buildings.find(building => {
        if (
          building.team !== campaignTeam(w, campaignTribe(w)) ||
          building.hp <= 0 ||
          buildingModel(building) !== 4
        )
          return false
        const cell = ((y & 254) >>> 1) * 128 + ((x & 254) >>> 1)
        return buildingFootprintCells(buildingPose(building)).includes(cell)
      })
    if (
      !target ||
      w.units.some(
        unit => unit.inside === target.id && (nativePersonModel(unit) === model || isShaman(unit))
      )
    )
      return
    requestTowerStaffing(w.ai, target.id, model)
    return
  }

  if (opcode === 1081) {
    const field = script.fields[args[0]]
    if (!field) throw new RangeError('Invalid script field')
    w.ai.markerValue = (field[1] << 16) >> 16
    return
  }
  if (opcode === 1091) {
    const [index, marker, secondary, ...quotas] = args.map(read),
      entry = w.ai.markerEntries[index]
    if (!entry) throw new RangeError('Invalid computer marker entry')
    entry.marker = (marker << 24) >> 24
    entry.secondary = (secondary << 24) >> 24
    entry.quotas = quotas.map(n => Math.max(0, Math.min(100, n)))
    return
  }
  if (opcode === 1117) {
    w.ai.flags = (w.ai.flags | 0x800) >>> 0
    return
  }
  if (opcode === 1074) {
    const marker = missionData(w.outcome.level).level.markers[read(args[0])]
    if (marker === undefined) throw new RangeError('Invalid Preacher marker')
    requestComputerPreacher(w, campaignTribe(w), marker)
    return
  }
  if (opcode === 1103) {
    returnComputerGuards(w, campaignTribe(w))
    return
  }
  if (opcode === 1093) {
    recallComputerMarkerGuards(w, campaignTribe(w), args.map(read))
    return
  }
  if (opcode === 1092) {
    requestMarkerTask(w.ai, args.map(read), !!(w.ai.flags & 0x800))
    w.ai.flags = (w.ai.flags & ~0x800) >>> 0
    return
  }

  if (opcode === 1059) {
    const field = (index: number, type: number, value: number) => {
        const field = script.fields[args[index]]
        return field?.[0] === type && field[1] === value
      },
      none = (index: number) => field(index, 2, 1224),
      requested = read(args[1]),
      marker = read(args[3]),
      damage = read(args[4]),
      options = [9, 10, 11, 12].map(index => read(args[index])),
      targetMode = args[2],
      missionTwoAttack =
        targetMode === 1071 &&
        [2, 4].includes(requested) &&
        field(1, 0, requested) &&
        field(3, 2, 1213) &&
        marker === 7 &&
        damage === 10 &&
        field(5, 2, 1188) &&
        field(6, 2, 1188) &&
        field(7, 2, 1185) &&
        options.every((value, index) => value === [0, -1, -1, -1][index]),
      missionThreeAttack =
        w.outcome.level === 3 &&
        targetMode === 1071 &&
        requested === 3 &&
        field(1, 0, 3) &&
        field(3, 2, 1223) &&
        marker === 0 &&
        damage === 8 &&
        [5, 6, 7].every(none) &&
        options.every((value, index) => value === [0, -1, -1, -1][index]),
      missionFiveAttack =
        targetMode === 1072 &&
        requested === 2 &&
        field(1, 0, 2) &&
        field(3, 2, 1206) &&
        marker === 7 &&
        damage === 6 &&
        field(5, 2, 1188) &&
        field(6, 2, 1185) &&
        field(7, 2, 1185) &&
        options.every((value, index) => value === [0, -1, -1, -1][index]),
      missionSixAttack =
        w.outcome.level === 6 &&
        campaignTribe(w) === 3 &&
        targetMode === 1071 &&
        requested === 5 &&
        field(1, 1, 16) &&
        field(3, 2, 1223) &&
        marker === 0 &&
        damage === 128 &&
        field(5, 2, 1195) &&
        field(6, 2, 1186) &&
        field(7, 2, 1185) &&
        options.every((value, index) => value === [0, 0, 16, -1][index]),
      missionSixChumaraAttack =
        w.outcome.level === 6 &&
        campaignTribe(w) === 2 &&
        targetMode === 1071 &&
        requested === 4 &&
        field(1, 0, 4) &&
        field(3, 2, 1223) &&
        marker === 0 &&
        damage === 20 &&
        field(5, 2, 1188) &&
        field(6, 2, 1186) &&
        field(7, 2, 1188) &&
        options.every((value, index) => value === [0, 7, -1, -1][index]),
      missionSevenAttack =
        w.outcome.level === 7 &&
        campaignTribe(w) === 2 &&
        targetMode === 1070 &&
        field(1, 1, 18) &&
        field(3, 0, 4) &&
        marker === 4 &&
        damage === 999 &&
        field(5, 2, 1186) &&
        [6, 7].every(none) &&
        options.every((value, index) => value === [0, -1, -1, -1][index]),
      validTarget =
        (targetMode === 1070 && requested === 3 && marker === 3) ||
        (targetMode === 1071 &&
          ((field(1, 2, 1) && field(3, 2, 1223) && marker === 0) ||
            missionTwoAttack ||
            missionThreeAttack)) ||
        missionFiveAttack ||
        missionSixAttack ||
        missionSixChumaraAttack ||
        missionSevenAttack
    if (
      args[0] !== 1118 ||
      args[8] !== 1078 ||
      !validTarget ||
      (!missionTwoAttack &&
        !missionThreeAttack &&
        !missionFiveAttack &&
        !missionSixAttack &&
        !missionSixChumaraAttack &&
        !missionSevenAttack &&
        (![5, 6, 7].every(none) ||
          damage !== 999 ||
          options.some((value, index) => value !== [0, -1, -1, 0][index])))
    )
      throw new Error('Unsupported computer attack')
    const enabled = !!(w.ai.states & (1 << 20)),
      maximum = missionThreeAttack || missionSevenAttack ? w.ai.attributes[25] : campaignTribe(w)
    // Bound raid allocations reject before target selection can consume RNG.
    if (
      (missionThreeAttack || missionSevenAttack) &&
      (!enabled ||
        w.ai.tasks.filter(task => task.flags & 1 && task.type === 20).length >= maximum ||
        !w.ai.tasks.some(task => !(task.flags & 1)))
    )
      return
    const target =
      targetMode === 1070
        ? { id: 0, target: level.markers[marker] }
        : targetMode === 1072
          ? campaignAttackEntity(
              w,
              w.units.find(u => u.team === campaignTeam(w, 0) && isShaman(u) && u.hp > 0)?.id ?? 0
            )
          : campaignAttackTarget(w, 0, marker)
    if (target === null) return
    let taskSpells: number[] = []
    if (missionSevenAttack) taskSpells = [read(args[5]), 0, 0]
    else if (missionSixAttack) taskSpells = [5, 6, 7].map(index => read(args[index]))
    requestAttack(
      w.ai,
      target.target,
      marker,
      requested,
      damage,
      [11, 12, 13, 16, 17, 19].map(index => w.ai.attributes[index]),
      w.ai.attributes[28],
      enabled,
      maximum,
      target.id,
      taskSpells,
      missionSixAttack ? { staging: level.markers[options[1]], spell: options[2] } : {},
      id => id
    )
    return
  }
  if (opcode === 1064) {
    const [model, marker, targetTribe] = args.map(read)
    if (model !== 3 || targetTribe !== 0 || level.markers[marker] === undefined)
      throw new Error(`Unbound campaign spell task ${model}:${marker}:${targetTribe}`)
    const caster = w.units.find(
      unit =>
        unit.team === campaignTeam(w, campaignTribe(w)) &&
        isShaman(unit) &&
        unit.hp > 0 &&
        !unit.casting
    )
    if (
      !caster ||
      w.projectiles.some(
        projectile => projectile.spell === 'lightning' && projectile.team === caster.team
      )
    )
      return
    beginCast(w, caster, 'lightning', nativeCellPoint(level.markers[marker]))
    return
  }

  if (opcode === 1132) {
    const marker = read(args[0])
    if (marker !== 122 && marker !== 123) throw new RangeError('Unexpected Tutorial island marker')
    const unit = w.units.find(u => u.team === 'blue' && isShaman(u) && u.hp > 0)
    // 0043b2a0 schedules the movement without restarting the current state.
    // 00438730 receives the center of the marked cell.
    const cell = level.markers[marker]
    // A later click can replace the order before the next checkpoint.
    if (w.tutorialTower) w.tutorialTower[marker === 122 ? 'firstWalk' : 'secondWalk'] = w.turn
    if (unit) returnLivePerson(w, unit, { x: ((cell & 254) + 1) * 256, y: (cell & 0xfe00) + 256 })
    return
  }
  if (opcode === 1068) {
    const tribe =
      args[0] === 1058 ? -1 : args[0] >= 1118 && args[0] <= 1121 ? args[0] - 1118 : read(args[0])
    writeVariable(args[3], campaignPeopleInMarker(w, tribe, read(args[1]), read(args[2])))
    return
  }

  if (opcode === 1095) {
    const [count, model] = args.map(read)
    if (count <= 0 || ![3, 4].includes(model))
      throw new Error(`Unsupported computer training ${count}:${model}`)
    const selection = computerSelectionWorld(w, campaignTribe(w))
    requestTraining(w.ai, count, model, availableTrainingPeople(selection.world), targetModel =>
      computerTrainingBuilding(w, targetModel, campaignTribe(w))
    )
    return
  }

  if (opcode === 1102) {
    const team = campaignTeam(w, campaignTribe(w)),
      shaman = w.units.some(u => u.team === team && isShaman(u) && u.hp > 0)
    requestShamanGuard(
      w.ai,
      read(args[0]),
      [0, 29, 6, 2, 30].map(index => w.ai.attributes[index]),
      shaman
    )
    return
  }

  if (opcode === 1038) {
    // 0x492c30 reads both coordinates even for OFF; disabled orders retain the old target.
    const x = read(args[0]) & 255,
      y = read(args[1]) & 255
    if (args[2] === 1022) w.ai.states = (w.ai.states | 0x400) >>> 0
    else if (args[2] === 1023) w.ai.states = (w.ai.states & ~0x400) >>> 0
    if (w.ai.states & 0x400) {
      w.ai.flags = (w.ai.flags | 0x100) >>> 0
      w.ai.defencePosition = x | (y << 8)
    } else w.ai.flags = (w.ai.flags & ~0x100) >>> 0
    return
  }
  if (opcode === 1196) {
    w.ai.defenceRadius = read(args[0]) & 255
    return
  }
  if (opcode === 1198) {
    buildingCounterattack(w, campaignTeam(w, campaignTribe(w)))
    return
  }
  if (opcode === 1199) {
    const radius = read(args[2])
    if (!Number.isInteger(radius) || radius < 0 || radius > 127)
      throw new RangeError('Invalid special-object radius')
    cleanFault(w, read(args[0]), read(args[1]), radius)
    return
  }
  if (opcode === 1108) {
    // 0x4902e0: preserve the native dword/word/byte widths of the five written fields.
    const [index, model, mana, range, people, mode] = args.map(read)
    if (!Number.isInteger(index) || index < 0 || index >= w.ai.spellEntries.length)
      throw new RangeError('Invalid computer spell entry')
    w.ai.spellEntries[index] = {
      model: model & 255,
      mana: mana | 0,
      range: range & 65535,
      people: people & 255,
      mode: mode & 255,
    }
    return
  }

  if (opcode === 1115) {
    const model = read(args[0]),
      tribe = args[1] >= 1118 && args[1] <= 1121 ? args[1] - 1118 : read(args[1]),
      stock = w.manaWorld.spells[tribe]
    if (!stock || !Number.isInteger(model) || model < 1 || model >= 22)
      throw new RangeError('Invalid one-shot spell grant')
    // CPSCR057 and the panel read Blue's one-off shots, including gifts.
    const tutorial = w.outcome.level === tutorialLevel && tribe === 0
    let spell: 'blast' | 'lightning' | undefined
    if (tutorial && model === 2) spell = 'blast'
    if (tutorial && model === 3) spell = 'lightning'
    const count = (spell ? w.shots[spell] : stock.stocks[model]) & 15
    if (count < rules.spellCharging[model].normalLimit) {
      stock.stocks[model] = (stock.stocks[model] & 240) | (count + 1)
      if (spell) w.shots[spell] = count + 1
    }
    return
  }

  if (opcode === 1138) {
    const tribe = args[0] >= 1118 && args[0] <= 1121 ? args[0] - 1118 : read(args[0]),
      target = w.manaTribes[tribe]
    if (!target) throw new RangeError('Invalid campaign mana tribe')
    target.available = (target.available + read(args[1])) | 0
    return
  }

  if (opcode === 1190) {
    const [x, y, radius] = args.map(read),
      center = (x & 254) | ((y & 254) << 8),
      range = (radius & 255) * 2
    for (const unit of w.units) {
      if (nativePersonModel(unit) !== 1) continue
      const position = nativePosition(w, unit),
        cell = ((position.x >>> 8) & 254) | (((position.y >>> 8) & 254) << 8)
      if (!cellsNear(center, cell, range)) continue
      unit.nativeFlags7f = ((unit.nativeFlags7f ?? 0) | 2) & 255
    }
    return
  }

  if (opcode === 1197) {
    const tribe = campaignTribe(w)
    w.manaTribes[tribe].flags2 = (w.manaTribes[tribe].flags2 | 2) >>> 0
    return
  }

  if (opcode === 1221) {
    const state = w.manaTribes[campaignTribe(w)]
    if (args[0] === 1023) {
      state.flags2 = (state.flags2 & ~0x40) >>> 0
      return
    }
    if (args[0] !== 1022) throw new RangeError('Invalid forced attack mode')
    state.flags2 = (state.flags2 | 0x40) >>> 0
    forceCampaignAttack(w)
    return
  }

  // 0x4f2e30 and 0x48cc60 case 0xb0 preserve every unrelated mode bit.
  if (opcode === 1109) {
    w.ai.flags = (w.ai.flags | 0x400) >>> 0
    return
  }
  if (opcode === 1110) {
    w.ai.flags = (w.ai.flags & ~0x400) >>> 0
    return
  }
  if (opcode === 1204) {
    if (args[0] === 1022) w.manaWorld.gameFlags = (w.manaWorld.gameFlags & ~0x40) >>> 0
    else if (args[0] === 1023) w.manaWorld.gameFlags = (w.manaWorld.gameFlags | 0x40) >>> 0
    return
  }
  if (opcode === 1222) {
    if (args[0] === 1022) w.manaWorld.levelFlags &= ~0x1000000
    else if (args[0] === 1023) w.manaWorld.levelFlags |= 0x1000000
    else throw new RangeError('Invalid level availability mode')
    return
  }
  if (opcode === 1223) {
    writeVariable(
      args[0],
      Number(w.buildings.some(building => building.kind === 'prison' && building.hp > 0))
    )
    return
  }

  if (opcode === 1168) {
    const tribe = args[0] >= 1118 && args[0] <= 1121 ? args[0] - 1118 : read(args[0])
    if (!Number.isInteger(tribe) || tribe < 0 || tribe > 3)
      throw new RangeError('Invalid conversion-victim tribe')
    const team = campaignTeam(w, tribe)
    // 0x4f21f0 walks this tribe's person list and tests only the current state.
    writeVariable(
      args[1],
      w.units.filter(unit => unit.team === team && unitAnimationSource(unit)?.state === 23).length
    )
    return
  }

  if (opcode === 1192) {
    const tribe = args[0] >= 1118 && args[0] <= 1121 ? args[0] - 1118 : read(args[0])
    if (!Number.isInteger(tribe) || tribe < 0 || tribe > 3)
      throw new RangeError('Invalid Angel-count tribe')
    const team = campaignTeam(w, tribe)
    // 0x490e40 reads the signed model8 counter rebuilt by 0x4ecac0. The browser
    // represents initialized Angel payloads as owned effects, including their
    // dying phase until actual end-of-pass retirement. Stock/presentation is not
    // a payload, and no HP or substate gate belongs to this count.
    writeVariable(
      args[1],
      short(w.effects.filter(effect => effect.angel && effect.team === team).length)
    )
    return
  }

  if (opcode === 1169) {
    w.castingTribes[w.manaWorld.playerTribe].flags |= 0x20000
    return
  }
  if (opcode === 1170) {
    w.castingTribes[w.manaWorld.playerTribe].flags |= 0x40000
    return
  }

  if (opcode === 1112) {
    if (!(w.manaWorld.levelFlags & 0x1000000)) {
      w.manaWorld.levelFlags = (w.manaWorld.levelFlags | 0x20000000) >>> 0
      w.inputMask |= 128
    }
    return
  }
  if (opcode === 1113) {
    if (!(w.manaWorld.levelFlags & 0x1000000)) {
      w.manaWorld.levelFlags = (w.manaWorld.levelFlags & ~0x20000000) >>> 0
      w.inputMask &= ~128
    }
    return
  }
  if (opcode === 1174) {
    const message = read(args[0])
    if (!(w.manaWorld.levelFlags & 0x1000000)) {
      // The newly restored startup callers can select the native presentation
      // stream (0x89bc72). Leave prior callers on their existing compatibility path.
      w.lastMessage = addMessage(
        w.messages,
        messageStringId(message),
        () => random(openingMessageRng ?? w),
        undefined,
        1
      )
      if (w.lastMessage >= 0) sound(w, 0xe3, campaignPosition(w, 'blue'))
    }
    return
  }
  if (opcode === 1217) {
    staggerMessageExpiry(w.messages, () => random(w.cosmeticRandom))
    return
  }
  if (opcode === 1200) {
    w.campaignTimer = Math.max(0, read(args[0])) * TURNS_PER_SECOND
    return
  }
  if (opcode === 1201) {
    w.campaignTimer = null
    return
  }
  if (opcode === 1202) {
    writeVariable(args[0], Number(w.campaignTimer === 0))
    return
  }
  if (opcode === 1180 || opcode === 1187) {
    if (w.manaWorld.levelFlags & 0x1000000) return
    const message = w.messages.slots[w.lastMessage]
    if (message) message.flags |= opcode === 1180 ? 0x200 : 0x20000
    return
  }
  if (opcode >= 1205 && opcode <= 1215) {
    flybyCommand(w.flyby, opcode, opcode === 1208 ? [args[0] === 1022 ? 1 : 0] : args.map(read))
    if (opcode === 1206) w.inputMask |= 64
    if (opcode === 1207) w.inputMask &= ~64
    return
  }

  if (opcode === 1136) {
    w.ai.includeIncompleteBuildings = true
    return
  }
  if (opcode === 1151) {
    const marker = read(args[0])
    if (!activateFault(w, marker)) forceHead(w, marker)
    return
  }

  if (opcode === 1176) {
    w.lastMessage = addMessage(w.messages, messageStringId(read(args[0])), () => random(w))
    sound(w, 0xe3, campaignPosition(w, 'blue'))
    return
  }
  if (opcode === 1179) {
    const lifetime = read(args[0]),
      message = w.messages.slots[w.lastMessage]
    if (!(w.manaWorld.levelFlags & 0x1000000) && message && message.flags & 1)
      message.lifetime = (lifetime << 16) >> 16
    return
  }
  if (opcode === 1177) {
    const [number, x, y, payload] = args.map(read)
    if (w.manaWorld.levelFlags & 0x1000000) return
    w.lastMessage = addMessage(w.messages, messageStringId(number), () => random(w))
    const message = w.messages.slots[w.lastMessage]
    if (message) {
      message.lifetime = 3000
      message.view = { cell: ((y & 254) << 8) | (x & 254), payload: payload & 65535 }
      message.flags |= 0x3620
      sound(w, 0xe3, campaignPosition(w, 'blue'))
    }
    return
  }

  if (opcode === 1171) {
    removeHead(w, read(args[0]), read(args[1]))
    return
  }
  let value: number
  if (opcode === 1085) {
    value = markerHeight(w.terrain, read(args[0]), w.outcome.level, w.land.heights)
  } else if (opcode === 1131) {
    const x = read(args[0]),
      y = read(args[1]),
      remaining = headAt(w, x, y)?.remaining ?? 0
    value = (remaining << 24) >> 24
  } else {
    const tribe = args[0] >= 1118 && args[0] <= 1121 ? args[0] - 1118 : read(args[0])
    const model = read(args[1])
    if (
      !Number.isInteger(tribe) ||
      tribe < 0 ||
      tribe > 3 ||
      !Number.isInteger(model) ||
      model < 0 ||
      model >= 22
    ) {
      throw new RangeError('Invalid campaign spell query')
    }
    if (opcode === 1076) {
      value = w.spellCasts[tribe][model] & 255
    } else {
      const spell = SPELLS.find(s => s.model === model)?.id
      if (tribe !== 0 || !spell) throw new Error(`Unbound one-off spell stock ${tribe}:${model}`)
      value = w.shots[spell] & 15 // 0x4c2b40 excludes the separate upper-nibble gift counter.
    }
  }
  // Native destinations use the field's value as a user-variable index, regardless of type.
  writeVariable(args.at(-1)!, value)
}

export function campaignRules(w: World) {
  if (
    w.outcome.level === 15 &&
    w.inputMask & 128 &&
    !w.units.some(unit => unit.team === 'blue' && isShaman(unit) && unit.hp > 0)
  )
    w.land.landFlags |= 0x4000000
  const tribe = campaignTribe(w),
    script = missionScript(w.outcome.level, tribe)
  const boundCampaignScript = {
    ...script,
    codes:
      w.outcome.level === tutorialLevel
        ? [
            12,
            1003,
            // The opening turn disables automatic plan orders until message 35.
            ...script.codes.slice(2, 7),
            ...script.codes.slice(331, 334),
            1004,
            1002,
            // The first two section cameras have independent EVERY phases.
            // The first tour sets v37. Once it reaches 7 the next pass
            // opens the training lesson and forces marker 1.
            // 004919e0 credits Blue available mana on this EVERY phase.
            // The ending reads the three return states before any of
            // this turn's lessons can advance them (CPSCR057 [347,411)).
            ...script.codes.slice(340, 411),
            // The return to the hub precedes the Preacher, Warrior
            // and Brave results. Each transition waits one EVERY visit.
            // Keep the settlement EVERY 31 + 1 and both branches of
            // v12. The plan query precedes the prompt and camera.
            // The return checks precede occupancy and completion, so
            // each step waits for another scheduled visit.
            ...script.codes.slice(411, 1643),
            // CPSCR057 EVERY 15 + 7. The head query guards the three
            // Obelisk tour and the later advanced Tutorial instruction.
            ...script.codes.slice(1643, 1647),
            ...script.codes.slice(1659, 1840),
            // The return camera, Obelisk release and fourth Brave poll
            // precede the island checks, one transition per visit.
            ...script.codes.slice(1840, 2024),
            // The island checks precede the Vault grant. The fourth Brave
            // stays linked to marker 230 until all four areas are empty.
            ...script.codes.slice(2024, 2241),
            // The Vault poll runs before Totem use. Its third zero
            // read grants three Blast shots separately from the gift.
            ...script.codes.slice(2241, 2297),
            // Totem use, delayed camera, Tower victory and Lightning refill.
            // Each branch precedes the one that enables it on the next visit.
            ...script.codes.slice(2297, 2438),
            // Sample the Stone Head before opening the spell panel.
            // The third empty visit moves the camera to the Guard Tower.
            ...script.codes.slice(2438, 2542),
            // Original overview sample plus the stage 0→4 opening camera lessons.
            ...script.codes.slice(2547, 2573),
            // Stage 6 opens the mode-3 worship lesson with message 150 and stage 9.
            ...script.codes.slice(2573, 2599),
            // Stage 5 forces the hidden Obelisk trigger, runs its flyby, and stops at stage 6.
            ...script.codes.slice(2599, 2648),
            // Stage 4 Shaman-selection instruction; the stage-5 branch runs on the next pass.
            ...script.codes.slice(2648, 2671),
            ...script.codes.slice(2671, 2700),
            ...script.codes.slice(2700, 2760),
            1004,
            1019,
          ]
        : w.outcome.level === 6
          ? tribe === 2
            ? [
                12,
                1003,
                ...script.codes.slice(636, 716),
                ...script.codes.slice(731, 746),
                ...script.codes.slice(787, 837),
                ...script.codes.slice(1409, 1464),
                1004,
                1019,
              ]
            : tribe === 3
              ? [
                  12,
                  1003,
                  ...script.codes.slice(352, 501),
                  // Population-gated Matak construction and training profiles.
                  ...script.codes.slice(501, 581),
                  ...script.codes.slice(681, 752),
                  1002,
                  1004,
                  ...script.codes.slice(1185, 1220),
                  1004,
                  1019,
                ]
              : [12, 1003, 1004, 1019]
          : w.outcome.level === 1
            ? [12, 1003, ...script.codes.slice(382, 1524), 1004, 1019]
            : w.outcome.level === 2
              ? [12, 1003, ...script.codes.slice(251, 938), 1004, 1019]
              : w.outcome.level === 3
                ? [
                    12,
                    1003,
                    ...script.codes.slice(308, 457),
                    // Original EVERY 31 header and complete anti-preaching conditional.
                    ...script.codes.slice(457, 460),
                    ...script.codes.slice(504, 530),
                    1004,
                    ...script.codes.slice(570, 715),
                    ...script.codes.slice(729, 796),
                    ...script.codes.slice(796, 833),
                    ...script.codes.slice(833, 984),
                    1004,
                    1019,
                  ]
                : w.outcome.level === 4
                  ? [
                      12,
                      1003,
                      ...script.codes.slice(1113, 1246),
                      ...script.codes.slice(1425, 1654),
                      1004,
                      1019,
                    ]
                  : w.outcome.level === 5
                    ? [
                        12,
                        1003,
                        // Complete original Angel-present/Shaman-absent delayed victory latch.
                        ...script.codes.slice(529, 599),
                        ...script.codes.slice(599, 706),
                        1004,
                        ...script.codes.slice(707, 744),
                        1004,
                        ...script.codes.slice(818, 827),
                        1004,
                        ...script.codes.slice(992, 1085),
                        1004,
                        1019,
                      ]
                    : w.outcome.level === 7
                      ? [
                          12,
                          1003,
                          // Turn-zero message commands run in world initialization, not each turn.
                          // Chumara's EVERY255/offset132 spell cadence precedes settlement.
                          ...script.codes.slice(298, 447),
                          // Chumara's original EVERY255 settlement and training targets.
                          // Other tower, patrol, raid and message branches remain unbound.
                          ...script.codes.slice(447, 595),
                          1004,
                          // Marker4 counterattack and its two original local-count producers.
                          ...script.codes.slice(672, 676),
                          ...script.codes.slice(682, 688),
                          ...script.codes.slice(694, 700),
                          ...script.codes.slice(863, 907),
                          1004,
                          ...script.codes.slice(1892, 1978),
                          1004,
                          1019,
                        ]
                      : w.outcome.level === 10
                        ? [
                            12,
                            1003,
                            ...script.codes.slice(391, 405),
                            ...script.codes.slice(440, 443),
                            ...script.codes.slice(445, 528),
                            ...script.codes.slice(528, 633),
                            ...script.codes.slice(647, 722),
                            1004,
                            1019,
                          ]
                        : w.outcome.level === 11 && tribe === 3
                          ? [
                              12,
                              1003,
                              // Native EVERY-255 wrapper around the four authored BUILD_AT phases.
                              1005,
                              70,
                              1003,
                              ...script.codes.slice(599, 705),
                              1004,
                              1004,
                              1019,
                            ]
                          : w.outcome.level === 12 && tribe === 1
                            ? [
                                12,
                                1003,
                                // Native turn-7 one-shot flyby, including its EVERY and variable-25 latch.
                                ...script.codes.slice(1318, 1449),
                                1004,
                                1019,
                              ]
                            : w.outcome.level === 13 && tribe === 2
                              ? [
                                  12,
                                  1003,
                                  // Chumara's EVERY255/offset132 mana aid and spell intervals.
                                  ...script.codes.slice(331, 495),
                                  // Native turn-6 one-shot flyby, including its EVERY and variable-11 latch.
                                  ...script.codes.slice(1655, 1808),
                                  1004,
                                  1019,
                                ]
                              : w.outcome.level === 15 && tribe === 2
                                ? [
                                    12,
                                    1003,
                                    // Native timer-expiry gate, input lock, enemy Lightning task, and flyby.
                                    ...script.codes.slice(552, 622),
                                    ...script.codes.slice(636, 678),
                                    // Native EVERY-15 Prison-exists query and timer cancellation.
                                    ...script.codes.slice(770, 789),
                                    ...script.codes.slice(795, 800),
                                    1004,
                                    1019,
                                  ]
                                : w.outcome.level === 19 && tribe === 1
                                  ? [
                                      12,
                                      1003,
                                      // Native 64-turn distress warnings and 16-turn Chumara-loss latch.
                                      ...script.codes.slice(316, 319),
                                      ...script.codes.slice(344, 434),
                                      1004,
                                      ...script.codes.slice(584, 604),
                                      1004,
                                      1019,
                                    ]
                                  : w.outcome.level === 19 && tribe === 2
                                    ? [
                                        12,
                                        1003,
                                        // Native Dakini-loss victory and Teleport-stock tutorial latches.
                                        ...script.codes.slice(310, 360),
                                        1004,
                                        1019,
                                      ]
                                    : w.outcome.level === 21 && tribe === 1
                                      ? [
                                          12,
                                          1003,
                                          // All three authored faults: terrain seal checks, warnings, deadlines, and eruptions.
                                          ...script.codes.slice(797, 1139),
                                          1004,
                                          1004,
                                          1019,
                                        ]
                                      : [12, 1003, 1004, 1019],
  }
  if (w.outcome.level === 16 && tribe === 1) {
    // Original Red EVERY255/offset127: six Tower requests precede both patrol groups.
    // Separate expansion, nearby-count, training and guard siblings remain unbound.
    boundCampaignScript.codes = [12, 1003, ...script.codes.slice(655, 729), 1004, 1004, 1019]
  }
  if (w.outcome.level === 16 && tribe === 2) {
    // Original Yellow EVERY255/offset127: Tower staffing then population-gated patrols.
    // Later nearby-count, guard and expansion siblings remain outside this projection.
    boundCampaignScript.codes = [12, 1003, ...script.codes.slice(570, 639), 1004, 1004, 1019]
  }
  if (w.outcome.level === 16 && tribe === 3) {
    boundCampaignScript.codes = [
      12,
      1003,
      // Matak's ordered six Tower sites; close EVERY before unrelated training.
      ...script.codes.slice(557, 722),
      1004,
      // Authored Firewarrior staffing and both marker routes, excluding expansion.
      ...script.codes.slice(756, 830),
      1004,
      1004,
      1019,
    ]
  }
  if (w.outcome.level === 18 && tribe === 1) {
    // Complete first patrol/Preacher block and the following original kill-count
    // guard transition. Later attack phases never reopen its zero-valued gate.
    boundCampaignScript.codes = [12, 1003, ...script.codes.slice(624, 663), 1004, 1004, 1019]
  }
  if (w.outcome.level === 13 && tribe === 3) {
    // Matak's separate original EVERY255/offset132 mana aid and spell intervals.
    boundCampaignScript.codes = [12, 1003, ...script.codes.slice(323, 487), 1004, 1019]
  }
  if (w.outcome.level === 20 && tribe === 1) {
    // Dakini's authored recovery intervals followed by the last-stand attack.
    boundCampaignScript.codes = [
      12,
      1003,
      ...script.codes.slice(314, 463),
      ...script.codes.slice(1970, 2005),
      1004,
      1019,
    ]
  }
  if (w.outcome.level === 22 && tribe === 1) {
    // Authored EVERY255 Tower staffing followed by marker-route staffing.
    // The later conditional emergency sibling remains unbound.
    boundCampaignScript.codes = [
      12,
      1003,
      ...script.codes.slice(227, 241),
      1004,
      // Original EVERY255/offset132 refreshes Red spell intervals by Red population.
      ...script.codes.slice(256, 405),
      1004,
      1019,
    ]
  }
  if (w.outcome.level === 8 && tribe === 1) {
    if (!w.turn) return
    boundCampaignScript.codes = [
      12,
      1003,
      // Dakini's EVERY511 Tower gate and the separate EVERY63 last stand.
      ...script.codes.slice(621, 706),
      ...script.codes.slice(1832, 1867),
      1004,
      1019,
    ]
  }
  if (w.outcome.level === 23 && tribe >= 1 && tribe <= 3) {
    // Each tribe's original EVERY63 last stand; preserve its per-tribe cadence.
    const start = tribe === 1 ? 321 : tribe === 2 ? 296 : 325
    boundCampaignScript.codes = [12, 1003, ...script.codes.slice(start, start + 36), 1004, 1019]
  }
  if (w.outcome.level === 18 && tribe >= 1 && tribe <= 3) {
    // Preserve each original EVERY63 last stand and Red's existing patrol block.
    const start = tribe === 1 ? 313 : tribe === 2 ? 343 : 332
    boundCampaignScript.codes.splice(2, 0, ...script.codes.slice(start, start + 36))
  }
  if (w.outcome.level === 22 && tribe >= 1 && tribe <= 3) {
    // Original EVERY63 last stand precedes the existing Red tower-staffing block.
    const start = tribe === 1 ? 191 : tribe === 2 ? 190 : 196
    boundCampaignScript.codes.splice(2, 0, ...script.codes.slice(start, start + 36))
  }
  if (w.outcome.level === 16 && tribe >= 1 && tribe <= 3) {
    // Original EVERY63 last stand precedes the existing Red/Yellow tower blocks.
    const start = tribe === 1 ? 371 : tribe === 2 ? 348 : 334
    boundCampaignScript.codes.splice(2, 0, ...script.codes.slice(start, start + 36))
  }
  if (w.outcome.level === 17 && tribe >= 1 && tribe <= 3) {
    // Original EVERY63/offset54 last stand, including its authored hut-sum variable.
    const start = tribe === 1 ? 1493 : tribe === 2 ? 1467 : 1474
    boundCampaignScript.codes.splice(2, 0, ...script.codes.slice(start, start + 35))
  }
  // ponytail: bind reviewed statements with their original enclosing conditions and real hosts.
  const { 13: previousLesson, 30: previousStage, 34: previousUses } = w.ai.variables
  runScript(boundCampaignScript, w.ai, {
    turn: w.turn,
    tribe,
    readInternal: id => campaignInternal(w, id),
    command: (opcode, args) => campaignCommand(w, opcode, args, script),
  })
  // v16 moves on reminders and v15 only holds the most recent sample.
  // Keep the transition turns for checkpoint validation after message dismissal.
  if (w.outcome.level === tutorialLevel) {
    if (previousStage === 2 && w.ai.variables[30] === 3) w.tutorialTower = { cleared: w.turn }
    if (previousStage === 6 && w.ai.variables[30] === 7) w.tutorialTower!.fourthReleased = w.turn
    if (previousStage === 7 && w.ai.variables[30] === 8) w.tutorialTower!.lastCleared = w.turn
    if (previousUses === 1 && w.ai.variables[34] === 0) w.tutorialStoneRead = w.turn
    if (previousLesson === 5 && w.ai.variables[13] === 6) w.tutorialHousing = { built: w.turn }
    if (previousLesson === 6 && w.ai.variables[13] === 7 && w.tutorialHousing)
      w.tutorialHousing.occupied = w.turn
    const { 1: combat, 13: housing, 30: spells, 40: returned } = w.ai.variables
    if (combat === 8 && housing === 10 && spells === 9 && returned === 1)
      w.tutorialLessonsCompleted ??= w.turn
  }
}
