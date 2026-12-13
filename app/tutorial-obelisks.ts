import constants from './original-constants.json' with { type: 'json' }
import { missionData, tutorialLevel, type Mission } from './mission-data.ts'
import { GIFT_DELIVERY_TURNS, TURNS_PER_SECOND } from './world-rules.ts'
import type { Point, Shrine, World } from './world-types.ts'
import { worshipAppearanceModel } from './worship-appearance.ts'
import { createWorship, worshipLinks } from './worship.ts'

type ObjectRecord = Mission['level']['objects'][number]

export const preacherTrigger = 3
export const tutorialLessons = new Map([
  [1, 'Tutorial fourth island trigger'],
  [9, 'Tutorial conversion terrain trigger'],
  [111, 'Tutorial Preacher terrain trigger'],
  [preacherTrigger, 'Tutorial Preacher trigger'],
  [112, 'Tutorial training trigger'],
  [113, 'Tutorial Brave trigger'],
  [110, 'Tutorial Warrior trigger'],
  [118, 'Tutorial settlement terrain trigger'],
])

export function tutorialHead(w: World, head: ObjectRecord): Shrine {
  const settings = head.settings!,
    worship = createWorship(settings),
    bridge = head.index === 70 ? tutorialBridge() : undefined
  return {
    ...worship,
    triggerSlot: head.index,
    verifiedDecorationSlot: null,
    nextSlot: 0,
    slotTimer: 0,
    range: settings[1],
    followers: 0,
    forced: false,
    mode: settings[0],
    morph: null,
    model: worshipAppearanceModel(settings[0]),
    angle: ((head.angle & 2047) / 2048) * Math.PI * 2,
    id: w.nextId++,
    x: head.x,
    z: head.z,
    ...(bridge
      ? {
          kind: 'bridgeEffect' as const,
          name: 'Totem Pole',
          bridgeStart: { x: bridge.x, z: bridge.z },
          bridgeTarget: { ...bridge.target },
        }
      : { kind: 'inert' as const, name: 'Obelisk' }),
    progress: 0,
    duration: (worship.target * 4) / TURNS_PER_SECOND,
    uses: 0,
  }
}

export function tutorialLinks(slot: number) {
  const { objects } = missionData(tutorialLevel).level,
    head = objects.find(o => o.index === slot)!
  return worshipLinks(head.settings!).map(id => objects.find(o => o.index + 1 === id)!)
}

// Trigger slot 70 is the Totem, distinct from the reusable marker 70.
function tutorialBridge() {
  const bridge = tutorialLinks(70).find(o => o.type === 7 && o.model === 24)
  if (!bridge || !('target' in bridge) || !bridge.target)
    throw new Error('Missing Tutorial Landbridge')
  return { x: bridge.x, z: bridge.z, target: bridge.target as Point }
}

// Marker 70 has zero remaining uses in the level, meaning repeatable.
// After the force, one visit refills it and the following reset clears
// the force bit. Never let a restored request create an extra group.
function validPreacherTrigger(trigger: Shrine, w: World) {
  const { active, remaining, enabled, reset, forced, cooldown, uses } = trigger
  if (!active || remaining !== 0 || !Number.isSafeInteger(uses) || uses < 0) return false
  if (!uses) return enabled && !forced && cooldown === 0 && reset === (w.turn === 0)
  // Marker 70 fires on EVERY 15. The saved turn has advanced by one.
  // v24 is zero until the next visit. A stale reset while v24 is 2
  // would swallow the next force and strand the retry on an empty island.
  const phase = w.ai?.variables?.[24] === 0 ? w.turn & 15 : -1
  if (phase === 0) return !enabled && forced && !reset && cooldown === 1
  return enabled && cooldown === 0 && forced === (phase === 1) && reset === (phase === 1)
}

// CPSCR057 [556,734). v24=2 waits for marker 70. Only the first
// retry reopens the prompt (v56 advances to 2 permanently).
function validPreacherLesson(w: World, releases: number) {
  const { 24: tour, 50: lesson, 54: visits, 55: first, 56: retry } = w.ai.variables
  if (!releases || lesson === 0)
    return releases <= 1 && tour === 0 && lesson === 0 && visits === 0 && first === 0 && retry === 0
  if (
    ![0, 1, 2].includes(tour) ||
    ![0, 1, 2, 3].includes(visits) ||
    first !== Math.max(0, visits - 1)
  )
    return false
  // A stale retry would force another marker on top of a live group.
  if (
    tour === 2 &&
    w.units.some(u => u.team === 'blue' && u.kind === 'preacher' && u.hp > 0 && !u.ghost)
  )
    return false
  if (visits < 3) return lesson === 1 && retry === 0 && (tour !== 0 || releases > 1)
  if (releases === 1) return tour !== 0 && lesson === 2 && retry === 1
  if (tour === 0) return lesson === 1 && retry === (releases === 2 ? 1 : 2)
  return lesson === (releases === 2 ? 2 : 1) && retry === 2
}

