import { missionData, tutorialLevel } from './mission-data.ts'
import {
  preacherTrigger,
  tutorialLessons,
  tutorialLinks,
  tutorialHead,
} from './tutorial-obelisks.ts'
import { stepClearanceLifecycle } from './removable-clearance.ts'
import { shrineRiseOffset } from './stone-head-rise.ts'
import { requestAngelStrikePresentation } from './angel-presentation.ts'
import { processSpyDiscovery } from './live-spy-discovery.ts'
import { grantLinkedBoatReward } from './vehicle-reward.ts'
import {
  assignVehicleAllocationCounter,
  deferVehicleOrdinaryVisit,
  finishVehicleOrdinaryVisits,
} from './vehicle-allocation.ts'
import { residentPerson } from './building-resident.ts'
import { createReincarnationWave, stepReincarnationWave } from './reincarnation-wave-runtime.ts'
import { REINCARNATION_HINT_STRING_ID } from './messages.ts'
import { reconcileWorldHutSmoke, stepSecondaryEffects } from './hut-smoke-runtime.ts'
import {
  levelStartOwnsShaman,
  lowerReincarnationStone,
  stepLevelStarts,
  stepLevelStartConversion,
} from './level-start-runtime.ts'
import { setShamanDeathPhase } from './shaman-death-vfx.ts'
import { setFollowerCorpsePhase } from './follower-corpse-animation.ts'
import { syncStoneHeadPresentation } from './stone-head-animation.ts'
import {
  changedBuildingGround,
  damageDisasterBuilding,
  debrisModels,
  evacuateBuilding,
  stepBuildingGroundResponse,
  stepBurningBuilding,
  stepDamagedBuilding,
} from './building-runtime.ts'
import {
  finishQueuedConstruction,
  constructionWorkers,
  dispatchConstructionCrew,
  timberCell,
  invalidateBuildingTimberSearch,
  footprint,
  footprintPoints,
  groundBuilding,
  buildingContainsPoint,
  buildingBlocksStep,
  rotateBuildingPlan,
  prepareBuildingSite,
  addBuilding,
} from './construction-runtime.ts'
import {
  atBuildingEntrance,
  completeBuildingConstruction,
  directTimberDestination,
  entranceWood,
  findHutUpgradeWood,
  harvestAssignedTree,
  haulBuildingWood,
  needsDirectTimber,
  processBuilderWork,
  stepLiveTimberSearches,
  stepQueuedTreeOrder,
} from './live-construction-runtime.ts'
import {
  headAt,
  campaignInternal,
  campaignPersonCount,
  campaignPeopleInMarker,
  campaignAttackTarget,
  forceHead,
  campaignPosition,
  campaignTribe,
  cleanupDefeatedTribe,
  withCampaignTribe,
  rebuildConstructionBuildings,
} from './campaign-runtime.ts'
import { visitFault } from './live-fault.ts'
import { campaignRules, stepForcedCampaignAttack } from './campaign-command-runtime.ts'
import {
  computerSelectionWorld,
  computerTrainingBuilding,
  refreshTribeTerritory,
  stepMission12Housing,
  stepComputerSpells,
  stepComputerTasks,
} from './computer-runtime.ts'
import {
  builderActivity,
  unitAnimationSource,
  selectionBuilding,
  removeMissingSelectedPeople,
  canOrder,
} from './selection-runtime.ts'
import {
  applyHypnotise,
  emitBlastWave,
  igniteLightningScenery,
  invisibilityFollowers,
  processProjectiles,
  restoreDeadHypnotisedUnit,
  shieldFollowers,
  stepGhostArmy,
  stepLiveBlastWave,
  stepLiveConvertWild,
  stepLiveSwamp,
  stepSwarm,
  stepTeleport,
  stepUnitHypnotise,
  stepUnitInvisibility,
  stepUnitBloodlust,
  stepUnitShields,
  unitInvisibleToPlayer,
} from './spell-effects-runtime.ts'
import { meleeDamage, joinBattle, cleanBattles, processOwnedBattles } from './combat-runtime.ts'
import { clearRetiredPersonOrders, release, releaseTasks } from './world-tasks.ts'
import {
  sound,
  effect,
  animateEffectSprite,
  createGift,
  createAngel,
  shotVisual,
  moveVisual,
  emitGroundSpark,
  stepDebrisEffect,
  createFire,
  depleteTree,
  stepScenery,
  registerTerrainLight,
  refreshTerrainLights,
  requestTutorial,
} from './world-effects.ts'
import { stepAngel } from './angel.ts'
import { damagePerson } from './person-update.ts'
import { buildingObject, buildingPose, buildingShapeCells } from './building-shapes.ts'
import {
  nativePosition,
  refreshTerrainSurface,
  nativeCellIndex,
  terrainTextures,
  notifyHeightChanges,
  syncNativeTerrain,
  buildingStage,
  syncLandscapeObjects,
  originalLand,
  makeTerrain,
  supportsFollower,
} from './world-terrain-runtime.ts'
import {
  worldPoint,
  distance,
  nativeStep3D,
  browserPosition,
  nativeTerrainHeight,
  terrainCross,
  height,
  surface,
  nativeCellPoint,
  wrappedPlanarDelta,
  wrappedDistance,
} from './world-coordinates.ts'
import { short } from './native-math.ts'
import {
  housing,
  population,
  populationLimit,
  breedingWork,
  trainingCost,
  addUnit,
} from './world-state.ts'
import {
  isShaman,
  TURNS_PER_SECOND,
  SPELLS,
  BUILDINGS,
  SIZE,
  GRID,
  PLANET_RADIUS,
  unitSpeed,
  maxHp,
  buildingHp,
  ROUTE_FAILURE_TEXT,
} from './world-rules.ts'
import { TRIBE_TEAMS, teamForTribe, tribeForTeam } from './world-types.ts'
import type {
  Team,
  BuildingKind,
  Spell,
  Point,
  Fight,
  NativePoint,
  Vehicle,
  Projectile,
  Battle,
  Unit,
  Building,
  Shrine,
  Tree,
  SoundEvent,
  Effect,
  World,
} from './world-types.ts'
import { selectHudPeople, type HudSelectionMode } from './hud-selection.ts'
import { worshipHeadPose } from './live-worship.ts'
import { recordWorshipPanelActivity } from './worship-panel-activity.ts'
import { requestVaultPanel } from './training-panel-requests.ts'
import {
  cancelLiveOrder,
  stepLiveConversionVictim,
  stepLiveMovement,
  stepLivePreaching,
  stepLiveMarchingFormations,
  type LiveFormation,
} from './live-movement.ts'
import { cancelLiveResting, stepLiveResting } from './live-resting.ts'
import { createFootprints, type Footprints } from './footprints.ts'
import {
  joinMeleeGroup,
  cleanFightRoster,
  releaseFightRoster,
  fightCenter,
  type MeleeGroup,
  type FightParticipant,
} from './melee-groups.ts'
import { announceCombatMarches, type CombatMarch } from './combat-order-search.ts'
import {
  stepLiveBuildingAttack,
  stepLiveAboardPersonAttack,
  cancelLiveBuildingAttack,
  startLiveCombatResponse,
} from './live-building-combat.ts'
import { nativePersonModel, nativePersonTribe } from './live-combat.ts'
import {
  directFirewarriorReady,
  firewarriorRange,
  launchFirewarrior,
  stepFirewarriorShots,
} from './firewarrior.ts'
import {
  buildingDoor,
  entrance,
  findPath,
  joinTutorialPlan,
  route,
  stepTutorialSpellApproach,
  tell,
} from './live-command.ts'
import { pursuitDestinationChanged } from './person-routes.ts'
import { stepAttackReservation, type AttackReservation } from './combat-targets.ts'
import { currentPersonOrder, emptyPersonOrder, type OrderPool } from './person-orders.ts'
import {
  clickPersonSelection,
  markPersonSelected,
  selectedPersonVoice,
  selectedGroupVoices,
  canDragPerson,
  personInCompletedTower,
} from './person-selection.ts'
import {
  dragCommandCorners,
  dragCellBounds,
  inDragCells,
  unwrapDragCorners,
  inDragSelection,
} from './drag-selection.ts'
import { relocateFight } from './melee-placement.ts'
import { chooseMeleeAttack, meleeDuration, type MeleeAttack } from './melee.ts'
import { stepPersonFireTrail } from './person-panic.ts'
import { BuilderTask } from './building-workers.ts'
import { supportedFetchSlide } from './building-fetch-slide.ts'
import { stepBuildingWork, stepBuildingDeparture, stepBuildingApproach } from './building-work.ts'
import { stepBuildingFetch } from './building-fetch.ts'
import { stepBuildingLevel } from './building-preparation.ts'
import {
  faceTribe,
  personAnimationObject,
  recoverPersonMovement,
  stateAfterTransportRest,
  setPersonAnimationRow,
  stopPersonMovement,
} from './person-state.ts'
import {
  stepBuildingScenery,
  stepBuildingPeople,
  SceneryPhase,
  type ClearingPerson,
} from './building-clearing.ts'
import { restingCellAvailable } from './resting-slots.ts'
import { buildingCellValid } from './building-validity.ts'
import { notifyTerrainObjects } from './terrain-notifications.ts'
import { turnPerson } from './person-motion.ts'
import { addTerrainLight, updateTerrainLights, type TerrainLights } from './terrain-light.ts'
import { stepHutUpgrade, looseWoodInCell } from './hut-upgrade.ts'
import {
  startTimberHarvest,
  stepTimberHarvest,
  timberTransfer,
  dropCarriedTimber,
  reserveTimber,
  releaseTimberReservation,
} from './timber.ts'
import { createIndexedSearch } from './indexed-search.ts'
import {
  createTimberSearches,
  findTimber,
  invalidateTimberSearch,
  invalidateTimberRoutes,
  looseTimberInCell,
  orderedTimberCells,
  refreshTimberSearch,
  stepTimberSearches,
  type TimberSearchWorld,
} from './timber-search.ts'
import { reincarnationStones, reincarnationTurns, stepReincarnation } from './reincarnation.ts'
import { stepHutBirth, hutBirthPoints, hutRecruitmentDue } from './hut-birth.ts'
import { personStepCollision } from './person-collision.ts'
import { setAnimationObject, type AnimatedUnit } from './animation.ts'
import { createSpellTrail, stepSpellTrail, type SpellTrail } from './spell-trails.ts'
import { createBuildingSmoke, stepBuildingSmoke, type BuildingSmoke } from './building-smoke.ts'
import { collapseBuildingFaces } from './building-debris.ts'
import modelAssets from './original-models.json' with { type: 'json' }
import type { NativeModel } from './model-faces.ts'
import { stepLightning, type Lightning } from './lightning.ts'
import { createLandBridge, stepLandBridge, type LandBridge } from './land-bridge.ts'
import { createFlatten, stepFlatten, type Flatten } from './flatten.ts'
import { createErosion, stepErosion, type Erosion } from './erosion.ts'
import { createFirestorm, stepFirestorm, type Firestorm } from './firestorm.ts'
import { createEarthquake, stepEarthquake, type Earthquake } from './earthquake.ts'
import { advanceVolcanoChild, emitVolcanoChild } from './live-volcano.ts'
import { createVolcano, stepVolcano, type Volcano } from './volcano.ts'
import { stepLiveTornado, stepLiveTornadoPerson, stepTornadoTimber } from './tornado-runtime.ts'
import {
  probeLivePathCost,
  clearLivePath,
  replanLivePath,
  stepLiveRoute,
  removeDeadLiveRoutes,
} from './live-pathfinding.ts'
import {
  collisionWorld,
  enterLiveCombat,
  stepLiveFallingRest,
  stepLivePhysics,
  stepLiveCasting,
  stepLivePersonHealth,
  stepLiveEncounter,
  createLivePerson,
  createMeleePerson,
  setLivePersonAnimation,
  initializeLiveCelebration,
  initializeLivePanic,
  strikeLiveLightning,
  stepLiveElectrocution,
  cancelBuildingEntry,
  leaveLiveBuilding,
  beginLivePersonPass,
  stepLivePerson,
  stepLiveWildShore,
  stepOwnedLiveImpulse,
  resumeLiveSeatedFlight,
  registerLivePerson,
  changeLivePersonState,
  disturbLiveVolcanoPerson,
  startMeleeKnockback,
  approachLiveMelee,
  stepLiveMeleeMotion,
  syncLivePersonCells,
  type LivePerson,
  type WildShoreVisits,
} from './live-people.ts'
import { removeObjectFromCell, objectsInCell, type ObjectCells } from './object-cells.ts'
import {
  stepBuildingEntry,
  isDismantling,
  buildingAdmission,
  stepLiveTraining,
  type BuildingEntry,
  type BuildingAdmission,
} from './live-building-entry.ts'
import { stepBuildingEntryClocks } from './training.ts'
import { boatDriver, boatTimberCost, stepBoatWorkpiece } from './live-boat-workshop.ts'
import {
  boardLiveVehicle,
  removeMissingVehiclePassengers,
  stepLiveVehicles,
  beginLiveVehiclePass,
  syncLiveVehiclePassengers,
} from './live-vehicles.ts'
import {
  createMotionRoutes,
  ageFailedRoutes,
  setDirectPersonDestination,
  releasePersonRoute,
  type MotionRoutes,
} from './person-routes.ts'
import {
  nativeAngle,
  nativeStep,
  random,
  positionDistance,
  nativeTerrainCross,
} from './native-math.ts'
import {
  queueTerrain,
  processTerrain,
  updateWalkMasks,
  terrainPointHeight,
  type NativeTerrain,
} from './native-terrain.ts'
import { markBuildingTerritory, type Territory } from './territory.ts'
import {
  processTribes,
  processOutcome,
  stepOutcome,
  type TribeTurnState,
  type OutcomeWorld,
} from './tribe-turns.ts'
import {
  buildingModel,
  buildingFootprintCells,
  buildingFootprintTiles,
  type BuildingShapePose,
  buildingOutsidePoint,
  buildingInsidePoint,
  buildingPosition,
  buildingGradeVertices,
  buildingPlanHeight,
  levelBuildingGround,
  buildingSmokePoint,
  buildingRepairArea,
} from './building-shapes.ts'
import { nativeTrainingCost } from './building-occupants.ts'
import {
  stepBuildingTerrain,
  stepTerrainCollapse,
  type BuildingTerrain,
} from './building-terrain.ts'
import { stepSinkingBuilding, type SinkingBuilding } from './building-sinking.ts'
import {
  advanceCollapse,
  stepBuildingShake,
  processBuildingDamage,
  ensureBuildingDamage,
  stepBuildingBurn,
  type BuildingBurn,
  changeBuildingWork,
  buildingWorkStage,
  type DamageBuilding,
  type BuildingPlan,
} from './building-damage.ts'
import {
  distributeMana,
  generateFollowerMana,
  liveManaOrders,
  manaPeople,
  type ManaWorld,
  type ManaTribe,
} from './mana.ts'
import { createTribeCasting, stepComputerCastCooldown, type TribeCasting } from './spell-casting.ts'
import { type SpellTargetScan } from './computer-spells.ts'
import {
  requestAttack,
  requestMarkerTask,
  requestShamanGuard,
  requestTraining,
  creditAttackTask,
} from './computer.ts'
import { availableTrainingPeople } from './computer-selection.ts'
import { createFlyby, flybyCommand, type Flyby } from './flyby.ts'
import {
  stepWorship,
  stepWorshipHead,
  countWorshippers,
  shamanOnlyWorshipWork,
  worshipProgress,
  type WorshipState,
} from './worship.ts'
import type { ModelMorph } from './morph.ts'
import {
  processVaultTask,
  stepVaultDescent,
  stepVaultWork,
  stepVaultTask,
  vaultWorkEligible,
  type VaultTask,
} from './vault.ts'
import rules from './original-rules.json' with { type: 'json' }
import { unitKindFromModel, type UnitKind } from './unit-kinds.ts'
import { refreshSpyTowerMarkers } from './spy-tower-markers.ts'
import { stepArmageddon } from './armageddon.ts'
import { requestCameraShake } from './camera-shake.ts'

