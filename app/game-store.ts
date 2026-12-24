import { routeNoticeCell } from './route-notice.ts'
import { attachMessageViewport } from './messages.ts'
import {
  checkEnvelope,
  encodeCheckpoint,
  rebuildCheckpointClearance,
  type Envelope,
} from './clearance-checkpoint-codec.ts'
import { validGuardPostSmoke } from './guard-posts.ts'
import { validTutorialTemplates } from './tutorial-obelisks.ts'
import { validSceneryProvenance } from './scenery-provenance.ts'
import { validTimberAge } from './timber.ts'
import { validBoatWork } from './live-boat-workshop.ts'
import { validTreeSubmergence } from './tree-submergence.ts'
import { validAngelPresentation } from './angel-presentation.ts'
import { validTimberMotion } from './tornado-timber.ts'
import { validTornadoAppearance } from './tornado-appearance.ts'
import { validDebrisAttachment } from './building-debris.ts'
import { applySpellTestCheat, CHEAT_SAVE_NOTICE, type SpellTestCheat } from './spell-test-cheats.ts'
import { worldEnvironment } from './world-environment.ts'
import { restoreCapacityPolicy } from './capacity-policy.ts'
import { rebuildSecondaryLists } from './secondary-effects.ts'
import { restoreSecondaryEffects } from './hut-smoke-runtime.ts'
import {
  createWorld,
  ordinaryCaptiveBlastBlocked,
  SPELLS,
  syncLandscapeObjects,
  type World,
} from './model.ts'
import { missionNumbers, missionObjectTribes, tutorialLevel } from './mission-data.ts'
import { positionDistance } from './native-math.ts'
import { nativeSpellRange } from './spell-casting.ts'
import { terrainPointHeight } from './native-terrain.ts'
import { browserPosition } from './world-coordinates.ts'
import { validVolcanoChild } from './live-volcano.ts'
import { validStoneDescent } from './reincarnation.ts'
import { validVaultDescent } from './vault.ts'
import { initializeVaultKnowledge } from './vault-appearance.ts'
import { discardInvalidResidents } from './building-resident.ts'
import { initializeVaultKnowledgeGift } from './world-effects.ts'
import { createSharedAniblResource, type PresentationBinding } from './shared-anibl.ts'

import { applyBlueSiteCommands, knownConstructionHistory } from './campaign-runtime.ts'
import { validFirstFault } from './live-fault.ts'
import { CHECKPOINT_VERSION } from './checkpoint-format.ts'
export { CHECKPOINT_VERSION } from './checkpoint-format.ts'

const CHECKPOINT_DATABASE = 'populous-new-dawn',
  CHECKPOINT_STORE = 'checkpoints',
  PROFILE_VERSION = 1
let checkpointDatabase: Promise<IDBDatabase | null> | null = null

export type CheckpointReadStatus =
  | 'idle'
  | 'pending'
  | 'read'
  | 'unavailable'
  | 'failed'
  | 'incompatible'

function checkpointPeople(unit: World['units'][number]) {
  return [
    unit.native,
    unit.flight,
    unit.entry?.person,
    unit.builder?.person,
    unit.fight?.motion,
    unit.resident?.person,
  ]
}

// Normalize current runtime ownership/presentation after cloning. Despite the
// established function name, this is not an older-save upgrader. Shipping store
// boundaries require the current envelope and scalable schema before calling it.
export function migrateCheckpoint(world: World) {
  // Presentation anchors are optional. Ignore invalid destinations in the recovery clone.
  if (routeNoticeCell(world.lastOrderCell) === undefined) delete world.lastOrderCell
  if (world.routeNotice && routeNoticeCell(world.routeNotice.cell) === undefined)
    delete world.routeNotice.cell
  restoreCapacityPolicy(world)
  applyBlueSiteCommands(world)
  discardInvalidResidents(world)
  restoreSecondaryEffects(world)
  for (const shrine of world.shrines)
    if (
      !shrine.reward &&
      shrine.kind !== 'bridgeEffect' &&
      shrine.kind !== 'erosionEffect' &&
      shrine.kind !== 'flattenEffect' &&
      shrine.kind !== 'volcanoEffect' &&
      shrine.kind !== 'linkedEffects' &&
      shrine.kind !== 'boat' &&
      shrine.kind !== 'inert' &&
      !(shrine.kind === 'angel' && shrine.angelTarget)
    )
      shrine.reward = shrine.kind === 'vault' ? 'camp' : shrine.kind
  for (const unit of world.units)
    for (const person of checkpointPeople(unit))
      if (person?.class === 1 && person.model >= 1 && person.model <= 7)
        person.flags3 = (person.flags3 | 0x40000) >>> 0
  syncLandscapeObjects(world)
  for (const shrine of world.shrines) initializeVaultKnowledge(shrine, world.outcome.level)
  for (const gift of world.gifts) initializeVaultKnowledgeGift(world, gift)
  // Normalization must not orphan authoritative current-format pool ownership.
  restoreCapacityPolicy(world)
  return world
}