// The settlement interpreter visits at turns 30 mod 32, before increment.
// Dismissing a message must not change which transitions a save can contain.
function validHousingTiming(w: World, lesson: number, exit?: Shrine) {
  if (lesson < 6) return w.tutorialHousing === undefined
  if (!w.tutorialHousing) return false
  const { built, occupied } = w.tutorialHousing
  const { 15: residents, 16: deadline, 18: reminder } = w.ai.variables
  const lastVisit = w.turn - 1 - ((w.turn - 1 - 30) & 31)
  if (
    !Number.isSafeInteger(built) ||
    (built & 31) !== 30 ||
    built < reminder - 300 + 96 ||
    built > lastVisit
  )
    return false
  // At equality no reminder fires. The first visit strictly after
  // the deadline adds 512 unless the fifth occupant takes precedence.
  const lastWait = occupied === undefined ? lastVisit : occupied - 32
  const reminders = Math.max(0, Math.ceil((lastWait - built - 256) / 512))
  if (deadline !== built + 256 + reminders * 512) return false
  if (lesson === 6) return occupied === undefined && (lastVisit > built || residents === 0)
  if (
    occupied === undefined ||
    !Number.isSafeInteger(occupied) ||
    (occupied & 31) !== 30 ||
    occupied <= built ||
    occupied > lastVisit
  )
    return false
  const elapsed = lastVisit - occupied
  if (elapsed < 64) return lesson === (elapsed === 0 ? 7 : 8)
  if (lesson < 9 || !exit) return false
  // Marker 157 reveals the head two visits after the success message.
  // Worship starts a 50-turn countdown before the teleport is released.
  const revealed = occupied + 64 + 1
  if (exit.rewardDelay !== undefined && w.turn - revealed <= 50 - exit.rewardDelay) return false
  return lesson !== 10 || lastVisit > revealed + 50
}

// The last sampled remaining use can lag behind worship. Record the
// first zero read independently of the gift's flight and message lifetime.
function validStoneLesson(w: World) {
  const heads = w.shrines.filter(s => s.triggerSlot === 76)
  if (heads.length !== 1) return false
  const [stone] = heads
  if (
    stone.kind !== 'lightning' ||
    stone.reward !== 'lightning' ||
    stone.mode !== 0 ||
    stone.forced !== false ||
    stone.enabled !== true ||
    stone.reset !== (w.turn === 0) ||
    ![0, 1].includes(stone.uses) ||
    stone.remaining !== 1 - stone.uses ||
    stone.active !== (stone.uses === 0)
  )
    return false

  const {
    3: section,
    30: stage,
    34: remaining,
    35: visits,
    39: camera,
    46: delay,
    49: ready,
  } = w.ai.variables
  const first = w.tutorialStoneRead
  if (!validTotemLesson(w, stage) || !validTutorialBridge(w)) return false
  if (
    stage !== 0 &&
    (section !== 0 ||
      visits !== 2 ||
      camera !== 1 ||
      ready !== 1 ||
      !w.shrines.some(s => s.triggerSlot === 43 && s.uses === 1))
  )
    return false
  if (first === undefined) return (stage === 0 || stage === 1) && remaining === 1 && delay === 0
  if (
    stone.uses !== 1 ||
    remaining !== 0 ||
    !Number.isSafeInteger(first) ||
    first < 0 ||
    first >= w.turn ||
    (first & 15) !== 8
  )
    return false
  const elapsed = w.turn - 1 - first
  return (elapsed < 32 ? stage === 1 : stage >= 2 && stage <= 9) && delay === (elapsed < 16 ? 1 : 2)
}