// M7's Vault has one authored link: row 2 -> row 1, kind 11 subtype 1.
function isInvisibilityKnowledge(w: World, head: number | undefined, reward: string) {
  if (
    w.outcome.level !== 7 ||
    head !== 2 ||
    reward !== 'invisibility' ||
    !w.giftStocks ||
    w.manaWorld.playerTribe !== 0 ||
    w.manaTribes[0].playerType !== 2 ||
    w.manaTribes[0].spellOwner !== 0 ||
    (w.manaWorld.gameFlags & 0x120) !== 0
  )
    return false
  const { objects } = missionData(7).level,
    trigger = objects.find(o => o.index === head),
    grant = objects.find(o => o.index === 1),
    settings = trigger?.settings,
    descriptor = grant?.settings
  return (
    trigger?.type === 6 &&
    trigger.model === 6 &&
    settings?.[0] === 4 &&
    (settings[6] | (settings[7] << 8)) === 2 &&
    !settings.slice(8, 26).some(Boolean) &&
    grant?.type === 6 &&
    grant.model === 2 &&
    descriptor?.[0] === 11 &&
    descriptor[1] === 6 &&
    descriptor[2] === 1 &&
    descriptor[3] === 1
  )
}

export interface TurnObserver {
  beforeTurn?: () => void
  afterTurn?: () => void
}
export function tick(w: World, dt: number, observer?: TurnObserver, metrics?: { steps: number }) {
  if (w.paused) return
  if (!Number.isFinite(dt) || dt < 0)
    throw new RangeError('Simulation delta must be finite and nonnegative')
  w.pendingTime += dt
  // 0x4a5590 / 0x4ec6f0 keep processing after the land victory/loss bits are set.
  // The result is presentation state, not a simulation pause.
  while (w.pendingTime + 1e-9 >= 1 / TURNS_PER_SECOND) {
    w.pendingTime = Math.max(0, w.pendingTime - 1 / TURNS_PER_SECOND)
    if (w.pendingTime < 1e-9) w.pendingTime = 0
    observer?.beforeTurn?.()
    stepTurn(w, metrics)
    observer?.afterTurn?.()
  }
}
// 004fb270 clones in link order on completion or a forced visit. A model-9
// decoration is represented by its paired head mesh in the browser.
function releaseTutorialLinks(
  w: World,
  head: Shrine,
  terrain: (link: ReturnType<typeof tutorialLinks>[number]) => void
) {
  const slot = head.triggerSlot
  if (
    slot === undefined ||
    (![12, 15, 42, 43, 44, 45, 61, 70].includes(slot) && !tutorialLessons.has(slot))
  )
    return
  for (const o of tutorialLinks(slot)) {
    if (o.type === 6 && o.model === 6) {
      w.shrines.push(tutorialHead(w, o))
    } else if (o.type === 7 && o.model === 88) {
      // State 0x49 dispatches 00515180. The clone gets its first visit
      // immediately, without a spell cast or a deduction from player stock.
      const fx = effect(w, 'teleport', o, true),
        target = nativePosition(w, o)
      fx.team = teamForTribe(o.owner)
      fx.teleport = { visits: 0, target }
      fx.duration = Infinity
      fx.height = target.h / 45
      stepTeleport(w, fx)
    } else if (o.type === 7 && (o.model === 31 || o.model === 23)) {
      terrain(o)
    } else if (o.type === 1 || o.type === 2) {
      const pending = w.tutorialTemplates!,
        index = pending.indexOf(o.index)
      if (index === -1) throw new Error('Already released Tutorial template')
      // Marker 70 retains the person templates for the retry. Its
      // separate terrain trigger (marker 4) only ever fires once.
      if (slot !== preacherTrigger) pending.splice(index, 1)
      if (o.type === 1) addUnit(w, teamForTribe(o.owner), unitKindFromModel(o.model), o)
      else
        addBuilding(w, teamForTribe(o.owner), o.model === 7 ? 'camp' : 'hut', o, true, {
          level: o.model === 7 ? 1 : o.model,
          angle: (o.angle / 2048) * Math.PI * 2,
        })
    }
  }
}