// A type-1 task can own a live selection across Save. Never restore that
// task without the search and construction history its dispatch depends on.
function validMatakTimber(world: World) {
  if (world.outcome.level !== 9) return true
  const ai = world.campaignAIs[2],
    search = ai?.timberSearch
  if (!ai || !search || !knownConstructionHistory(world, ai)) return false
  const { inner, outer, center } = search
  return (
    Number.isInteger(inner) &&
    inner >= 0 &&
    inner <= 255 &&
    Number.isInteger(outer) &&
    outer >= 0 &&
    outer <= 255 &&
    Number.isInteger(center) &&
    center >= 0 &&
    center <= 65535
  )
}

// The only live Tutorial state 38 owner is the Blue Shaman on foot.
// Before the first visit the saved destination still belongs to the old
// action. After that it must agree with the captured spell target.
function validTutorialSpellApproach(w: World) {
  for (const u of w.units) {
    const p = u.native
    if (p?.state !== 38) continue
    if (
      u.team !== 'blue' ||
      u.kind !== 'shaman' ||
      p.model !== 7 ||
      p.class !== 1 ||
      p.id !== u.id ||
      p.tribe !== 0 ||
      p.vehicle ||
      u.inside !== null ||
      u.casting ||
      p.flags2 & 0x100000 ||
      ![2, 3, 0x82, 0x83].includes(p.animationMode) ||
      ((p.animationMode & 127) === 2 && w.manaWorld.gameFlags & 32) ||
      ![p.goalX, p.goalY].every(value => Number.isInteger(value) && value >= 0 && value <= 65535) ||
      !Number.isInteger(p.counter) ||
      p.counter < 0 ||
      p.counter > 255
    )
      return false
    const auto = !!(p.animationMode & 128)
    const entering = !!(p.flags2 & 0x40000000)
    if (
      (p.substate !== 0 || !entering) &&
      (p.goalX !== p.destinationX || p.goalY !== p.destinationY)
    )
      return false
    if (p.substate === 0) {
      if (p.timer !== 0) return false
    } else if (p.substate === 2 && !entering) {
      if (
        !auto ||
        !Number.isInteger(p.timer) ||
        p.timer < 1 ||
        p.timer > 7 ||
        ((p.counter + p.timer) & 3) !== 0
      )
        return false
    } else {
      if (!entering || p.timer !== 0 || p.counter & 3 || ![1, 2].includes(p.substate)) return false
      // Only a successful fourth-phase sample can authorize allocation.
      if (p.substate === 2) {
        // Live range uses the ground at the caster. A saved person height
        // must never extend it. Read the stored land without syncing it.
        const position = browserPosition(p)
        if (position.x !== u.x || position.z !== u.z) return false
        const range = nativeSpellRange(
          w.manaWorld.gameFlags,
          w.castingTribes[0].flags,
          { height: terrainPointHeight(w.land, p), flags2: 0, building: null },
          p.animationMode & 127
        )
        if (!auto || positionDistance(p, { x: p.goalX, y: p.goalY }) > range) return false
      }
    }
  }
  return true
}