// Tutorial has one Landbridge producer. 004fb270 processes the
// authored effect immediately. The next 62 visits run before worship.
// Validate the cached crossing as well as the endpoints. A bad direction
// can make the wrapped row loop miss its end cell forever.
function validTutorialBridge(w: World) {
  const effects = w.effects.filter(f => f.bridge || f.kind === 'bridge')
  const { worshipped, heightStep } = w.tutorialTower ?? {}
  if (worshipped === undefined) return heightStep === undefined && !effects.length
  if (!Number.isSafeInteger(heightStep)) return false
  const visit = w.turn - worshipped + 1
  if (visit >= constants.LAND_BRIDGE_DURATION - 1) return effects.length === 0
  if (effects.length !== 1) return false
  const [fx] = effects
  const b = fx.bridge
  // LEVL2079 effect 72 crosses the seam from (35,7) to (35,-9).
  // check-native-authored-bridges.py checks these decoded positions.
  return (
    fx.kind === 'bridge' &&
    fx.team === 'blue' &&
    fx.duration === Infinity &&
    Number.isFinite(fx.age) &&
    fx.age >= 0 &&
    b?.turn === visit &&
    b.start?.x === 11008 &&
    b.start?.y === 61696 &&
    b.target?.x === 11008 &&
    b.target?.y === 256 &&
    b.startCell === 61482 &&
    b.endCell === 42 &&
    b.alongY === true &&
    b.direction === 2 &&
    b.crossStep === 0 &&
    b.heightStep === heightStep &&
    b.raiseWater === true
  )
}

// The victory poll forces marker 146. After one silent visit the
// camera reveals the Totem. The use query runs before worship each turn.
function validTotemLesson(w: World, stage: number) {
  const root = w.shrines.find(s => s.triggerSlot === 7)!
  const live = w.shrines.filter(s => s.triggerSlot === 70)
  const revealed = stage >= 3
  if (live.length !== Number(revealed) || !!root.linkedShrine === revealed) return false
  const head = root.linkedShrine ?? live[0]
  const bridge = tutorialBridge()
  if (
    head.kind !== 'bridgeEffect' ||
    head.mode !== 0 ||
    head.model !== 45 ||
    head.forced !== false ||
    head.enabled !== true ||
    head.reset !== !revealed ||
    head.range !== 1 ||
    head.target !== 10 ||
    head.required !== 1 ||
    head.bridgeStart?.x !== bridge.x ||
    head.bridgeStart?.z !== bridge.z ||
    head.bridgeTarget?.x !== bridge.target.x ||
    head.bridgeTarget?.z !== bridge.target.z ||
    ![0, 1].includes(head.uses) ||
    head.active !== (head.uses === 0) ||
    head.remaining !== 1 - head.uses ||
    head.rewardDelay !== undefined ||
    !Number.isInteger(head.work) ||
    head.work < 0 ||
    head.work >= head.target ||
    ((!revealed || head.uses === 1) && head.work !== 0)
  )
    return false
  const { 33: remaining, 47: refill, 58: delay } = w.ai.variables
  if (
    ![0, 1, 2].includes(refill) ||
    (stage < 2 && refill !== 0) ||
    remaining !== Number(stage < 5) ||
    !validVaultLesson(w, stage)
  )
    return false
  if (!revealed) return w.tutorialTower === undefined && delay === 0
  if (!w.tutorialTower) return false
  const { cleared: first, worshipped } = w.tutorialTower
  if (
    !Number.isSafeInteger(first) ||
    first >= w.turn ||
    (first & 15) !== 8 ||
    w.tutorialStoneRead === undefined ||
    first < w.tutorialStoneRead + 48
  )
    return false
  const elapsed = w.turn - 1 - first
  if (delay !== Math.min(2, Math.floor(elapsed / 16))) return false
  // Worship can start before the camera. The earliest ten samples are
  // first+4 through first+40. A checkpoint at a poll turn still precedes it.
  if (!head.uses) return worshipped === undefined && stage === (elapsed < 32 ? 3 : 4)
  if (
    worshipped === undefined ||
    !Number.isSafeInteger(worshipped) ||
    (worshipped & 3) !== 0 ||
    worshipped < first + 40 ||
    worshipped > w.turn
  )
    return false
  const poll = worshipped + ((8 - worshipped) & 15)
  return w.turn <= poll ? stage === 4 : stage >= 5
}

function validIslandTrigger(root: Shrine) {
  return (
    root.range === 1 &&
    root.mode === undefined &&
    root.model === 0 &&
    root.required === 11 &&
    root.target === 192 &&
    root.work === 0 &&
    root.cooldown === 0 &&
    root.rewardDelay === undefined &&
    root.reward === undefined &&
    root.rewards === undefined &&
    root.rewardMana === undefined &&
    root.earthquakeTargets === undefined &&
    root.lightningTargets === undefined &&
    root.firestormTargets === undefined &&
    root.volcanoTargets === undefined &&
    root.linkedTrees === undefined
  )
}