function stepTurn(w: World, metrics?: { steps: number }) {
  processSpyDiscovery(w)
  // 0x4a5590: tribe work observes the previous completed object turn.
  // First-mission initialization supplies two active tribes. Object phases below remain partial.
  if (w.land.landFlags & 2) return
  syncNativeTerrain(w)
  if (w.campaignTimer !== null && w.campaignTimer > 0) w.campaignTimer--
  if (!(w.land.landFlags & 0x800000) && !(w.manaWorld.gameFlags & 2))
    processTribes(
      {
        ...w.manaWorld,
        landFlags: w.land.landFlags,
        levelFlags2: w.levelFlags2,
        tribeCount: w.tribeCount,
      },
      w.manaTribes,
      w.castingTribes,
      {
        territory: id => refreshTribeTerritory(w, id),
        computer: id => {
          withCampaignTribe(w, id, ai => {
            stepComputerCastCooldown(w.castingTribes[id], ai.flags)
            campaignRules(w)
            stepComputerTasks(w, id)
            stepComputerSpells(w, id)
            stepMission12Housing(w, id)
          })
        },
      }
    )
  // 0x4ed8a0 prepends Hut births behind 0x4ec6f0's cached-next traversal.
  // Initialization is immediate; their first scheduled person visit is next turn.
  const hutNewborns = new Set<Unit>()
  const dt = 1 / TURNS_PER_SECOND
  w.turn = (w.turn + 1) >>> 0
  // Count actual logical advances, independent of wrapping/resettable turn IDs.
  if (metrics) metrics.steps++
  if (!(w.manaWorld.gameFlags & 2))
    for (let tribe = 1; tribe < w.campaignAIs.length; tribe++)
      if (w.campaignAIs[tribe]) withCampaignTribe(w, tribe, () => stepForcedCampaignAttack(w))
  stepUnitShields(w)
  stepUnitBloodlust(w)
  stepUnitInvisibility(w)
  stepUnitHypnotise(w)
  w.attackAlert = 0 // 0x4ec6f0: current object turn owns the first player fight alert.
  w.musicActivity = 0 // 0x4ec6f0: current object turn owns the music activity.
  w.time = w.turn / TURNS_PER_SECOND
  // 0x4ec6f0 resets per-turn route requests and search counters before objects.
  w.pathfinding.solver.tribeRequests.fill(0)
  w.pathfinding.state.searches = 0
  Object.assign(w.pathfinding.solver, { attempts: 0, detours: 0, steps: 0, limited: 0 })
  stepLiveTimberSearches(w)
  stepOutcome(w) // 0x4ec6f0: after increment, before this turn's object work.
  stepLiveMarchingFormations(w) // Native formations steer this turn's person physics.
  // Ordinary local spell gifts hand off at phase zero; their UI arrival can
  // shorten this timer. Only a later object visit delivers the stock.
  for (const gift of w.gifts) {
    if (gift.phase) {
      gift.phase--
      if (
        !gift.phase &&
        (gift.ordinaryWorship || gift.buildingAcquisition) &&
        gift.recipient === w.manaWorld.playerTribe
      )
        w.worshipAcquisition.requests.push(gift.id)
    }
    if (--gift.remaining !== 0) continue
    gift.duration = gift.age
    if (!gift.ordinaryWorship) effect(w, 'birth', gift)
    if (gift.reward === 'mana') {
      const tribe = w.manaTribes[gift.recipient ?? w.manaWorld.playerTribe]
      tribe.pending = (tribe.pending + (gift.amount ?? 0)) | 0
      tell(w, `${(gift.amount ?? 0).toLocaleString()} mana received.`)
    } else if (
      gift.reward === 'camp' ||
      gift.reward === 'tower' ||
      gift.reward === 'temple' ||
      gift.reward === 'spyHut' ||
      gift.reward === 'firewarriorHut' ||
      gift.reward === 'boatHouse' ||
      gift.reward === 'balloonHut' ||
      gift.reward === 'vault'
    ) {
      if (gift.reward === 'temple') w.unlockedTemple = true
      else if (gift.reward === 'tower') w.unlockedTower = true
      else if (gift.reward === 'spyHut') w.unlockedSpyHut = true
      else if (gift.reward === 'firewarriorHut') w.unlockedFirewarriorHut = true
      else if (gift.reward === 'boatHouse') w.unlockedBoatHouse = true
      else if (gift.reward === 'balloonHut') w.unlockedBalloonHut = true
      else w.unlockedCamp = true
      tell(
        w,
        gift.reward === 'temple'
          ? 'Knowledge discovered: build a Temple, then send braves inside to train as preachers.'
          : gift.reward === 'tower'
            ? 'Knowledge discovered: build a Guard Tower, then send a follower inside to defend the area.'
            : gift.reward === 'spyHut'
              ? 'Knowledge discovered: Spy Training Hut.'
              : gift.reward === 'firewarriorHut'
                ? 'Knowledge discovered: build a Firewarrior Training Hut, then send braves inside.'
                : gift.reward === 'boatHouse'
                  ? 'Knowledge discovered: build a Boat House at the shore to launch a Boat.'
                  : gift.reward === 'balloonHut'
                    ? 'Knowledge discovered: Balloon Hut.'
                    : 'Knowledge discovered: build a Warrior Training Hut, then send braves inside.'
      )
    } else {
      // 0x4c2cd0: stocks already at/above the cap are unchanged.
      const spell = SPELLS.find(spell => spell.id === gift.reward)!,
        knowledge =
          gift.recipient === 0 && isInvisibilityKnowledge(w, gift.vaultKnowledgeHead, gift.reward)
      // Subtype 1 learns even at the ready-stock cap (0x4c2c40 -> 0x4c2cd0).
      if (knowledge) w.manaWorld.spells[0].available |= 1 << spell.model
      if (w.shots[gift.reward] < rules.spellCharging[spell.model].normalLimit)
        w.shots[gift.reward]++
      // Objective history counts both deliveries; only one-off gifts add a spendable marker.
      w.giftCounts[gift.reward] = Math.min(15, w.giftCounts[gift.reward] + 1)
      if (!knowledge && w.giftStocks)
        w.giftStocks[gift.reward] = Math.min(15, (w.giftStocks[gift.reward] ?? 0) + 1)
      // Proven M1/M2 ordinary rewards already use the native acquisition presentation.
      if (!gift.ordinaryWorship)
        tell(w, `${spell.name} received. ${w.shots[gift.reward]} shots ready.`)
    }
  }
  w.gifts = w.gifts.filter(g => g.remaining > 0)
  const { timberVisits, visitTreesBefore } = stepScenery(w)
  timberVisits.sort((a, b) => a.id - b.id)
  stepClearanceLifecycle(w)
  // New effects are inserted before the current native list cursor. Their next
  // scheduled visit is on the following turn; a producer can also process immediately.
  const effectCount = w.effects.length,
    terrainCenters: { cell: number; radius: number; notifiedPeople?: Set<number> }[] = []
  // Native units reached by a Flatten terrain callback on this turn only.
  let flattenedPeople: Set<number> | undefined
  const quakeTerrain: { cell: number; radius: number }[] = []
  let wildShoreVisits: WildShoreVisits | undefined
  const queueErosionTerrain = (cell: number) => {
    queueTerrain(w.land, cell, 6, 1, terrainTextures)
    terrainCenters.push({ cell, radius: 6 })
  }
  function advanceFlatten(fx: Effect, flatten: Flatten, immediate = false) {
    const alive = stepFlatten(w.land, flatten, {
      orbit: (position, sunlight) => {
        const orbit = effect(w, 'trail', browserPosition(position))
        orbit.sprite = { sequence: 'sparkle', frame: 0, fixed: true }
        orbit.height = position.h / 45
        orbit.duration = Infinity
        if (sunlight) registerTerrainLight(w, orbit, 1)
        return orbit.id
      },
      sparkle: position => {
        // 0x512700 allocates effect 61: draw 46/HFX1294, as the level-start wave.
        const sparkle = animateEffectSprite(effect(w, 'trail', browserPosition(position)), 46, 1294)
        sparkle.sprite = { sequence: 'hit', frame: 0 }
        sparkle.height = position.h / 45
        sparkle.duration = 6 / TURNS_PER_SECOND
      },
      move: (id, position) => {
        const orbit = w.effects.find(f => f.id === id)!
        moveVisual(orbit, position)
      },
      remove: id => {
        const orbit = w.effects.find(f => f.id === id)
        if (orbit) orbit.duration = orbit.age
      },
      terrain: cell => {
        queueTerrain(w.land, cell, 6, 1, terrainTextures)
        const center = {
          cell,
          radius: 6,
          notifiedPeople: (flattenedPeople ??= new Set<number>()),
        }
        terrainCenters.push(center)
        if (immediate) notifyHeightChanges(w, [center])
      },
    })
    if (!alive) fx.duration = fx.age
  }
  const advanceErosion = (
    fx: Effect,
    erosion: Erosion,
    terrain: (cell: number) => void = queueErosionTerrain
  ) => {
    const alive = stepErosion(w.land, erosion, w, {
      sound: () => sound(w, 0xa9, fx),
      terrain,
    })
    if (!alive) fx.duration = fx.age
  }
  function releaseErosion(target: Point) {
    const erosion = effect(w, 'erosion', target)
    erosion.erosion = createErosion(nativePosition(w, target))
    erosion.duration = Infinity
    // The head processes each cloned reward before allocating its next link.
    advanceErosion(erosion, erosion.erosion, cell => {
      queueErosionTerrain(cell)
      notifyHeightChanges(w, [{ cell, radius: 6 }])
    })
    return erosion
  }
  function releaseTutorialTerrain(link: ReturnType<typeof tutorialLinks>[number]) {
    // 004ed700 visits each cloned effect before the next allocation.
    if (link.model === 23) {
      releaseErosion(link).team = teamForTribe(link.owner)
    } else {
      const fx = effect(w, 'flatten', link)
      fx.duration = Infinity
      fx.team = teamForTribe(link.owner)
      fx.flatten = createFlatten(w.land, nativePosition(w, link))
      advanceFlatten(fx, fx.flatten, true)
    }
  }
  // A dropped log visits before its older Tornado. A pre-existing log visits after a newer cast.
  let retiredTimber = false
  const visitTimberBefore = (id: number) => {
    while (timberVisits.length && timberVisits[timberVisits.length - 1].id > id) {
      if (stepTornadoTimber(w, timberVisits.pop()!)) retiredTimber = true
    }
  }
  // Native allocated-object order is newest first; terrain and RNG effects are noncommutative.
  for (let index = effectCount - 1; index >= 0; index--) {
    const fx = w.effects[index]
    visitTimberBefore(fx.id)
    if (quakeTerrain.length) visitTreesBefore?.(fx.id)
    if (fx.kind === 'orderMarker' || (fx.swamp && fx.age >= fx.duration)) continue
    fx.age += dt
    if (fx.fault && fx.duration > fx.age) visitFault(w, fx)
    if (fx.reincarnationWave) stepReincarnationWave(w, fx)
    if (fx.armageddon) stepArmageddon(w, fx, lowerReincarnationStone)
    if (fx.corpse) {
      const step = stepReincarnation(fx.corpse.remaining, true, false)
      fx.corpse.remaining = step.remaining
      setFollowerCorpsePhase(fx, step.phase)
      fx.height = (fx.corpse.ground + step.height) / 45
      if (step.phase === 3 && fx.unit?.team === 'wild') {
        const angle = Math.round(((Math.PI - fx.unit.heading) * 1024) / Math.PI)
        fx.unit.heading = Math.PI - (((angle + 91) & 2047) * Math.PI) / 1024
      }
      if (!step.remaining) fx.duration = fx.age
    }
    if (fx.turnsRemaining !== undefined && --fx.turnsRemaining === 0) fx.duration = fx.age
    if (fx.startConversionLink !== undefined) stepLevelStartConversion(w, fx)
    if (fx.kind === 'hypnotise' && fx.turnsRemaining === 11) applyHypnotise(w, fx, fx.team!)
    if (fx.angel) {
      const event = stepAngel(w, fx)
      // Only the proved raw state 6/substate 2 strike branch requests model 62.
      if (!event.expired) requestAngelStrikePresentation(fx.angel)
      // ponytail: keep one stable native initial offset until target midpoints enter browser state.
      fx.height = (terrainPointHeight(w.land, nativePosition(w, fx)) + 100) / 45
      if (event.hit) {
        const source =
          event.hit.flight ??
          event.hit.fight?.motion ??
          event.hit.native ??
          event.hit.entry?.person ??
          event.hit.builder?.person ??
          (event.hit.native = createLivePerson(w, event.hit))
        source.life = Math.round(event.hit.hp * 20)
        source.flags3 =
          (source.flags3 & ~0x88000) |
          (event.hit.shield ? 0x8000 : 0) |
          (event.hit.bloodlust ? 0x80000 : 0)
        // 004e0a30 subtracts life directly: Shield does not gate Angel impacts.
        damagePerson(
          source,
          w.levelFlags2,
          tribeForTeam(fx.team!),
          Math.round(event.hit.hp * 20),
          1
        )
        event.hit.hp = Math.max(0, source.life / 20)
        effect(w, 'hit', event.hit)
        sound(w, 0xdc, event.hit)
      }
      if (event.expired) {
        sound(w, 0xb2, fx)
        // Non-unit death smoke: HFX1224 is set only by effect 66 (0x509c10 case 65), draw 44.
        animateEffectSprite(effect(w, 'death', fx), 44, 1224)
        fx.duration = fx.age
      }
    }
    if (fx.ghostArmy) stepGhostArmy(w, fx)
    if (fx.teleport && !stepTeleport(w, fx)) fx.duration = fx.age
    if (fx.wave && !stepLiveBlastWave(w, fx.wave)) fx.duration = fx.age
    if (fx.debris && !stepDebrisEffect(w, fx, w)) fx.duration = fx.age
    if (fx.sinking) {
      fx.sinking.counter = (fx.sinking.counter + 1) & 255
      if (!stepSinkingBuilding(w.land, fx.sinking)) fx.duration = fx.age
      moveVisual(fx, fx.sinking)
    }
    if (fx.smoke) {
      if (fx.groundVersion !== w.landVersion) fx.smoke.flags2 |= 4
      fx.groundVersion = w.landVersion
      if (!stepBuildingSmoke(w.land, fx.smoke)) fx.duration = fx.age
      moveVisual(fx, fx.smoke)
    }
    if (fx.animation && 'remaining' in fx.animation) {
      const alive = stepSpellTrail(w.land, fx.animation)
      moveVisual(fx, fx.animation)
      if (!alive) fx.duration = fx.age
    }
    if (fx.flatten) advanceFlatten(fx, fx.flatten)
    if (fx.erosion) advanceErosion(fx, fx.erosion)
    if (fx.earthquake) {
      const alive = stepEarthquake(w.land, fx.earthquake, w, {
        sound: cue => sound(w, cue, fx),
        shake: amount => requestCameraShake(w, amount),
        buildings: cell =>
          w.buildings.filter(b => {
            if (b.hp <= 0) return false
            const p = nativePosition(w, b)
            return (((p.x >>> 8) & 254) | (p.y & 0xfe00)) === cell
          }),
        model: buildingModel,
        evacuate: b => evacuateBuilding(w, b),
        damage: b => damageDisasterBuilding(w, b, w.cosmeticRandom),
        spark: position => {
          emitGroundSpark(w, position).remaining = 4
        },
        // Effect models 34/40 are visual-only boundaries until their HFX is imported.
        fissure: () => {},
        terrain: (anchor, radius) => {
          queueTerrain(w.land, anchor, radius, 1, terrainTextures)
          notifyHeightChanges(w, [{ cell: anchor, radius }])
          quakeTerrain.push({ cell: anchor, radius })
        },
      })
      if (!alive) fx.duration = fx.age
    }
    if (fx.convertWild) {
      wildShoreVisits ??= { created: new Set(), entered: new Set() }
      if (!stepLiveConvertWild(w, fx, wildShoreVisits)) fx.duration = fx.age
    }
    if (fx.volcanoFlight) advanceVolcanoChild(w, fx)
    if (fx.volcano) {
      const cellOf = (p: Point) => {
        const position = nativePosition(w, p)
        return ((position.x >>> 8) & 254) | (position.y & 0xfe00)
      }
      const visible = (position: NativePoint, turns = 4) => {
        const spark = emitGroundSpark(w, position)
        spark.remaining = turns
        w.effects.at(-1)!.team = fx.team
      }
      // ponytail: reuse live fire/trail effects until the downstream native
      // rock and lava-gloop controllers are recovered.
      const alive = stepVolcano(w.land, fx.volcano, w, {
        sound: cue => sound(w, cue, fx),
        shake: amount => requestCameraShake(w, amount),
        people: cell => w.units.filter(u => u.hp > 0 && u.inside === null && cellOf(u) === cell),
        exempt: u => u.kind === 'shaman' && u.team === fx.team,
        disturb: (u, tribe) => disturbLiveVolcanoPerson(w, u, tribe),
        buildings: cell =>
          w.buildings.filter(
            b => b.hp > 0 && !b.preparation && b.damageState?.state !== 3 && cellOf(b) === cell
          ),
        collapse: b => {
          const state = ensureBuildingDamage(b)
          state.flags2 |= 0x40000000
          if (state.flags2 & 0x100000) return
          state.state = 3
          state.flags2 |= 0x100000
          b.terrainState = { flooded: 0, delay: 2, reason: 1, dirty: false }
        },
        rock: position => visible(position, 8),
        fireball: (position, large) =>
          emitVolcanoChild(w, teamForTribe(fx.volcano!.tribe), position, large),
        gloop: position => visible(position, 6),
        burst: position => {
          createFire(w, browserPosition(position), {
            size: 32,
            snap: false,
            smoke: true,
            turns: 38,
            light: true,
          })
          visible(position, 10)
        },
        terrain: (cell, radius) => {
          queueTerrain(w.land, cell, radius, 1, terrainTextures)
          terrainCenters.push({ cell, radius })
        },
      })
      if (!alive) fx.duration = fx.age
    }
    if (fx.tornado && !stepLiveTornado(w, fx)) fx.duration = fx.age
    if (fx.swarm && !stepSwarm(w, fx)) fx.duration = fx.age
    if (fx.firestorm) {
      const alive = stepFirestorm(w.land, fx.firestorm, w, shot => {
        const team = teamForTribe(fx.firestorm!.tribe)
        w.projectiles.push({
          id: w.nextId++,
          spell: 'firestorm',
          team,
          caster: 0,
          target: browserPosition(shot.target),
          source: browserPosition(shot.origin),
          position: { ...shot.origin },
          destination: { ...shot.target },
          origin: { ...shot.origin },
          phase: 'flying',
          remaining: 1,
          turns: 0,
          visuals: Array.from({ length: 5 }, (_, i) =>
            shotVisual(w, shot.origin, team, 'blastShot', i + 3)
          ),
          fireball: true,
        })
        sound(w, 0xb3, browserPosition(shot.origin))
      })
      if (!alive) fx.duration = fx.age
    }
    if (fx.swamp && !stepLiveSwamp(w, fx.swamp)) fx.duration = fx.age
    if (fx.lightning) {
      if (fx.lightning.turn < 0) {
        fx.lightning.turn = 0
        fx.lightning.seed = w.randomState
        setAnimationObject(fx.animation!, 41, 1361)
        sound(w, 0xa2, fx)
        if (!fx.lightning.visualOnly)
          strikeLiveLightning(w, fx.lightning.target, fx.lightning.tribe)
      } else {
        if (fx.lightning.turn === 0 && !fx.lightning.visualOnly) {
          igniteLightningScenery(w, fx.lightning.target, fx.lightning.tribe)
          const wave = emitBlastWave(
            w,
            browserPosition(fx.lightning.target),
            teamForTribe(fx.lightning.tribe),
            true
          )
          wave.scatter = true
        }
        stepLightning(w.land, fx.lightning, w)
      }
    }
    if (fx.bridge) {
      const changed = new Set<number>()
      const alive = stepLandBridge(
        w.land,
        fx.bridge,
        p => {
          const trail = effect(w, 'trail', browserPosition(p))
          trail.sprite = { sequence: 'blastTrail', frame: 0 }
          const animation = createSpellTrail(
            w.land,
            p,
            3,
            (w.effectCounter - 1) & 255,
            w.cosmeticRandom
          )
          animation.remaining = 2
          trail.animation = animation
          trail.height = animation.h / 45
          trail.duration = Infinity
        },
        cell => {
          queueTerrain(w.land, cell, 2, 1, terrainTextures)
          changed.add(cell)
        }
      )
      if (changed.size) {
        processTerrain(w.land, terrainTextures)
        for (const cell of changed) updateWalkMasks(w.land, cell, 3)
        notifyHeightChanges(
          w,
          Array.from(changed, cell => ({ cell, radius: 2 }))
        )
        refreshTerrainSurface(w)
      }
      if (!alive) fx.duration = fx.age
    }
  }
  visitTimberBefore(-1)
  if (retiredTimber) w.trees = w.trees.filter(t => !(t.timberMotion && t.logs === 0))
  if (quakeTerrain.length) visitTreesBefore?.(-1)
  if (terrainCenters.length || quakeTerrain.length) {
    processTerrain(w.land, terrainTextures)
    for (const { cell, radius } of terrainCenters) updateWalkMasks(w.land, cell, radius)
    for (const { cell, radius } of quakeTerrain) updateWalkMasks(w.land, cell, radius)
    if (terrainCenters.length) notifyHeightChanges(w, terrainCenters)
    refreshTerrainSurface(w)
  }
  terrainCenters.length = 0
  w.effects = w.effects.filter(f => f.age < f.duration)
  stepFirewarriorShots(w)
  processProjectiles(w)
  for (const message of w.messages.slots) if (message) message.age = (message.age + 1) | 0
  w.wood = w.trees.reduce((s, t) => s + Math.floor(t.logs), 0)
  const retiredVehicleHeads = new Set<number>()
  for (const shrine of w.shrines) {
    if (shrine.riseStartTurn !== undefined) {
      // 004a8950 requests positional cue 0x9f every 32nd visit while rising.
      if (shrineRiseOffset(shrine, w.turn) === 0) delete shrine.riseStartTurn
      else if (((w.turn - shrine.riseStartTurn) >>> 0) % 32 === 31) sound(w, 0x9f, shrine)
    }
    const previousUsesRemaining = shrine.remaining
    if (shrine.kind === 'vault') stepVaultDescent(w, shrine)
    else stepWorshipHead(shrine)
    if ((shrine.kind === 'mana' || shrine.kind === 'inert') && shrine.rewardDelay) {
      if (--shrine.rewardDelay === 0) {
        shrine.remaining = 0
        shrine.active = false
        shrine.uses++
        sound(w, 0x70, shrine)
        if (w.outcome.level === tutorialLevel && shrine.kind === 'inert')
          releaseTutorialLinks(w, shrine, releaseTutorialTerrain)
        if (shrine.kind === 'mana') {
          const gift = createGift(w, 'mana', shrine, shrine.rewardModel)
          gift.amount = shrine.rewardMana
          gift.recipient = shrine.rewardRecipient ?? w.manaWorld.playerTribe
          gift.phase = 1
        }
      }
      continue
    }
    if (!shrine.active) continue
    if (shrine.reset) {
      shrine.forced = false
      shrine.followers = 0
    }
    let fired = false
    if (shrine.kind === 'vault') {
      const shaman = w.units.find(u => u.team === 'blue' && isShaman(u) && u.hp > 0)
      const person = shaman?.native
      // The linked Vault requests using the previous cached count, before this
      // sample checks proximity or replaces the count/work. Approach is enough.
      if (
        shrine.enabled &&
        !(w.turn & 3) &&
        shrine.model &&
        person?.tribe === w.manaWorld.playerTribe &&
        person.state === 10 &&
        person.commandStatus === 33 &&
        w.objectCells.objects.get(shaman!.id) === person
      )
        requestVaultPanel(w, shrine.id)
      const eligible = vaultWorkEligible(w, shaman, shrine)
      if (shrine.enabled && !(w.turn & 3)) shrine.followers = Number(eligible)
      fired = stepVaultWork(shrine, w.turn, eligible, shrine.forced)
      shrine.progress = shrine.target > 0 ? shrine.work / shrine.target : 0
    } else {
      // The trigger still uses world-turn phase until native mixed-class scheduling.
      if (shrine.enabled && !(w.turn & 3)) {
        const requiresShaman = shamanOnlyWorshipWork(shrine),
          counts = countWorshippers(
            { ...worshipHeadPose(w, shrine), range: shrine.range },
            w.buildingOrders,
            cell => {
              const people = objectsInCell(w.objectCells, cell) as Iterable<LivePerson>
              return requiresShaman
                ? Array.from(people).filter(person => person.model === 7)
                : people
            }
          )
        recordWorshipPanelActivity(shrine, w.turn, counts[w.manaWorld.playerTribe])
        const recipient =
          shrine.kind === 'mana' || shrine.rewardMana !== undefined
            ? counts.findIndex(count => count > 0)
            : w.manaWorld.playerTribe
        shrine.rewardRecipient = recipient < 0 ? undefined : recipient
        shrine.followers = recipient < 0 ? 0 : counts[recipient]
      }
      fired = stepWorship(shrine, w.turn, shrine.followers, shrine.forced)
      shrine.progress = worshipProgress(shrine)
    }
    if (fired) {
      shrine.progress = 0
      if (shrine.kind !== 'mana' && shrine.kind !== 'inert') shrine.uses++
      if (w.outcome.level === tutorialLevel && shrine.triggerSlot === 74)
        w.tutorialVaultUsed = w.turn
      if (shrine.kind === 'bridgeEffect') {
        const start = shrine.bridgeStart ?? shrine,
          bridge = effect(w, 'bridge', start)
        bridge.bridge = createLandBridge(
          nativePosition(w, start),
          nativePosition(w, shrine.bridgeTarget!)
        )
        // The authored clone processes once before its producer returns. This
        // first visit caches the crossing without terrain changes or trails.
        stepLandBridge(
          w.land,
          bridge.bridge,
          () => {},
          () => {}
        )
        bridge.team = 'blue'
        bridge.duration = Infinity
        w.stats.bridges++
        // Slot 70 links the bridge first, then three Red Braves.
        if (w.outcome.level === tutorialLevel && shrine.triggerSlot === 70) {
          w.tutorialTower!.worshipped = w.turn
          // The terrain input changes after the first visit.
          w.tutorialTower!.heightStep = bridge.bridge.heightStep
          releaseTutorialLinks(w, shrine, releaseTutorialTerrain)
        }
      } else if (shrine.kind === 'erosionEffect') {
        for (const target of shrine.effectTargets ?? [shrine.effectTarget!]) releaseErosion(target)
      } else if (shrine.kind === 'flattenEffect') {
        const flatten = effect(w, 'flatten', shrine.effectTarget!)
        flatten.flatten = createFlatten(w.land, nativePosition(w, shrine.effectTarget!))
        flatten.team = 'blue'
        flatten.duration = Infinity
      } else if (shrine.kind === 'volcanoEffect') {
        const volcano = effect(w, 'volcano', shrine.effectTarget!)
        volcano.volcano = createVolcano(nativePosition(w, shrine.effectTarget!), 0)
        volcano.team = 'blue'
        volcano.duration = Infinity
      } else if (shrine.kind === 'linkedEffects') {
        if (
          w.outcome.level === tutorialLevel &&
          shrine.triggerSlot !== undefined &&
          tutorialLessons.has(shrine.triggerSlot)
        )
          releaseTutorialLinks(w, shrine, releaseTutorialTerrain)
        if (shrine.rewardMana !== undefined) {
          const gift = createGift(w, 'mana', shrine.effectTarget ?? shrine, shrine.rewardModel)
          gift.amount = shrine.rewardMana
          gift.recipient = shrine.rewardRecipient ?? w.manaWorld.playerTribe
          gift.phase = 1
        }
        for (const reward of shrine.rewards ?? (shrine.reward ? [shrine.reward] : []))
          createGift(w, reward, shrine)
        for (const target of shrine.earthquakeTargets ?? []) {
          const quake = effect(w, 'earthquake', target)
          quake.earthquake = createEarthquake(nativePosition(w, target), 0, w)
          quake.team = 'blue'
          quake.duration = Infinity
        }
        for (const target of shrine.lightningTargets ?? []) {
          const bolt = effect(w, 'lightning', target),
            position = nativePosition(w, target)
          bolt.lightning = {
            tribe: 0,
            start: { ...position, h: position.h + 1024 },
            target: position,
            seed: w.randomState,
            turn: 0,
            segments: [],
            visualOnly: true,
          }
        }
        for (const target of shrine.firestormTargets ?? []) {
          const firestorm = effect(w, 'firestorm', target)
          firestorm.firestorm = createFirestorm(nativePosition(w, target), 0)
          firestorm.team = 'blue'
          firestorm.duration = Infinity
        }
        for (const target of shrine.volcanoTargets ?? []) {
          const volcano = effect(w, 'volcano', target)
          volcano.volcano = createVolcano(nativePosition(w, target), 0)
          volcano.team = 'blue'
          volcano.duration = Infinity
        }
        for (const tree of shrine.linkedTrees ?? [])
          w.trees.push({
            ...tree,
            id: w.nextId++,
            logs: 4,
            ...(tree.authoredSlot === undefined ? {} : { sceneryBirth: 'linked-release' as const }),
          })
        if (shrine.linkedShrine) {
          // Current checkpoints can retain shared/cyclic links to an already live owner.
          const linked = shrine.linkedShrine
          if (!w.shrines.includes(linked)) {
            w.shrines.push(linked)
            // Authored trigger 305 releases scenery 306 and the paired worship trigger 303.
            if (
              w.outcome.level === 23 &&
              shrine.triggerSlot === 305 &&
              linked.triggerSlot === 303 &&
              linked.kind === 'linkedEffects' &&
              linked.model === 45
            )
              linked.riseStartTurn = w.turn
          }
          delete shrine.linkedShrine
        }
      } else if (shrine.kind === 'boat') {
        const boat = w.vehicles.find(v => v.id === shrine.rewardVehicle)
        const finalUse = previousUsesRemaining === 1 && shrine.remaining === 0
        if (!boat || boat.model === 1 || boat.model === 2) {
          const reward = grantLinkedBoatReward(w, shrine, finalUse)
          if (reward) {
            w.castingTribes[0].flags |= 64
            tell(w, 'Boat received. Select followers and click it to board.')
          }
          if (finalUse) retiredVehicleHeads.add(shrine.id)
        } else {
          // Other linked class4 models retain their existing reward adapter.
          boat.active = true
          w.castingTribes[0].flags |= 64
          tell(w, 'Boat received. Select followers and click it to board.')
        }
      } else if (shrine.kind === 'mana' || shrine.kind === 'inert') {
        // Native installs 51 and consumes the first visit immediately.
        shrine.remaining = 1
        shrine.active = true
        shrine.rewardDelay = 50
        if (w.outcome.level === tutorialLevel && shrine.triggerSlot === 15)
          w.tutorialTower!.returnWorshipped = w.turn
      } else if (shrine.kind === 'angel' && shrine.angelTarget) {
        // ponytail: keep the stone-head mesh until class-7/model-91's sprite presentation is decoded.
        createAngel(w, teamForTribe(w.manaWorld.playerTribe), shrine.angelTarget)
      } else
        for (const reward of shrine.rewards ?? [shrine.reward!]) {
          const gift = createGift(w, reward, shrine, 0, shrine.ordinarySpellReward)
          if (
            shrine.kind === 'vault' &&
            shrine.mode === 4 &&
            isInvisibilityKnowledge(w, shrine.triggerSlot, reward)
          ) {
            gift.vaultKnowledgeHead = shrine.triggerSlot
            gift.recipient = w.manaWorld.playerTribe
          }
        }
      if (shrine.kind !== 'mana' && shrine.kind !== 'inert') sound(w, 0x70, shrine)
    }
    syncStoneHeadPresentation(shrine)
  }
  if (retiredVehicleHeads.size)
    w.shrines = w.shrines.filter(shrine => !retiredVehicleHeads.has(shrine.id))
  // New rewards have already notified their objects. Complete their queued
  // landscape work after all shrine calls, without a second notification pass.
  if (terrainCenters.length) {
    processTerrain(w.land, terrainTextures)
    for (const { cell, radius } of terrainCenters) updateWalkMasks(w.land, cell, radius)
    refreshTerrainSurface(w)
  }
  // Only learned spells enter the regular mana allocation path.
  w.manaWorld.turn = w.turn
  for (const spell of SPELLS)
    if (w.manaWorld.spells[0].available & (1 << spell.model))
      w.manaWorld.spells[0].stocks[spell.model] = w.shots[spell.id]
  w.manaWorld.spells[0].disabled = w.charging
    ? w.manaWorld.spells[0].disabled & ~2
    : w.manaWorld.spells[0].disabled | 2
  w.manaTribes[0].spellProgress[2] = Math.round(w.mana * 1000)
  generateFollowerMana(w.manaWorld, w.manaTribes, manaPeople(w), liveManaOrders)
  for (const [tribeId, team] of TRIBE_TEAMS.entries()) {
    if (tribeId >= w.tribeCount) break
    const tribe = w.manaTribes[tribeId]
    if (!tribe.active || tribe.defeatTimer) continue
    const schools = w.buildings.filter(
      b =>
        b.team === team &&
        (b.kind === 'camp' ||
          b.kind === 'temple' ||
          b.kind === 'spyHut' ||
          b.kind === 'firewarriorHut') &&
        b.progress === 1 &&
        b.hp > 0
    )
    const buildings = schools.map(b => buildingAdmission(w, b))
    distributeMana(w.manaWorld, tribe, buildings, {
      // 0x499970 only permits its tutorial reminder on original levels 6–10.
      shouldNotifyFull: () =>
        w.outcome.level >= 6 && w.outcome.level <= 10 && !(w.manaWorld.levelFlags & 0x1000000),
      notify: (flags, message) => requestTutorial(w, flags, message),
    })
    buildings.forEach((b, i) => {
      schools[i].timer = b.storedMana
    })
  }
  for (const spell of SPELLS)
    if (w.manaWorld.spells[0].available & (1 << spell.model))
      w.shots[spell.id] = w.manaWorld.spells[0].stocks[spell.model] & 15
  w.mana = w.manaTribes[0].spellProgress[2] / 1000
  for (const u of w.units)
    if (
      u.work === null &&
      u.inside === null &&
      u.hp > 0 &&
      u.kind === 'brave' &&
      (!u.native || currentPersonOrder(w.buildingOrders, u.native)?.model !== 7)
    )
      harvestAssignedTree(w, u)
  let playerHutsDue: Set<Building> | undefined
  for (const b of w.buildings) {
    if (b.hp <= 0) continue
    b.counter = (b.counter + 1) & 255
    if (b.boatWorkpiece) stepBoatWorkpiece(w, b)
    if (b.attackReservation) stepAttackReservation(b.attackReservation, b.counter)
    if (b.damageState) stepBuildingShake(b.damageState, b.counter)
    if (b.admission) stepBuildingEntryClocks(b.admission, b.counter)
    stepBuildingGroundResponse(w, b)
    if (b.hp <= 0 || b.damageState?.state === 3) continue
    if (b.damageState) {
      stepDamagedBuilding(w, b)
      if (b.hp > 0 && b.burn && b.damageState.state === 4) stepBurningBuilding(w, b)
      if (b.hp > 0 && b.burn) dispatchConstructionCrew(w, b, constructionWorkers(w, b))
      if (b.hp <= 0 || b.burn || (b.damageState.buildingFlags & 64 && b.damageState.state !== 2))
        continue
    }
    if (b.preparation) {
      prepareBuildingSite(w, b, constructionWorkers(w, b))
      continue
    }
    if (!(b.counter & 31)) reconcileWorldHutSmoke(w, b)
    const inhabitants = w.units.filter(u => u.inside === b.id && u.hp > 0)
    if (b.progress < 1 || b.builders?.some(Boolean)) {
      const wasIncomplete = b.progress < 1
      const workers = constructionWorkers(w, b)
      dispatchConstructionCrew(w, b, workers)
      if (wasIncomplete && b.progress === 1) {
        completeBuildingConstruction(w, b)
      }
      if (wasIncomplete) continue
    }
    if (
      b.kind === 'camp' ||
      b.kind === 'temple' ||
      b.kind === 'spyHut' ||
      b.kind === 'firewarriorHut'
    ) {
      stepLiveTraining(w, b)
    } else if ((b.kind === 'boatHouse' || b.kind === 'balloonHut') && inhabitants.length) {
      const balloon = b.kind === 'balloonHut'
      const worker = balloon ? inhabitants[0] : boatDriver(w, b, inhabitants)
      if (worker && (balloon ? ++b.timer >= 1000 : b.boatTimber! >= boatTimberCost)) {
        const pose = buildingPose(b),
          launch = buildingShapeCells(pose).find(cell => cell.mask & 16)
        if (launch) {
          if (!balloon) {
            b.boatTimber = 0
            b.boatWorkpiece = null
          }
          const x = short((((launch.index & 127) * 2 + 1) * 256) & 65535),
            y = short(((Math.floor(launch.index / 128) * 2 + 1) * 256) & 65535),
            direction = rules.terrainCategoryDirections[w.land.categories[launch.index] & 15],
            heading = balloon
              ? (pose.angle + 1024) & 2047
              : direction < 0
                ? (pose.angle + 1024) & 2047
                : (direction << 8) & 2047,
            vehicle: Vehicle = {
              x,
              y,
              h: terrainPointHeight(w.land, { x, y }) + (balloon ? 560 : 0),
              id: w.nextId++,
              class: 4,
              model: balloon ? 3 : 1,
              team: b.team,
              physics: balloon ? 0 : 1,
              speed: balloon ? 0 : -1,
              navigationFlags: 0x8004,
              passengerCount: 0,
              passengers: [],
              reservation: 0,
              turnAngle: x,
              turnY: y,
              heading: (heading * Math.PI * 2) / 2048,
              active: true,
              life: rules.vehicleLife[balloon ? 3 : 1],
              destructionState: 0,
            }
          assignVehicleAllocationCounter(w, vehicle)
          deferVehicleOrdinaryVisit(w, vehicle)
          w.vehicles.push(vehicle)
          release(w, worker)
          worker.native = createLivePerson(w, worker)
          w.pathfinding.people.set(worker.id, worker.native)
          registerLivePerson(w, worker.native)
          boardLiveVehicle(w, worker.native, vehicle)
          if (w.manaTribes[tribeForTeam(b.team)].playerType === 1)
            for (const occupant of inhabitants) {
              if (occupant === worker) continue
              release(w, occupant)
              occupant.native = createLivePerson(w, occupant)
            }
          b.timer = 0
          if (!balloon) {
            b.boatLaunched = true
            w.castingTribes[tribeForTeam(b.team)].flags |= 64
          }
          if (b.team === 'blue')
            tell(
              w,
              balloon
                ? 'Balloon launched. Its builder is aboard and ready to fly.'
                : 'Boat launched. Its builder is aboard and ready to sail.'
            )
        }
      }
    } else if (b.kind === 'hut') {
      const admission = buildingAdmission(w, b)
      if (
        w.manaTribes[tribeForTeam(b.team)]?.playerType === 2 &&
        hutRecruitmentDue(admission, w.manaWorld.gameFlags, housing(b))
      ) {
        playerHutsDue ??= new Set()
        playerHutsDue.add(b)
      }
      if (
        !(w.manaWorld.gameFlags & 32) &&
        stepHutBirth(
          b,
          admission.inside,
          population(w, b.team) < populationLimit(w, b.team),
          breedingWork(w, b)
        )
      ) {
        const points = hutBirthPoints(buildingPose(b), point => {
          const cell = (point.y >> 9) * 128 + (point.x >> 9)
          if (!(w.land.flags[cell] & 512)) return
          const neighbor = w.buildings.find(other => other.id === (w.land.buildingIds[cell] & 1023))
          return neighbor && buildingPose(neighbor)
        })
        const u = addUnit(w, b.team, 'brave', browserPosition(points.inside))
        hutNewborns.add(u)
        u.heading = Math.PI - b.angle
        if (b.team === 'blue') sound(w, 0x28, u)
        effect(w, 'birth', browserPosition(points.flash))
        // ponytail: native newborn home/state ownership still uses the live route adapter.
        route(w, u, browserPosition(points.destination))
      }
      const haulers = w.units.filter(
        u => u.work === b.id && u.inside === null && u.hp > 0 && u.kind === 'brave' && !u.builder
      )
      haulBuildingWood(w, b, haulers)
      const upgrade =
        !(w.manaWorld.gameFlags & 32) &&
        stepHutUpgrade(b, inhabitants.length, () =>
          Math.max(0, rules.buildingLife[b.level + 1] - entranceWood(w, b))
        )
      if (upgrade === 'fetch') {
        const u = inhabitants.find(u => u.kind === 'brave' && !u.fight && !u.casting)
        if (u) {
          const tree = findHutUpgradeWood(w, u, b)
          if (tree) {
            release(w, u)
            u.work = b.id
            u.tree = tree.id
            route(w, u, tree)
          }
        }
      } else if (upgrade === 'upgrade') {
        b.upgrade = 0
        // 0x4050c0 retains the family and starts its replacement plan with 100 work.
        b.object = buildingObject(b) + 1
        b.level++
        Object.assign(b, browserPosition(buildingPosition(buildingPose(b))))
        b.damageState = null
        b.builders = undefined
        b.progress = 100 / rules.buildingLife[b.level]
        b.logs = 1
        b.timer = 0
        b.upgrading = true
        for (const u of inhabitants) {
          release(w, u)
          u.work = u.kind === 'brave' ? b.id : null
        }
      }
    }
  }

  processOwnedBattles(w)
  // 004ec898 visits primary actors after encounter conversion and before
  // person orders. A fight created later in the turn starts counting next turn.
  for (const battle of w.fights)
    if (!battle.encounter) battle.markerCounter = ((battle.markerCounter ?? 0) + 1) & 255
  const contacts: [Unit, Unit][] = []
  let newElectrocutionDeaths: Set<Unit> | undefined
  const burningPeople = w.units
    .filter(u => !hutNewborns.has(u) && u.burnTrail && u.hp > 0)
    .map(u => ({
      unit: u,
      previous: u.flight ? { x: u.flight.x, y: u.flight.y, h: u.flight.h } : nativePosition(w, u),
    }))
  syncLandscapeObjects(w)
  // 0x4ec6f0 visits each person once. Completion still consumes this turn's
  // command18 visit; its new idle state first runs on the following turn.
  const startingPeople = new Set(w.units.filter(u => levelStartOwnsShaman(w, u)).map(u => u.id))
  stepLevelStarts(w)
  const armageddon = w.effects.find(fx => fx.armageddon)?.armageddon
  beginLiveVehiclePass(w)
  // Active gameplay keeps the original visitor without episode eligibility or
  // generation work. A later victory can opt in on the following object pass.
  let personPass = w.land.landFlags & 0x2000000 ? beginLivePersonPass(w) : undefined
  try {
    for (const u of w.units) {
      if (personPass) {
        if (w.land.landFlags & 0x2000000) personPass.next(u)
        else {
          personPass.close()
          personPass = undefined
        }
      }
      if (hutNewborns.has(u) || startingPeople.has(u.id)) {
        personPass?.stop()
        continue
      }
      if (u.attackReservation) stepAttackReservation(u.attackReservation, w.turn)
      u.fighting = false
      const previousVolley = u.directFire
      if (previousVolley) u.directFire = undefined
      const previousWait = u.directWait
      if (previousWait) u.directWait = undefined
      const spy = u.flight ?? u.fight?.motion ?? u.native ?? u.entry?.person ?? u.builder?.person
      if (spy?.model === 5 && spy.disguise & 63)
        spy.disguise = (spy.disguise & 0xc0) | ((spy.disguise - 1) & 63)
      if (u.native?.state === 44) {
        if (stepLiveElectrocution(w, u)) (newElectrocutionDeaths ??= new Set()).add(u)
        continue
      }
      if (u.native?.state === 24) {
        stepLiveTornadoPerson(w, u)
        continue
      }
      if (u.flight && !resumeLiveSeatedFlight(u)) {
        stepOwnedLiveImpulse(w, u)
        continue
      }
      if (u.hp <= 0) continue
      if (armageddon && (armageddon.phase < 2 || u.native?.state === 39)) {
        personPass?.stop()
        continue
      }
      if (u.native?.state === 14) continue
      const recovering = u.native ?? u.entry?.person
      if (recovering?.state === 33) {
        stepLivePhysics(w, u, recovering)
        continue
      }
      u.cooldown = Math.max(0, u.cooldown - dt)
      if (
        u.native?.state === 41 ||
        u.native?.state === 26 ||
        u.native?.state === 31 ||
        u.native?.state === 43
      ) {
        if (personPass) personPass.step(u)
        else stepLivePerson(w, u)
        continue
      }
      if (flattenedPeople?.has(u.id) && stepLiveFallingRest(w, u)) continue
      if (!u.native?.vehicle && !supportsFollower(w, u)) {
        u.hp = 0
        continue
      }
      if (w.outcome.level === tutorialLevel && u.native?.state === 38) {
        stepTutorialSpellApproach(w, u, u.native)
        continue
      }
      if (u.team === 'wild' && stepLiveWildShore(w, u, wildShoreVisits)) continue
      if (u.native?.state === 30) {
        const next = stateAfterTransportRest(u.native, w.manaWorld.gameFlags)
        if (next) changeLivePersonState(w, u, next)
        else {
          const vehicle = w.vehicles.find(candidate => candidate.id === u.native!.vehicle)
          if (vehicle) syncLiveVehiclePassengers(w, vehicle)
        }
        continue
      }
      if (u.native?.state === 23) {
        stepLiveConversionVictim(w, u)
        continue
      }
      if (
        u.inside !== null &&
        !w.buildings.some(building => building.id === u.inside && building.hp > 0)
      ) {
        release(w, u)
        u.hp -= 10
      }
      if (
        u.native &&
        u.native.state !== 22 &&
        [17, 31, 32].includes(currentPersonOrder(w.buildingOrders, u.native)?.model ?? 0)
      ) {
        stepLivePreaching(w, u)
        continue
      }
      if (u.fight) {
        if (u.fight.motion) stepLiveMeleeMotion(w, u)
        continue
      }
      if (u.native && [25, 29].includes(u.native.state)) {
        stepLivePhysics(w, u, u.native)
        continue
      }
      if (
        u.native &&
        u.native.state !== 22 &&
        [11, 13, 15, 19, 21].includes(currentPersonOrder(w.buildingOrders, u.native)?.model ?? 0)
      ) {
        stepLiveBuildingAttack(w, u)
        continue
      }
      const castingState = u.native?.state === 22
      if (castingState) stepLiveCasting(w, u, u.native!)
      if (u.casting) {
        u.casting.remaining -= dt
        if (u.casting.remaining <= 1e-8) u.casting = null
        continue
      }
      if (castingState) continue
      const work =
        w.buildings.find(b => b.id === u.work && b.hp > 0) ??
        w.shrines.find(s => s.id === u.work && (s.active || u.vault?.head === s.id))
      let delivery = u.delivery
        ? w.buildings.find(b => b.id === u.delivery!.target && needsDirectTimber(w, u, b))
        : undefined
      if (u.delivery && !delivery) {
        u.delivery = undefined
        u.path = []
        delivery = directTimberDestination(w, u)
        if (delivery && route(w, u, entrance(w, delivery)).length) {
          u.delivery = { target: delivery.id }
        }
      }
      if (u.entry && u.inside === null && !work) {
        stepBuildingEntry(w, u)
        continue
      }
      if (
        u.builder?.person &&
        (currentPersonOrder(w.buildingOrders, u.builder.person)?.flags ?? 0) & 1
      )
        finishQueuedConstruction(w, u)
      if (u.work !== null && !work && !finishQueuedConstruction(w, u)) release(w, u)
      if (isDismantling(w, u) && work && 'hp' in work) {
        if (startLiveCombatResponse(w, u)) {
          stepLiveBuildingAttack(w, u)
          continue
        }
        stepBuildingEntry(w, u, work)
        continue
      }
      if (u.inside !== null) {
        const b = w.buildings.find(b => b.id === u.inside && b.hp > 0)
        if (b) {
          // The AI issued a new entry order while this resident was still
          // housed. Let person preparation reconcile the old building.
          if (
            w.outcome.level === 12 &&
            b.team === 'green' &&
            b.kind === 'hut' &&
            u.entry &&
            u.entry.person.flags2 & 16 &&
            work &&
            'hp' in work &&
            work.kind === 'hut' &&
            work.id !== b.id &&
            currentPersonOrder(w.buildingOrders, u.entry.person)?.model === 8
          ) {
            stepBuildingEntry(w, u, work)
            continue
          }
          if (
            (b.kind === 'camp' ||
              b.kind === 'boatHouse' ||
              b.kind === 'tower' ||
              b.kind === 'temple' ||
              b.kind === 'spyHut' ||
              b.kind === 'firewarriorHut') &&
            u.entry
          )
            stepBuildingEntry(w, u, b)
          continue
        }
        release(w, u)
        u.hp -= 10
      }
      if (
        work &&
        'hp' in work &&
        (work.kind === 'hut' ||
          work.kind === 'camp' ||
          work.kind === 'tower' ||
          work.kind === 'temple' ||
          work.kind === 'spyHut' ||
          work.kind === 'firewarriorHut' ||
          work.kind === 'boatHouse' ||
          work.kind === 'balloonHut' ||
          !!((work.admission?.activity ?? 0) & 0x8000)) &&
        (work.progress === 1 || !!((work.admission?.activity ?? 0) & 0x8000)) &&
        !work.burn &&
        !u.builder &&
        u.tree === null &&
        !u.harvest &&
        !u.delivery
      ) {
        stepBuildingEntry(w, u, work)
        continue
      }
      // An unavailable hut hands control back to the existing work controller.
      cancelBuildingEntry(w, u)
      if (u.delivery && delivery && !u.path.length) {
        if (!atBuildingEntrance(w, u, delivery)) route(w, u, entrance(w, delivery))
        else {
          const p = u.native ?? createLivePerson(w, u)
          Object.assign(p, nativePosition(w, u))
          p.cargo = Math.round(u.cargo * 100)
          u.native = p
          registerLivePerson(w, p)
          dropCarriedTimber(
            p,
            () => {
              w.trees.push({
                ...(w.scenerySource
                  ? { authoredSlot: null, sceneryBirth: 'loose-log' as const }
                  : {}),
                id: w.nextId++,
                ...browserPosition(p),
                logs: 1,
                model: 11,
              })
              return true
            },
            () => sound(w, 11, u)
          )
          u.cargo = p.cargo / 100
          u.delivery = undefined
        }
      }
      const activeOrder = u.native && currentPersonOrder(w.buildingOrders, u.native)
      if (activeOrder?.model === 28 && u.native?.vehicle && stepLiveAboardPersonAttack(w, u))
        continue
      if (u.native?.vehicle && !activeOrder) {
        stepLivePhysics(w, u, u.native)
        const vehicle = w.vehicles.find(vehicle => vehicle.id === u.native!.vehicle)
        if (vehicle) syncLiveVehiclePassengers(w, vehicle)
        continue
      }
      if (
        u.target === null &&
        activeOrder?.model === 28 &&
        nativePersonTribe(u) === w.manaWorld.playerTribe
      ) {
        const enemy = w.units.find(
          target =>
            target.id === activeOrder.a && target.hp > 0 && target.inside === null && !target.lift
        )
        u.target = enemy?.id ?? null
        if (enemy) route(w, u, enemy, true)
      }
      let target: Unit | Building | undefined =
        u.target === null
          ? undefined
          : [...w.units, ...w.buildings].find(t => t.id === u.target && t.hp > 0)
      if (target && !('progress' in target) && (target.lift > 0 || target.inside !== null))
        target = undefined
      if (!target) {
        cancelLiveBuildingAttack(w, u)
        u.target = null
        if (startLiveCombatResponse(w, u)) {
          stepLiveBuildingAttack(w, u)
          continue
        }
      }
      if (target && 'progress' in target && target.progress === 1) {
        stepLiveBuildingAttack(w, u, target)
        continue
      }
      const targetDelta = target && !('progress' in target) ? wrappedPlanarDelta(u, target) : null
      const targetDistance = target
        ? targetDelta
          ? Math.hypot(targetDelta.x, targetDelta.z) / 256
          : distance(u, target)
        : Infinity
      const reach =
        target && 'progress' in target ? 4.3 : u.kind === 'firewarrior' ? firewarriorRange : 1.7
      const inReach =
        target &&
        !('progress' in target) &&
        u.kind === 'firewarrior' &&
        !armageddon &&
        !u.native?.vehicle &&
        (!activeOrder || activeOrder.model === 28) &&
        nativePersonTribe(u) === w.manaWorld.playerTribe
          ? directFirewarriorReady(w, u, target)
          : targetDistance < reach
      if (target) {
        // 0x51a2a0 raises quiet music to activity without overriding battle music.
        // ponytail: target ownership remains the live attack adapter until the
        // shared native command controller is integrated.
        if (!w.musicActivity && nativePersonTribe(u) === w.manaWorld.playerTribe)
          w.musicActivity = 1
        u.heading = targetDelta
          ? Math.atan2(targetDelta.x, targetDelta.z)
          : Math.atan2(target.x - u.x, target.z - u.z)
        if (u.target === null && u.work === null) {
          u.target = target.id
          if (!inReach) route(w, u, target)
        } else if (
          !('progress' in target) &&
          u.target === target.id &&
          u.work === null &&
          !inReach
        ) {
          const planned = w.pathfinding.people.get(u.id)
          if (planned && pursuitDestinationChanged(planned, nativePosition(w, target), 224))
            route(w, u, target)
        }
      }
      if (target && inReach) {
        if (!('progress' in target) && u.kind === 'firewarrior') {
          u.path = []
          if (u.native) u.native.speed = 0
          u.fighting = true
          if (!u.cooldown) {
            const projectile = launchFirewarrior(w, u, target)
            u.directFire = { target: target.id, projectile, turn: w.turn }
          } else if (previousVolley?.target === target.id) u.directFire = previousVolley
          else if (
            !armageddon &&
            activeOrder?.model === 28 &&
            activeOrder.a === target.id &&
            u.native?.state === 10 &&
            !u.native.vehicle &&
            !u.bloodlust &&
            nativePersonTribe(u) === w.manaWorld.playerTribe
          ) {
            // Keep the visual phase separate from the live cooldown and command.
            if (previousWait?.target === target.id) u.directWait = previousWait
            else if (u.native.object === 40 && u.native.draw === 18)
              u.directWait = {
                target: target.id,
                turn: w.turn,
                frame: u.native.f2 < 4 ? u.native.f2 : 0,
              }
          }
          continue
        }
        if ('progress' in target) {
          u.fighting = true
          if (!u.cooldown) {
            if (!u.ghost) target.hp -= meleeDamage(u)
            u.cooldown = (u.kind === 'shaman' ? 4 : 6) / TURNS_PER_SECOND
            if (!u.ghost) effect(w, 'hit', target)
          }
        } else contacts.push([u, target])
        continue
      }
      if (u.guard && !u.path.length) {
        const shaman = w.units.find(a => a.team === u.team && isShaman(a))
        if (shaman && distance(u, shaman) > 3) route(w, u, entrance(w, shaman, 2))
      }
      // An owned builder already visited physics and its state controller.
      if (builderActivity(u) && work && 'hp' in work && processBuilderWork(w, u, work)) continue
      if (
        u.native &&
        (u.native.guardInputPending ||
          [3, 6, 7, 9, 16, 22, 27, 30, 33].includes(activeOrder?.model ?? 0) ||
          // Command 25 (a route of 2+ area-guard points) shares the command-3
          // movement body and repeats (0x4366b0) for every tribe, including
          // computer marker patrols normalized by 0x43b010.
          activeOrder?.model === 25 ||
          (activeOrder?.model === 18 && !!(activeOrder.flags & 1)) ||
          (activeOrder?.model === 28 &&
            nativePersonTribe(u) === w.manaWorld.playerTribe &&
            !target))
      ) {
        stepLiveMovement(w, u, {
          7: order => stepQueuedTreeOrder(w, u, order),
          28: order => {
            const enemy = w.units.find(
              target =>
                target.id === order.a && target.hp > 0 && target.inside === null && !target.lift
            )
            u.target = enemy?.id ?? null
            return Number(!enemy)
          },
          33: () => processVaultTask(w, u),
        })
      } else if (
        u.team !== 'wild' &&
        !work &&
        !target &&
        !u.guard &&
        // ponytail: hold direct gatherers at their source until the native no-following tail is evidenced.
        u.tree === null &&
        !u.harvest &&
        !u.delivery &&
        (!u.path.length || (u.native && [1, 17, 19].includes(u.native.state)))
      ) {
        stepLiveResting(w, u)
        if (w.outcome.level === tutorialLevel) joinTutorialPlan(w, u)
      } else if (u.path.length) {
        const next = u.path[0],
          length = builderActivity(u) ? (u.builder?.person?.speed ?? unitSpeed(u)) : unitSpeed(u)
        if (!supportsFollower(w, next)) {
          clearLivePath(w, u)
          continue
        }
        const { x: dx, z: dz } = wrappedPlanarDelta(u, next),
          angle = nativeAngle(dx, dz)
        if (dx || dz) {
          u.heading = Math.PI - (angle * Math.PI) / 1024
          if (u.builder?.person) u.builder.person.heading = u.builder.person.angle = angle
        }
        let reached = Math.hypot(dx, dz) <= length
        let p = reached
          ? { x: Math.round(next.x * 256) / 256, z: Math.round(next.z * 256) / 256 }
          : nativeStep(u, angle, length)
        if (!supportsFollower(w, p)) {
          // A route waypoint can be dry while the diagonal step clips a coastal mask.
          // Both a builder and a direct tree carrier can be returning to a plan.
          // Only slide along the registered route to that same live door.
          const motion = w.pathfinding.people.get(u.id)
          const builderPlan =
            work &&
            'hp' in work &&
            work.id === u.work &&
            work.team === u.team &&
            work.builders?.includes(u.id) &&
            u.builder?.task === BuilderTask.Fetch &&
            u.builder.phase === 1 &&
            work
          const directPlan =
            !u.builder &&
            u.work === null &&
            delivery &&
            u.delivery?.target === delivery.id &&
            delivery
          const plan = builderPlan || directPlan
          const door = plan && buildingOutsidePoint(buildingPose(plan))
          const slide =
            door &&
            motion &&
            motion.goalX === (door.x & 65535) &&
            motion.goalY === (door.y & 65535) &&
            u.cargo > 0 &&
            supportedFetchSlide(u, p, next, point => supportsFollower(w, point))
          if (!slide) {
            clearLivePath(w, u)
            continue
          }
          p = slide
          reached = wrappedDistance(slide, next) === 0
        }
        u.x = p.x
        u.z = p.z
        if (reached) u.path.shift()
        stepLiveRoute(w, u)
      } else if (
        (u.builder?.task === BuilderTask.Leave ||
          (u.builder?.task === BuilderTask.ClearScenery &&
            u.builder.phase === SceneryPhase.Retreat)) &&
        u.builder.person?.speed
      ) {
        const p = nativeStep(u, u.builder.person.heading, u.builder.person.speed)
        if (supportsFollower(w, p)) Object.assign(u, p)
      } else if (target && u.target !== null)
        route(w, u, 'progress' in target ? entrance(w, target) : target)
      else if (work && u.tree === null && !builderActivity(u))
        u.heading = Math.atan2(work.x - u.x, work.z - u.z)
      if (
        u.kind === 'brave' &&
        !u.path.length &&
        u.work === null &&
        u.target === null &&
        u.tree === null &&
        !u.guard &&
        activeOrder?.model !== 30 &&
        !u.native?.guardInputPending
      ) {
        u.idleTurns++
        // Keep computer recruitment on its existing schedule pending the
        // native candidate search and task reservation checks (issue #8).
        const player = w.manaTribes[tribeForTeam(u.team)]?.playerType === 2
        if (u.idleTurns > 16 && (player ? playerHutsDue : (w.turn & 15) === 0)) {
          const hut = w.buildings
            .filter(
              b =>
                b.team === u.team &&
                b.kind === 'hut' &&
                b.hp > 0 &&
                b.progress === 1 &&
                !b.burn &&
                distance(u, b) < 8 &&
                w.units.filter(a => a.work === b.id || a.inside === b.id).length < housing(b)
            )
            .sort((a, b) => distance(a, u) - distance(b, u))[0]
          // Check the chosen home after the existing proximity search. A
          // skipped visit must not redirect this Brave to a more distant Hut.
          if (hut && (!player || playerHutsDue?.has(hut))) {
            const path = route(w, u, entrance(w, hut))
            if (path.length) u.work = hut.id
          }
        }
      } else u.idleTurns = 0
    }
  } finally {
    personPass?.close()
  }
  stepLivePersonHealth(w, hutNewborns)
  for (const { unit: u, previous } of burningPeople) {
    if (u.hp <= 0 && !u.flight) continue
    const person = { ...(u.flight ?? nativePosition(w, u)), burnTrail: u.burnTrail! }
    stepPersonFireTrail(
      person,
      {
        x: short(person.x - previous.x),
        y: short(person.y - previous.y),
        h: short(person.h - previous.h),
      },
      (model, point) => {
        const fx = effect(w, 'trail', browserPosition(point))
        const trail = createSpellTrail(
          w.land,
          point,
          model,
          (w.effectCounter - 1) & 255,
          w.cosmeticRandom
        )
        fx.animation = trail
        fx.sprite = { sequence: model === 3 ? 'blastTrail' : 'blastShot', frame: 0 }
        fx.duration = Infinity
        moveVisual(fx, trail)
        return trail
      }
    )
    u.burnTrail = person.burnTrail
    if (u.native) u.native.burnTrail = u.burnTrail
    if (u.flight) u.flight.burnTrail = u.burnTrail
  }
  for (const [u, target] of contacts.sort((a, b) => a[0].id - b[0].id))
    if (
      u.hp > 0 &&
      target.hp > 0 &&
      u.inside === null &&
      target.inside === null &&
      u.lift === 0 &&
      target.lift === 0 &&
      wrappedDistance(u, target) < 1.7 &&
      !u.fight &&
      !u.casting &&
      !target.casting
    )
      joinBattle(w, u, target)
  stepLiveVehicles(w)
  // The outcome at the start of the next turn still sees these registered
  // people. A checkpoint already contains their state 3 and cell ownership.
  const retire = (u: Unit) =>
    u.hp <= 0 && !u.flight && u.native?.state !== 44 && !newElectrocutionDeaths?.has(u)
  const dead = w.units.filter(retire),
    ordinaryDead = dead.filter(u => !u.ghost)
  for (const u of ordinaryDead) restoreDeadHypnotisedUnit(u, residentPerson(w, u))
  for (const u of ordinaryDead) {
    const victim = tribeForTeam(u.team),
      person = u.fight?.motion ?? u.native ?? u.entry?.person ?? u.builder?.person,
      recorded = person?.damageAttacker,
      attacker = recorded !== undefined && recorded < 4 ? recorded : (u.damageAttacker ?? 255)
    if (victim >= 0 && attacker >= 0 && attacker < 4)
      w.killCredits[attacker][victim] = (w.killCredits[attacker][victim] + 1) & 65535
  }
  for (const u of ordinaryDead.filter(u => u.kind === 'shaman'))
    if (
      w.units.some(a => a.team === u.team && !a.ghost && a.hp > 0) &&
      (u.team === 'blue' || !!w.campaignAIs[tribeForTeam(u.team)]?.reincarnation)
    ) {
      const turns = reincarnationTurns(!supportsFollower(w, u)),
        tribe = tribeForTeam(u.team),
        position = nativePosition(w, u),
        visual = effect(w, 'reincarnation', u)
      w.respawns[tribe] = turns / TURNS_PER_SECOND
      w.respawnPoints[tribe] = { x: u.x, z: u.z }
      if (tribe === 0) {
        w.respawn = w.respawns[tribe]
        w.respawnPoint = w.respawnPoints[tribe]
      } else if (tribe === 1) {
        w.redRespawn = w.respawns[tribe]
        w.redRespawnPoint = w.respawnPoints[tribe]
      }
      visual.duration = Infinity
      visual.height = position.h / 45
      visual.reincarnation = { team: u.team, phase: turns === 333 ? 3 : 0, ground: position.h }
      visual.unit = { team: u.team, kind: u.kind, heading: u.heading }
      setShamanDeathPhase(visual, visual.reincarnation.phase)
      if (u.team === 'blue') requestTutorial(w, 0x1000, REINCARNATION_HINT_STRING_ID)
    }
  for (const u of ordinaryDead) {
    cancelLiveResting(w, u)
    // The state-2 initializer already emitted the splash on contact.
    if (u.native?.state === 3 && u.native.previousState === 2) continue
    const f = effect(w, supportsFollower(w, u) ? 'death' : 'splash', u)
    if (f.kind === 'death') {
      f.unit = { team: u.team, kind: u.kind, heading: u.heading }
      if (u.kind !== 'shaman') {
        const position = nativePosition(w, u)
        f.duration = Infinity
        f.height = position.h / 45
        const wild = u.team === 'wild'
        f.corpse = {
          remaining: reincarnationTurns(wild),
          phase: wild ? 3 : 0,
          ground: position.h,
        }
        setFollowerCorpsePhase(f, f.corpse.phase)
      }
    }
  }
  for (const b of w.buildings.filter(b => b.hp <= 0)) {
    invalidateBuildingTimberSearch(w, b)
    markBuildingTerritory(
      w.land,
      { ...nativePosition(w, b), tribe: tribeForTeam(b.team) },
      w.campaignAIs[tribeForTeam(b.team)]?.defenceRadius ?? 11,
      true
    )
    if (!b.terrainState?.reason && !b.dismantled)
      animateEffectSprite(effect(w, 'death', b), 44, 1224)
  }
  // Native person epilogue decrements the arrival-voice cooldown after its state body.
  for (const u of w.units) {
    if (hutNewborns.has(u)) continue
    const p = u.flight ?? u.fight?.motion ?? u.native ?? u.entry?.person ?? u.builder?.person
    if (p?.marchCooldown) p.marchCooldown--
  }
  // Audio admission follows simulation time, independent of display refresh.
  announceCombatMarches(w.combatMarches, (id, cue) => {
    const unit = w.units.find(u => u.id === id)
    if (unit) sound(w, cue, unit, id)
  })
  removeDeadLiveRoutes(w)
  for (const u of w.units)
    if (retire(u)) {
      // Capture physical owners before ordinary cancellation detaches their roles.
      // Those cancellation whitelists intentionally retain patrols, but a person
      // removed below cannot keep owning any queued or immediate command.
      const retiredPeople = new Set([
        u.native,
        u.fight?.motion,
        u.entry?.person,
        u.builder?.person,
        residentPerson(w, u),
      ])
      if (u.inside !== null) retiredPeople.add(leaveLiveBuilding(w, u))
      cancelLiveBuildingAttack(w, u)
      cancelLiveOrder(w, u)
      cancelBuildingEntry(w, u)
      clearRetiredPersonOrders(w, retiredPeople)
    }
  w.units = w.units.filter(u => !retire(u))
  removeMissingVehiclePassengers(w)
  w.buildings = w.buildings.filter(b => {
    if (b.hp > 0) return true
    // A canceled salvage order can leave a completed Tower below full progress.
    if (b.kind === 'tower' && (b.progress >= 1 || b.dismantlingCompletedTower)) {
      w.spyTowerDirtyTribes = (w.spyTowerDirtyTribes ?? 0) | (1 << tribeForTeam(b.team))
      delete b.dismantlingCompletedTower
    }
    return false
  })
  // The next tribe visit observes this completed object turn's membership.
  rebuildConstructionBuildings(w)
  removeMissingSelectedPeople(w)
  syncLivePersonCells(w)
  syncLandscapeObjects(w)
  cleanBattles(w)
  for (const [tribe, team] of TRIBE_TEAMS.entries()) {
    const legacyRemaining = tribe === 0 ? w.respawn : tribe === 1 ? w.redRespawn : 0,
      remaining = w.respawns[tribe] || legacyRemaining,
      point =
        w.respawnPoints[tribe] ??
        (tribe === 0 ? w.respawnPoint : tribe === 1 ? w.redRespawnPoint : undefined)
    if (remaining > 0) {
      const site = campaignPosition(w, team),
        visual = w.effects.find(f => f.reincarnation?.team === team),
        canSpawn =
          w.units.some(u => u.team === team && !u.ghost) &&
          !w.units.some(u => u.team === team && isShaman(u)),
        step = stepReincarnation(
          Math.round(remaining * TURNS_PER_SECOND),
          canSpawn,
          !supportsFollower(w, point ?? site)
        )
      w.respawns[tribe] = step.remaining / TURNS_PER_SECOND
      if (tribe === 0) w.respawn = w.respawns[tribe]
      else if (tribe === 1) w.redRespawn = w.respawns[tribe]
      if (visual?.reincarnation) {
        setShamanDeathPhase(visual, step.phase)
        if (step.phase === 1) visual.reincarnation.ground = nativePosition(w, visual).h
        visual.height = (visual.reincarnation.ground + step.height) / 45
      }
      if (step.event === 'splash') effect(w, 'splash', point ?? site)
      else if (step.event === 'rise') createReincarnationWave(w, tribe)
      else if (step.event === 'spawn') {
        const u = addUnit(w, team, 'shaman', site)
        if (tribe === w.manaWorld.playerTribe) sound(w, 0x6b, site)
        if (team === 'blue' && !w.selected.length) w.selected = [u.id]
        if (visual) visual.duration = visual.age
      }
      if (!w.respawns[tribe]) {
        w.respawnPoints[tribe] = undefined
        if (tribe === 0) delete w.respawnPoint
        else if (tribe === 1) delete w.redRespawnPoint
      }
    }
  }
  stepSecondaryEffects(w)
  refreshSpyTowerMarkers(w)
  refreshTerrainLights(w) // 0x4ec6f0: lighting follows the completed object turn.
  ageFailedRoutes(w.motionRoutes) // 0x4ec6f0: after object and terrain work.
  // The result overlay remains while followers continue their native celebration.
  // Full progression presentation is still being reconstructed.
  if (w.land.landFlags & 0x2000000) {
    for (let tribe = 1; tribe < w.respawns.length; tribe++) {
      w.respawns[tribe] = 0
      w.respawnPoints[tribe] = undefined
      const visual = w.effects.find(f => f.reincarnation?.team === teamForTribe(tribe))
      if (visual) visual.duration = visual.age
    }
    w.redRespawn = 0
    delete w.redRespawnPoint
    w.status = 'won'
  }
  if (w.land.landFlags & 0x4000000) {
    w.respawn = 0
    delete w.respawnPoint
    const visual = w.effects.find(f => f.reincarnation?.team === 'blue')
    if (visual) visual.duration = visual.age
    w.status = 'lost'
  }
  w.effects = w.effects.filter(f => f.age < f.duration)
  finishVehicleOrdinaryVisits(w)
}