function validCampaignDefeats(world: World) {
  const { level, campaignTribes, defeatedCounts } = world.outcome
  if (
    !Number.isInteger(level) ||
    !Array.isArray(defeatedCounts) ||
    defeatedCounts.length !== 4 ||
    !Array.isArray(world.manaTribes) ||
    world.manaTribes.length !== 4
  )
    return false
  const owners = missionObjectTribes(level)
  if (!owners.has(world.manaWorld.playerTribe) || campaignTribes !== Math.max(...owners) + 1)
    return false
  const campaign = !(world.land.landFlags & 8)
  let defeated = 0
  for (let id = 0; id < campaignTribes; id++) {
    const timer = world.manaTribes[id]?.defeatTimer
    // Older saves can have a pending or already credited empty slot.
    if (!owners.has(id)) {
      if (timer !== 97) return false
      continue
    }
    if (timer === 0) continue
    // First possible defeat is turn 32. Later polls add 16 up to 97.
    if (
      !Number.isInteger(timer) ||
      timer < 1 ||
      timer > 97 ||
      timer % 16 !== 1 ||
      !Number.isSafeInteger(world.turn) ||
      world.turn < 31 + timer
    )
      return false
    // 00418e30 updates timers in both branches but credits only campaign play.
    if (!campaign) continue
    if (id === world.manaWorld.playerTribe) {
      if (world.status !== 'lost' || !(world.land.landFlags & 0x4000000)) return false
    } else defeated++
  }
  if (campaign && defeated === owners.size - 1 && world.status === 'playing') return false
  return [0, 1, 2, 3].every(
    id => defeatedCounts[id] === (id === world.manaWorld.playerTribe ? defeated : 0)
  )
}

function validOpeningCommands(world: World) {
  // Load consumes pending 1193 on a clone. Verify its queue and destination
  // before making the checkpoint available in either menu.
  if (
    !Array.isArray(world.campaignAIs) ||
    !Array.isArray(world.castingTribes) ||
    !Number.isInteger(world.castingTribes[0]?.flags)
  )
    return false
  for (const ai of world.campaignAIs) {
    if (ai === null) continue
    if (!Array.isArray(ai?.pendingCommands)) return false
    for (const command of ai.pendingCommands) {
      if (!Number.isInteger(command?.opcode) || !Array.isArray(command.args)) return false
      if (command.opcode === 1193 && command.args.length !== 0) return false
    }
  }
  return true
}

function requireCurrentCheckpoint(world: World) {
  if (world.capacityPolicy?.version !== 1 || world.capacityPolicy.mode !== 'scalable')
    throw new RangeError('Checkpoint is incompatible with this development version')
  restoreCapacityPolicy(world)
  // Persisted checkpoints cannot disagree between first-match building lookup
  // and footprint reconciliation. Internal normalization still supports first-match rosters.
  const buildingIds = new Set<number>()
  for (const { id } of world.buildings) {
    if (buildingIds.has(id)) throw new RangeError('Duplicate scalable checkpoint building ID')
    buildingIds.add(id)
  }
  if (
    (world.giftStocks !== undefined &&
      (world.giftStocks === null ||
        Object.getPrototypeOf(world.giftStocks) !== Object.prototype ||
        !Object.entries(world.giftStocks).every(
          ([spell, count]) =>
            SPELLS.some(spec => spec.id === spell) &&
            Number.isInteger(count) &&
            count >= 0 &&
            count <= 15
        ))) ||
    !world.units.every(
      ({ directWait: wait }) =>
        wait === undefined ||
        (wait !== null &&
          typeof wait === 'object' &&
          Object.getPrototypeOf(wait) === Object.prototype &&
          Number.isSafeInteger(wait.target) &&
          wait.target > 0 &&
          Number.isInteger(wait.turn) &&
          wait.turn >= 0 &&
          wait.turn <= 0xffffffff &&
          Number.isInteger(wait.frame) &&
          wait.frame >= 0 &&
          wait.frame < 4)
    ) ||
    !validBoatWork(world) ||
    !world.fights.every(
      ({ markerCounter }) =>
        markerCounter === undefined ||
        (Number.isInteger(markerCounter) && markerCounter >= 0 && markerCounter <= 255)
    ) ||
    !validVaultDescent(world) ||
    !validSceneryProvenance(world) ||
    !validTutorialTemplates(world) ||
    (world.outcome.level === tutorialLevel && !validTutorialSpellApproach(world)) ||
    !world.trees.every(validTimberAge) ||
    !world.trees.every(validTreeSubmergence) ||
    !(world.objectCells.heads instanceof Float64Array) ||
    !Array.isArray(world.secondaryEffects?.slots) ||
    !world.secondaryEffects.slots.every(validGuardPostSmoke) ||
    !world.trees.every(validTimberMotion) ||
    !Array.isArray(world.guardPostChain) ||
    world.guardPostChain.length !== 4 ||
    ![0, 1, 2, 3].every(index => {
      if (!Object.hasOwn(world.guardPostChain, index)) return false
      const n = world.guardPostChain[index]
      return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 255
    }) ||
    !world.worshipAcquisition ||
    !(
      world.spyDiscovery === null ||
      (typeof world.spyDiscovery === 'object' && Number.isInteger(world.spyDiscovery?.id))
    ) ||
    // Spell-panel focus memory (#1008): no defaulting for saves that predate it.
    !world.manaTribes.every(
      t => Number.isInteger(t.chargeFocusMask) && Number.isInteger(t.chargeFocusModel)
    ) ||
    !validOpeningCommands(world) ||
    (world.orderAnnouncementSerial !== undefined &&
      (!Number.isSafeInteger(world.orderAnnouncementSerial) ||
        world.orderAnnouncementSerial < 1 ||
        typeof world.message !== 'string' ||
        !Number.isFinite(world.messageUntil))) ||
    !validMatakTimber(world) ||
    !Array.isArray(world.vehicles) ||
    !Array.isArray(world.levelStart) ||
    !validStoneDescent(world) ||
    !Array.isArray(world.spellScans) ||
    !Array.isArray(world.respawns) ||
    !Array.isArray(world.respawnPoints) ||
    !validCampaignDefeats(world) ||
    !validFirstFault(world) ||
    (world.status !== 'playing' && world.status !== 'won' && world.status !== 'lost') ||
    world.effects.some(
      effect =>
        !validVolcanoChild(effect) ||
        (effect.tornado && !effect.tornado.particles.every(validTornadoAppearance)) ||
        (effect.debris && !validDebrisAttachment(effect.debris)) ||
        (effect.angel &&
          'presentation' in effect.angel &&
          !validAngelPresentation(effect.angel.presentation))
    )
  )
    throw new RangeError('Checkpoint is incompatible with this development version')
}