// The last occupied sample, the victory message, and the return
// Obelisk are separate visits in CPSCR057 [1840,2024).
function validSpellReturn(w: World, stage: number) {
  const { fourthReleased, lastCleared, returnWorshipped } = w.tutorialTower ?? {}
  const release = returnWorshipped === undefined ? undefined : returnWorshipped + 50
  const root = w.shrines.find(h => h.triggerSlot === 4)!
  const exit = root.linkedShrine ?? w.shrines.find(h => h.triggerSlot === 15)
  if (
    !exit ||
    root.uses !== Number(stage === 9) ||
    !validIslandTrigger(root) ||
    exit.range !== 1 ||
    exit.model !== worshipAppearanceModel(3) ||
    exit.required !== 1 ||
    exit.target !== 15 ||
    exit.linkedShrine !== undefined ||
    exit.reset !== (stage !== 9) ||
    exit.cooldown !== 0 ||
    !Number.isInteger(exit.work) ||
    exit.work < 0 ||
    exit.work >= exit.target ||
    !Number.isInteger(exit.nextSlot) ||
    exit.nextSlot < 0 ||
    exit.nextSlot >= 50 ||
    !Number.isInteger(exit.slotTimer) ||
    exit.slotTimer < 0 ||
    exit.slotTimer > 16 ||
    (exit.slotTimer === 0 && exit.nextSlot !== 0) ||
    (stage !== 9 && (exit.work !== 0 || exit.slotTimer !== 0)) ||
    stage >= 7 !== (fourthReleased !== undefined) ||
    stage >= 8 !== (lastCleared !== undefined) ||
    exit.uses !== Number(release !== undefined && w.turn >= release)
  )
    return false
  if (
    lastCleared !== undefined &&
    (!Number.isSafeInteger(lastCleared) ||
      (lastCleared & 15) !== 8 ||
      lastCleared <= fourthReleased! ||
      lastCleared >= w.turn ||
      (stage === 9) !== w.turn > lastCleared + 16)
  )
    return false
  // No work is possible before release. At most one point accrues
  // on each fourth turn and completing worship resets the counter.
  if (stage === 9) {
    const start = returnWorshipped ?? lastCleared! + 16
    if (exit.work > Math.floor((w.turn - start) / 4)) return false
  }
  // Fifteen fourth-turn visits complete worship. The delay then
  // counts down for 50 turns, including across saves and loads.
  if (
    returnWorshipped !== undefined &&
    (!Number.isSafeInteger(returnWorshipped) ||
      (returnWorshipped & 3) !== 0 ||
      lastCleared === undefined ||
      returnWorshipped < lastCleared + 16 + 60 ||
      returnWorshipped > w.turn)
  )
    return false
  if (exit.rewardDelay !== (release === undefined ? undefined : Math.max(0, release - w.turn)))
    return false
  // Linked effect 13 sends the Blue Shaman to the hub on visit 11.
  // During this flight a missing or redirected controller loses the return.
  if (release !== undefined && w.turn >= release && w.turn < release + 10) {
    const transfers = w.effects.filter(fx => fx.kind === 'teleport' || fx.teleport)
    const [fx] = transfers
    if (
      transfers.length !== 1 ||
      fx.kind !== 'teleport' ||
      fx.team !== 'blue' ||
      fx.duration !== Infinity ||
      !Number.isFinite(fx.age) ||
      fx.age < 0 ||
      fx.teleport?.visits !== w.turn - release + 1 ||
      fx.teleport.target?.x !== -6912 ||
      fx.teleport.target?.y !== 10496 ||
      fx.teleport.target?.h !== 282
    )
      return false
  }
  // The next poll starts the camera once, even during teleport.
  const returning = release !== undefined && w.turn > release + ((8 - release) & 15)
  return w.ai.variables[4] === Number(!returning) && w.ai.variables[40] === Number(returning)
}

// CPSCR057 [1921,2241). The script polls before the person and effect
// passes. Check the last sample, which can differ from live positions.
function validIslandLesson(w: World, stage: number, polls: number) {
  const {
    25: first,
    26: second,
    27: third,
    28: fourth,
    29: total,
    31: stock,
    42: rounds,
    51: delay,
    60: moved,
    61: reminded,
    62: advanced,
  } = w.ai.variables
  const trigger = w.shrines.find(s => s.triggerSlot === 1)!
  if (
    !validSpellReturn(w, stage) ||
    trigger.uses !== Number(stage >= 7) ||
    trigger.reset !== (w.turn === 0) ||
    !validIslandTrigger(trigger)
  )
    return false
  if (
    ![first, second, third, fourth, stock, rounds].every(
      value => Number.isSafeInteger(value) && value >= 0
    ) ||
    ![moved, advanced, reminded].every(value => value === 0 || value === 1) ||
    ![0, 1, 2].includes(delay) ||
    total !== first + second + third + fourth ||
    stock > 4
  )
    return false
  // Bind one-shot flags to dispatches within the island poll window.
  // Movement may have finished, or the player may have given a new order.
  const { firstWalk, secondWalk, fourthReleased, lastCleared } = w.tutorialTower ?? {}
  if (
    fourthReleased !== undefined &&
    (!Number.isSafeInteger(fourthReleased) ||
      (fourthReleased & 15) !== 8 ||
      fourthReleased < w.turn - 16 * polls ||
      fourthReleased >= w.turn)
  )
    return false
  const validWalk = (flag: number, turn?: number) =>
    turn === undefined
      ? !flag
      : flag === 1 &&
        Number.isSafeInteger(turn) &&
        (turn & 15) === 8 &&
        turn >= w.turn - 16 * polls &&
        turn < (fourthReleased ?? w.turn)
  if (
    !validWalk(moved, firstWalk) ||
    !validWalk(advanced, secondWalk) ||
    (firstWalk !== undefined && firstWalk === secondWalk)
  )
    return false
  // Before the first sample the script counts all four, including
  // the still hidden one. Only the Totem's three people can be counted.
  if (!polls)
    return (
      stage <= 6 &&
      first === 1 &&
      second === 1 &&
      third === 1 &&
      fourth === 1 &&
      stock === 0 &&
      rounds === 0 &&
      delay === 0 &&
      !moved &&
      !advanced &&
      !reminded
    )
  if (fourthReleased !== undefined) {
    // At release the stored counts are still empty. A later empty
    // sample advances to 8. Stage 7 counts every empty-stock visit
    // directly in v42 and leaves the stage 6 remainder v51 untouched.
    const since = Math.floor((w.turn - 1 - fourthReleased) / 16)
    const early = polls - since - 1
    const late = lastCleared === undefined ? since : (lastCleared - fourthReleased) / 16 - 1
    return (
      total <= 4 &&
      total > 0 === (stage === 7 && since > 0) &&
      moved + advanced <= early &&
      delay + 3 * Math.max(0, rounds - late) <= early &&
      reminded === Number(rounds >= 2) &&
      (!stock || !reminded) &&
      (!total || stock > 0 || rounds > 0)
    )
  }
  return (
    total > 0 &&
    total <= 3 &&
    (stock > 0 || rounds + delay > 0) &&
    (!stock || !reminded) &&
    moved + advanced <= polls &&
    3 * rounds + delay <= polls - Number(stock > 0) &&
    reminded === Number(rounds >= 2) &&
    (first !== 0 || second !== 1 || third !== 1 || moved === 1) &&
    (first !== 0 || second !== 0 || third !== 1 || advanced === 1)
  )
}

// The Vault can be spent before its lesson. Only start counting empty
// reads on the first EVERY visit after the Totem poll has set stage 5.
function validVaultLesson(w: World, stage: number) {
  const heads = w.shrines.filter(s => s.triggerSlot === 74)
  if (heads.length !== 1) return false
  const [vault] = heads
  const used = w.tutorialVaultUsed
  if (
    vault.kind !== 'vault' ||
    vault.reward !== 'blast' ||
    vault.rewards !== undefined ||
    vault.ordinarySpellReward !== undefined ||
    vault.mode !== 4 ||
    vault.target !== 20 ||
    vault.required !== 1 ||
    !Number.isInteger(vault.work) ||
    vault.work < 0 ||
    vault.work > vault.target ||
    (used !== undefined && vault.work !== 0) ||
    (used === undefined && ![152, 153, 154].includes(vault.model)) ||
    vault.enabled !== true ||
    vault.reset !== (w.turn === 0) ||
    vault.uses !== Number(used !== undefined) ||
    vault.remaining !== 1 - vault.uses ||
    vault.active !== (vault.uses === 0) ||
    (used !== undefined && (!Number.isSafeInteger(used) || used < 1 || used > w.turn))
  )
    return false
  // This is the only Blast gift in the Tutorial. It can still be in
  // flight when the scripted shots become available to the player.
  const gifts = w.gifts.filter(g => g.reward === 'blast')
  const flight = used === undefined ? 0 : GIFT_DELIVERY_TURNS - (w.turn - used)
  const delivered = Number(used !== undefined && flight <= 0)
  // The combat lesson can charge Blast. In the spell lesson each
  // producer raises the ceiling, and the player can spend shots at once.
  const permanent = !!(w.manaWorld.spells[0].available & 4)
  const maximum = permanent ? 4 : delivered + 3 * Number(stage >= 6)
  const { blast } = w.shots
  if (
    gifts.length !== Number(flight > 0) ||
    (flight > 0 && (gifts[0].remaining !== flight || gifts[0].ordinaryWorship !== undefined)) ||
    w.giftCounts.blast !== delivered ||
    !Number.isInteger(blast) ||
    blast < 0 ||
    blast > maximum
  )
    return false
  const { 32: remaining, 45: delay } = w.ai.variables
  const worshipped = w.tutorialTower?.worshipped
  if (used === undefined || worshipped === undefined || stage < 5)
    return stage < 6 && remaining === 1 && delay === 0 && validIslandLesson(w, stage, 0)
  const first = Math.max(used + ((8 - used) & 15), worshipped + ((8 - worshipped) & 15) + 16)
  const visits = Math.max(0, Math.ceil((w.turn - first) / 16))
  return (
    validIslandLesson(w, stage, Math.max(0, visits - 3)) &&
    remaining === Number(!visits) &&
    delay === Math.min(2, visits) &&
    (visits < 3 ? stage === 5 : stage >= 6)
  )
}