function openCheckpointDatabase() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  if (checkpointDatabase) return checkpointDatabase
  const pending = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(CHECKPOINT_DATABASE, 1)
    request.addEventListener('upgradeneeded', () =>
      request.result.createObjectStore(CHECKPOINT_STORE)
    )
    request.addEventListener('success', () => {
      const database = request.result
      // Abnormal browser closure makes this connection unusable for later saves.
      database.addEventListener('close', () => {
        if (checkpointDatabase === pending) checkpointDatabase = null
      })
      resolve(database)
    })
    request.addEventListener('error', () => reject(request.error))
  })
  checkpointDatabase = pending
  // A transient open failure must not disable persistence for the whole session.
  // Keep the original rejection for callers and only release this attempt's cache.
  void pending.catch(() => {
    if (checkpointDatabase === pending) checkpointDatabase = null
  })
  return pending
}

async function readStoredState(mode: 'legacy' | 'envelope' = 'legacy') {
  const database = await openCheckpointDatabase()
  if (!database) return null
  return new Promise<{ checkpoint: unknown; completed: number[]; incompatible: boolean }>(
    (resolve, reject) => {
      const transaction = database.transaction(CHECKPOINT_STORE),
        store = transaction.objectStore(CHECKPOINT_STORE),
        checkpointRequest = store.get('latest'),
        profileRequest = store.get('profile')
      transaction.addEventListener('complete', () => {
        const saved = checkpointRequest.result as { version?: number; world?: World } | undefined,
          profile = profileRequest.result as { version?: number; completed?: unknown } | undefined
        const compatibleLegacy =
          saved?.version === CHECKPOINT_VERSION &&
          saved?.world?.capacityPolicy?.version === 1 &&
          saved.world.capacityPolicy.mode === 'scalable'
        resolve({
          checkpoint: mode === 'envelope' ? saved : compatibleLegacy ? saved.world : null,
          incompatible: mode === 'legacy' && saved !== undefined && !compatibleLegacy,
          completed:
            profile?.version === PROFILE_VERSION && Array.isArray(profile.completed)
              ? profile.completed.filter(
                  (mission): mission is number =>
                    Number.isInteger(mission) && missionNumbers.some(number => number === mission)
                )
              : [],
        })
      })
      const fail = () => reject(transaction.error)
      transaction.addEventListener('error', fail)
      transaction.addEventListener('abort', fail)
    }
  )
}