// CPSCR057 [347,411) runs at 15 mod 16 before the section scripts.
// The completion message is dismissible. Its presence cannot date the win.
function validTutorialEnding(w: World) {
  const {
    1: combat,
    13: housing,
    30: spells,
    40: returned,
    44: visits,
    48: announced,
  } = w.ai.variables
  const ready = w.tutorialLessonsCompleted
  const forced = !!(w.castingTribes[0].flags & 0x40000)
  const won = combat === 10
  if (
    forced !== won ||
    !!(w.land.landFlags & 0x2000000) !== won ||
    (w.status === 'won') !== won ||
    !!(w.outcome.progressFlags & 1) !== won ||
    w.outcome.completedLevel !== (won ? tutorialLevel - 1 : null)
  )
    return false
  if ((combat !== 8 && !won) || housing !== 10 || spells !== 9 || returned !== 1)
    return !won && ready === undefined && visits === 0 && announced === 0

  // A queued victory needs Blue alive and Red running the script.
  // processOutcome handles defeat before it considers the win flag.
  const [player, scriptTribe] = w.manaTribes
  if (
    w.manaWorld.playerTribe !== 0 ||
    w.castingTribes[0].flags & 0x20000 ||
    player.defeatTimer !== 0 ||
    w.status === 'lost' ||
    w.land.landFlags & (0x4000000 | 0x800000 | 8 | 2) ||
    w.manaWorld.loadFlags & 0x200 ||
    w.manaWorld.gameFlags & (32 | 2) ||
    w.levelFlags2 & 0x100000 ||
    w.tribeCount !== 2 ||
    !scriptTribe.active ||
    scriptTribe.playerType !== 1 ||
    scriptTribe.flags2 & 64 ||
    scriptTribe.defeatTimer !== 0
  )
    return false

  const worshipped = w.tutorialTower?.returnWorshipped
  const occupied = w.tutorialHousing?.occupied
  if (
    ready === undefined ||
    !Number.isSafeInteger(ready) ||
    ready >= w.turn ||
    worshipped === undefined ||
    occupied === undefined ||
    // The head appears two 32-turn visits after occupancy, then
    // even the countdown alone requires two more visits.
    ready < occupied + 128
  )
    return false
  const released = worshipped + 50
  const spellReturn = released + ((8 - released) & 15)
  // Spell, settlement and combat can each be the last return.
  if (ready < spellReturn || (ready !== spellReturn && (ready & 31) !== 30 && (ready & 15) !== 15))
    return false
  const first = ready + 1 + ((14 - ready) & 15)
  const polls = Math.ceil((w.turn - first) / 16)
  const victoryDue = polls >= 3
  return visits === Math.min(polls, 2) && announced === Number(polls > 0) && won === victoryDue
}