async function writeStoredValue(key: 'latest', value: unknown) {
  const database = await openCheckpointDatabase()
  if (!database) return false
  return new Promise<boolean>((resolve, reject) => {
    const transaction = database.transaction(CHECKPOINT_STORE, 'readwrite')
    transaction.objectStore(CHECKPOINT_STORE).put(value, key)
    transaction.addEventListener('complete', () => resolve(true))
    const fail = () => reject(transaction.error)
    transaction.addEventListener('error', fail)
    transaction.addEventListener('abort', fail)
  })
}

async function writeCompletedMissions(completed: number[]) {
  const database = await openCheckpointDatabase()
  if (!database) return false
  return new Promise<boolean>((resolve, reject) => {
    const transaction = database.transaction(CHECKPOINT_STORE, 'readwrite'),
      store = transaction.objectStore(CHECKPOINT_STORE),
      request = store.get('profile')
    let written = false
    request.addEventListener('success', () => {
      const saved = request.result
      // Preserve unknown or damaged records for recovery instead of overwriting
      // them with this session's incomplete view of campaign progress.
      if (
        saved !== undefined &&
        (saved === null ||
          typeof saved !== 'object' ||
          Array.isArray(saved) ||
          saved.version !== PROFILE_VERSION ||
          !Array.isArray(saved.completed) ||
          !Array.from(saved.completed).every(
            (mission: unknown) =>
              Number.isInteger(mission) && missionNumbers.some(number => number === mission)
          ))
      )
        return
      // Read and merge in the same active transaction so another tab's completed
      // missions cannot be replaced by a stale in-memory snapshot.
      store.put(
        {
          ...saved,
          version: PROFILE_VERSION,
          completed: [...new Set<number>([...(saved?.completed ?? []), ...completed])].sort(
            (a, b) => a - b
          ),
        },
        'profile'
      )
      written = true
    })
    transaction.addEventListener('complete', () => resolve(written))
    const fail = () => reject(transaction.error)
    transaction.addEventListener('error', fail)
    transaction.addEventListener('abort', fail)
  })
}