// Old development saves included the linked population from turn zero.
// Never re-create missing template ownership from live positions on load.
export function validTutorialTemplates(w: World) {
  if (w.outcome.level !== tutorialLevel)
    return (
      w.tutorialTemplates === undefined &&
      w.tutorialLessonsCompleted === undefined &&
      w.tutorialHousing === undefined &&
      w.tutorialStoneRead === undefined &&
      w.tutorialVaultUsed === undefined &&
      w.tutorialTower === undefined
    )
  // withCampaignTribe runs Red's script. The checkpoint must preserve
  // its shared identity with the variables validated below.
  if (w.activeCampaignTribe !== 1 || !w.ai || w.campaignAIs?.[1] !== w.ai) return false
  const pending = w.tutorialTemplates
  if (!Array.isArray(pending)) return false
  // Each root owns one shrine until the script forces its release.
  // Neither a second live copy nor an early countdown is valid.
  const heads = [...w.shrines]
  for (const [slot, child] of [
    [2, 42],
    [4, 15],
    [5, 12],
    [6, 61],
    [7, 70],
  ]) {
    const roots = w.shrines.filter(s => s.triggerSlot === slot)
    if (roots.length !== 1) return false
    const [root] = roots,
      nested = root.linkedShrine
    if (
      root.kind !== 'linkedEffects' ||
      root.enabled !== true ||
      root.reset !== (w.turn === 0) ||
      root.forced !== !nested ||
      root.active !== !!nested ||
      root.uses !== (nested ? 0 : 1) ||
      root.remaining !== (nested ? 1 : 0)
    )
      return false
    if (nested) {
      if (nested.triggerSlot !== child || nested.uses !== 0 || nested.rewardDelay !== undefined)
        return false
      heads.push(nested)
    }
  }
  // Marker commands find the first head in a coarse cell. A moved
  // trigger can miss its own marker or hide a different lesson.
  const { objects } = missionData(tutorialLevel).level
  for (const head of heads) {
    const source = objects.find(o => o.index === head.triggerSlot)
    if (!source || head.x !== source.x || head.z !== source.z) return false
  }
  const opened = heads.some(s => s.triggerSlot === 42 && s.uses === 1)
  for (const slot of [12, 15, 42, 43, 44, 45, 61]) {
    const matches = heads.filter(s => s.triggerSlot === slot)
    if (
      matches.length !== Number(slot === 12 || slot === 15 || slot === 42 || slot === 61 || opened)
    )
      return false
    const [head] = matches
    if (!head) continue
    const { uses, remaining, active, rewardDelay } = head
    if (
      head.kind !== 'inert' ||
      head.mode !== 3 ||
      head.enabled !== true ||
      // Only their parent triggers accept a force. The Obelisks require worship.
      head.forced !== false ||
      (uses !== 0 && uses !== 1) ||
      active !== (uses === 0) ||
      remaining !== 1 - uses
    )
      return false
    if (uses === 1) {
      if (rewardDelay !== 0) return false
    } else if (
      rewardDelay !== undefined &&
      (!Number.isInteger(rewardDelay) || rewardDelay < 1 || rewardDelay > 50)
    )
      return false
  }
  // Keep reusable marker 70 out of the set of retired templates.
  const spent = new Set<number>()
  if (heads.some(h => h.triggerSlot === 70 && h.uses === 1)) spent.add(70)
  let releases = 0
  for (const slot of tutorialLessons.keys()) {
    const triggers = w.shrines.filter(s => s.triggerSlot === slot)
    if (triggers.length !== 1) return false
    const [trigger] = triggers
    if (
      trigger.kind !== 'linkedEffects' ||
      trigger.linkedShrine !== undefined ||
      typeof trigger.enabled !== 'boolean' ||
      typeof trigger.forced !== 'boolean' ||
      typeof trigger.reset !== 'boolean' ||
      typeof trigger.active !== 'boolean'
    )
      return false
    if (slot === preacherTrigger) {
      if (!validPreacherTrigger(trigger, w)) return false
      releases = trigger.uses
      continue
    }
    if (
      !trigger.enabled ||
      (trigger.reset && w.turn !== 0) ||
      trigger.forced !== (trigger.uses === 1) ||
      (trigger.uses !== 0 && trigger.uses !== 1) ||
      trigger.active !== (trigger.uses === 0) ||
      trigger.remaining !== 1 - trigger.uses
    )
      return false
    if (trigger.uses) spent.add(slot)
  }
  if (spent.has(112) && !w.shrines.some(s => s.triggerSlot === 44 && s.uses === 1)) return false
  const state = w.ai?.variables?.[1],
    visit = w.ai?.variables?.[36],
    training = w.ai?.variables?.[37]
  // CPSCR057 reads the Obelisk's remaining use into v1 before training.
  // After the second marker, v1 stays zero until the prompt sets it to 2.
  const released = releases > 0
  if (spent.has(111) !== released || (released && !spent.has(110)) || (spent.has(9) && !released))
    return false
  const returning = w.shrines.find(s => s.triggerSlot === 12),
    prompt = w.ai.variables[59]
  if (returning) {
    // The script polls before worship on each turn. The head can be
    // spent for up to 16 turns before the return camera starts.
    if (!spent.has(9) || ![6, 7, 8, 10].includes(state) || ![0, 1, 2, 3, 9].includes(prompt))
      return false
    if (state !== 6 && returning.uses !== 1) return false
  } else if (prompt !== 0) return false
  if (spent.has(110)) {
    const expectedState = spent.has(9) ? 5 : released ? 4 : 3
    if (!spent.has(113) || (!returning && state !== expectedState)) return false
  } else if (state !== 0 && state !== (spent.has(113) ? 2 : 1)) return false
  // The Warrior camera starts one visit after marker 3. Message 45
  // advances both counters together on the third subsequent visit.
  const { 23: camera, 57: delay } = w.ai.variables
  if (camera === 0) {
    if (delay !== 0) return false
  } else {
    if (!spent.has(110)) return false
    if (camera === 1) {
      if (![0, 1, 2].includes(delay)) return false
    } else if (camera !== 2 || delay !== 3) return false
  }
  if (!validStoneLesson(w) || !validPreacherLesson(w, releases) || !validTutorialEnding(w))
    return false
  if (
    !Number.isInteger(training) ||
    training < 0 ||
    (spent.has(112) ? training !== 9 : training > 7)
  )
    return false
  if (!Number.isInteger(visit) || visit < 0 || visit > 5 || spent.has(113) !== (visit === 5))
    return false
  const settlement = w.shrines.some(s => s.triggerSlot === 45 && s.uses === 1)
  // CPSCR057 [1163,1565). Before the first plan the Hut prompt can
  // wait indefinitely. Once the site is allocated v17 keeps its last
  // sample, so it need not equal the number of plans at load time.
  const { 12: tour, 13: lesson, 17: plans, 18: deadline, 43: visits } = w.ai.variables
  const { 16: occupation, 20: reminded, 21: builders, 63: huts } = w.ai.variables
  const { 14: remaining, 15: occupants } = w.ai.variables
  const exit = w.shrines.find(s => s.triggerSlot === 61)
  const highlightingHut = lesson >= 2 && lesson < 6
  if (
    (tour !== 0 && !settlement) ||
    (lesson === 10 ? tour !== 2 : tour !== 0 && tour !== 1) ||
    !Number.isInteger(lesson) ||
    lesson < 0 ||
    lesson > 10 ||
    ![0, 1, 2].includes(visits) ||
    (tour === 0 && visits !== 0) ||
    (lesson !== 0 && visits !== 2) ||
    highlightingHut !== (w.tutorialHighlight === 2)
  )
    return false
  const completed = lesson >= 6
  const housed = lesson >= 7
  const returningHome = lesson >= 9
  // 1156 samples on a 32-turn schedule, before the next person visit.
  // The number of current residents can change between the read and a save.
  if (
    !Number.isInteger(occupants) ||
    occupants < 0 ||
    (lesson < 6 && occupants !== 0) ||
    (housed ? occupants < 5 : occupants >= 5) ||
    Boolean(exit) !== returningHome ||
    (lesson === 10 && exit?.uses !== 1) ||
    !validHousingTiming(w, lesson, exit) ||
    remaining !== Number(lesson < 10) ||
    spent.has(118) !== (lesson === 10)
  )
    return false
  // A new game is saveable before the first script turn. Thereafter
  // only the one-time reminder may clear the assignment restriction.
  if (
    ![0, 1].includes(reminded) ||
    !Number.isSafeInteger(builders) ||
    builders < 0 ||
    (lesson < 3 && (reminded !== 0 || builders !== 0)) ||
    Boolean(w.manaWorld.gameFlags & 4) !== (w.turn !== 0 && !reminded) ||
    !Number.isSafeInteger(huts) ||
    huts < 0 ||
    (lesson < 5 && huts !== 0) ||
    (completed
      ? huts < 3 || !Number.isInteger(occupation) || (occupation & 31) !== 30
      : occupation !== 0)
  )
    return false
  if (lesson >= 3) {
    // The query runs before the turn increment. Even with extra Huts
    // already built, each later state needs another 32-turn visit.
    const query = (deadline - 300) >>> 0
    const elapsed = w.turn - query
    if (
      elapsed <= (lesson - 3) * 32 ||
      (reminded && elapsed <= 320) ||
      !Number.isSafeInteger(plans) ||
      plans <= 0 ||
      !Number.isInteger(deadline) ||
      // The script sets the reminder to the query turn plus 300.
      ((deadline - 300) & 31) !== 30
    )
      return false
  } else if (plans !== 0 || deadline !== 0) return false
  const expected = new Set<number>()
  for (const o of objects) {
    if (o.type !== 6 || o.model !== 6 || (settlement && o.index === 45) || spent.has(o.index))
      continue
    for (const linked of tutorialLinks(o.index))
      if (linked.type === 1 || linked.type === 2) expected.add(linked.index)
  }
  return (
    pending.length === expected.size &&
    pending.every(index => expected.delete(index)) &&
    !expected.size
  )
}