// The simulation owns its mutable world. React subscribes to published revisions
// instead of treating that world as immutable component state.
export function createGameStore(
  io = { read: () => readStoredState('envelope'), write: writeStoredValue },
  viewportHeight?: () => number
) {
  let cheatsUsed = false
  let checkpointReadStatus: CheckpointReadStatus = 'idle'
  let checkpointRestore: Promise<boolean> | null = null
  let committedCheckpointRevision = 0
  const startWorld = (mission: number) => createWorld(mission, 'scalable', viewportHeight)
  let world = startWorld(1),
    checkpoint: Envelope | null = null,
    observedCompletion = world.outcome.completedLevel,
    revision = 0
  const presentation = createSharedAniblResource()
  presentation.transition(worldEnvironment(world).landscape)
  let presentationToken: symbol | null = null
  const completedMissions = new Set<number>()
  const listeners = new Set<() => void>()
  const update = () => {
    if (world.outcome.completedLevel !== observedCompletion) {
      observedCompletion = world.outcome.completedLevel
      const mission = observedCompletion === null ? null : observedCompletion + 1
      if (
        !cheatsUsed &&
        mission !== null &&
        missionNumbers.some(number => number === mission) &&
        !completedMissions.has(mission)
      ) {
        completedMissions.add(mission)
        void writeCompletedMissions([...completedMissions]).catch(() => {})
      }
    }
    revision++
    for (const listener of listeners) listener()
  }
  const replaceWorld = (next: World, retainResource = false) => {
    // Preparation has already succeeded. Commit both owners before publication;
    // old Scene callbacks lose authority even when Restart retains the resource.
    presentation.transition(worldEnvironment(next).landscape, retainResource)
    world = next
    cheatsUsed = false
    presentationToken = null
    observedCompletion = world.outcome.completedLevel
    update()
  }
  return {
    getWorld: () => world,
    hasUsedCheats: () => cheatsUsed,
    applySpellTestCheat: (action: SpellTestCheat) => {
      if (!applySpellTestCheat(world, action)) return false
      cheatsUsed = true
      update()
      return true
    },
    getPresentationSnapshot: presentation.snapshot,
    bindPresentation: (boundWorld: World): PresentationBinding => {
      const token = Symbol()
      let released = false
      if (boundWorld === world) presentationToken = token
      const isCurrent = () => !released && presentationToken === token && boundWorld === world
      return {
        isCurrent,
        snapshot: () => (isCurrent() ? presentation.snapshot() : null),
        advance: () => {
          if (isCurrent()) presentation.advance()
        },
        release: () => {
          released = true
          if (presentationToken === token) presentationToken = null
        },
      }
    },
    getSnapshot: () => revision,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    update,
    change: (action: (world: World) => void) => {
      action(world)
      update()
    },
    hasCheckpoint: () => !!checkpoint,
    getCheckpointReadStatus: () => checkpointReadStatus,
    getCompletedMissions: () => [...completedMissions].sort((a, b) => a - b),
    restoreCheckpoint: () => {
      if (checkpointRestore) return checkpointRestore
      checkpointReadStatus = 'pending'
      const readRevision = committedCheckpointRevision
      checkpointRestore = (async () => {
        try {
          const saved = await io.read()
          if (saved) {
            if (!checkpoint && saved.checkpoint !== undefined) {
              try {
                const envelope = structuredClone(checkEnvelope(saved.checkpoint))
                requireCurrentCheckpoint(envelope.world)
                checkpoint = envelope
              } catch {
                saved.incompatible = true
                // Invalid saves do not suppress the independent campaign profile.
              }
            }
            for (const mission of saved.completed) completedMissions.add(mission)
          }
          // A successful explicit Save supersedes any older storage-read snapshot.
          if (readRevision === committedCheckpointRevision)
            checkpointReadStatus = saved
              ? saved.incompatible
                ? 'incompatible'
                : 'read'
              : 'unavailable'
        } catch {
          // Browser storage is optional; retain any in-session checkpoint.
          if (readRevision === committedCheckpointRevision) checkpointReadStatus = 'failed'
        } finally {
          checkpointRestore = null
          update()
        }
        return !!checkpoint
      })()
      update()
      return checkpointRestore
    },
    saveCheckpoint: async (paused = world.paused) => {
      if (cheatsUsed) throw new Error(CHEAT_SAVE_NOTICE)
      // Validate on a detached snapshot before touching live lists. For valid
      // saves, preserve synchronous publication of the normalized live world.
      requireCurrentCheckpoint(encodeCheckpoint(world).world)
      requireCurrentCheckpoint(world)
      rebuildSecondaryLists(world.secondaryEffects)
      const snapshot = encodeCheckpoint(world)
      snapshot.world.paused = paused
      checkpoint = snapshot
      update()
      try {
        const written = await io.write('latest', structuredClone(snapshot))
        if (written) {
          committedCheckpointRevision++
          checkpointReadStatus = 'read'
          update()
        }
        return written
      } catch {
        return false
      }
    },
    loadCheckpoint: () => {
      if (!checkpoint) return false
      const copy = structuredClone(checkEnvelope(checkpoint))
      requireCurrentCheckpoint(copy.world)
      const next = migrateCheckpoint(copy.world)
      if (next.mode === 'blast' && ordinaryCaptiveBlastBlocked(next, next.mode)) next.mode = null
      rebuildCheckpointClearance(next, copy)
      attachMessageViewport(next.messages, viewportHeight)
      replaceWorld(next)
      return true
    },
    // The store publishes an exact checkpoint first. Only the player-facing
    // Load action resumes play and discards the active selection.
    resumeLoadedCheckpoint: () => {
      world.paused = false
      // 00443260 clears both selection bits on successful Load. Number groups
      // and the previous selection survive, unlike an explicit deselect order.
      world.selected = []
      for (const unit of world.units)
        for (const person of checkpointPeople(unit))
          if (person) {
            person.flags3 = (person.flags3 & ~128) >>> 0
            if ('selectionFlags' in person) person.selectionFlags &= ~128
          }
      update()
    },
    restart: () => {
      const retainResource = !(world.land.landFlags & 8)
      replaceWorld(startWorld(world.outcome.level), retainResource)
    },
    startMission: (mission: number) => {
      replaceWorld(startWorld(mission))
    },
  }
}
