import type { SpyTowerCoverage } from './spy-tower-markers.ts'
import type { ClearanceState } from './removable-clearance.ts'
import type { ScenerySource, SceneryBirth } from './scenery-provenance.ts'
import type { TimberMotion } from './tornado-timber.ts'
import type { AngelPresentation } from './angel-presentation.ts'
import type { SecondaryEffects } from './secondary-effects.ts'
import type { CapacityPolicy } from './capacity-policy.ts'
import type { LevelStartSite, StartPoint, StartWave } from './level-start.ts'
import type { LiveFormation } from './live-movement.ts'
import type { Footprints } from './footprints.ts'
import type { CombatMarch } from './combat-order-search.ts'
import type { AttackReservation } from './combat-targets.ts'
import type { OrderPool } from './person-orders.ts'
import type { MeleeAttack } from './melee.ts'
import type { UnbuiltPlan, Builder } from './building-workers.ts'
import type { BlastWave } from './blast-wave.ts'
import type { TerrainLights } from './terrain-light.ts'
import type { Replant } from './tree-growth.ts'
import type { createTimberSearches } from './timber-search.ts'
import type { AnimatedUnit } from './animation.ts'
import type { SpellTrail } from './spell-trails.ts'
import type { BuildingSmoke } from './building-smoke.ts'
import type { SceneryFire, BurningTree } from './scenery-fire.ts'
import type { BuildingDebris } from './building-debris.ts'
import type { Lightning } from './lightning.ts'
import type { LandBridge } from './land-bridge.ts'
import type { Flatten } from './flatten.ts'
import type { Erosion } from './erosion.ts'
import type { Swamp } from './swamp.ts'
import type { Firestorm } from './firestorm.ts'
import type { Earthquake } from './earthquake.ts'
import type { Volcano } from './volcano.ts'
import type { VolcanoFlight } from './volcano-flight.ts'
import type { ConvertWild } from './convert-wild.ts'
import type { Tornado } from './tornado.ts'
import type { createLivePathfinding } from './live-pathfinding.ts'
import type { LivePerson } from './live-people.ts'
import type { ObjectCells } from './object-cells.ts'
import type { BuildingEntry, BuildingAdmission } from './live-building-entry.ts'
import type { MotionRoutes } from './person-routes.ts'
import type { NativeTerrain } from './native-terrain.ts'
import type { Territory } from './territory.ts'
import type { TribeTurnState, OutcomeWorld } from './tribe-turns.ts'
import type { RegisteredBuilding, SceneryShapePose } from './building-shapes.ts'
import type { BuildingTerrain } from './building-terrain.ts'
import type { SinkingBuilding } from './building-sinking.ts'
import type { TreeSubmergence } from './tree-submergence.ts'
import type { BuildingBurn, DamageBuilding, BuildingPlan } from './building-damage.ts'
import type { ManaWorld, ManaTribe } from './mana.ts'
import type { TribeCasting } from './spell-casting.ts'
import type { SpellTargetScan } from './computer-spells.ts'
import type { ComputerQueue } from './computer.ts'
import type { Flyby } from './flyby.ts'
import type { ScriptState } from './popscript.ts'
import type { WorshipState } from './worship.ts'
import type { ModelMorph } from './morph.ts'
import type { StoneHeadAnimation } from './stone-head-animation.ts'
import type { MessageState } from './messages.ts'
import type { VaultTask } from './vault.ts'
import type { UnitKind } from './unit-kinds.ts'
import type { Armageddon } from './armageddon.ts'
import type { BuildingAcquisitionSource } from './building-acquisition-source.ts'
import type { OrdinaryWorshipSource } from './worship-acquisition-source.ts'
import type { WorshipAcquisitionRuntime } from './worship-acquisition-runtime.ts'

export const TRIBE_TEAMS = ['blue', 'red', 'yellow', 'green'] as const
export type TribeTeam = (typeof TRIBE_TEAMS)[number]
export type Team = TribeTeam | 'wild'
export const teamForTribe = (tribe: number): Team =>
  tribe === -1 || tribe === 255 ? 'wild' : (TRIBE_TEAMS[tribe] ?? 'wild')
export const tribeForTeam = (team: Team) => (team === 'wild' ? -1 : TRIBE_TEAMS.indexOf(team))
// Native vehicle +0x2f; old checkpoints have only the real/count owner.
export const vehicleApparentTribe = (vehicle: Pick<Vehicle, 'team' | 'apparentTribe'>) =>
  vehicle.apparentTribe ?? tribeForTeam(vehicle.team)
export const animationTeam = (team: Team): 'blue' | 'red' | 'wild' =>
  team === 'yellow' || team === 'green' ? 'red' : team
export type BuildingKind =
  | 'hut'
  | 'camp'
  | 'tower'
  | 'temple'
  | 'spyHut'
  | 'firewarriorHut'
  | 'boatHouse'
  | 'balloonHut'
  | 'prison'
export type Spell =
  | 'blast'
  | 'convertWild'
  | 'hypnotise'
  | 'ghostArmy'
  | 'lightning'
  | 'bridge'
  | 'flatten'
  | 'erosion'
  | 'swamp'
  | 'firestorm'
  | 'earthquake'
  | 'angel'
  | 'volcano'
  | 'tornado'
  | 'shield'
  | 'invisibility'
  | 'armageddon'
  | 'bloodlust'
  | 'teleport'
  | 'swarm'
export type Point = { x: number; z: number }
export type Fight = {
  group: number
  opponent: number
  action: 'encounter' | 'approach' | 'ready' | 'attack' | 'strike' | 'special' | 'recoil' | 'push'
  started: number
  remaining?: number
  animation?: MeleeAttack | 'recoil' | 'walk' | 'idle'
  knockback?: boolean
  // Only attacks entered with a native pose own it; legacy active saves keep fallback.
  nativeAttackAnimation?: boolean
  // A processed recoil entry owns its phase through the following push/approach.
  nativeRecoilAnimation?: boolean
  motion?: LivePerson
}
export type NativePoint = { x: number; y: number; h: number }
export type Vehicle = NativePoint & {
  // Native allocation/visit byte. Missing in legacy checkpoints means unknown.
  counter?: number
  // Snapshot of the reward's immediate visit, not an ordinary vehicle controller.
  rewardInitialization?: import('./vehicle-reward.ts').BoatRewardInitialization
  // Native apparent owner (+0x2f); team retains real count owner (+0xa1).
  apparentTribe?: number
  id: number
  class: 4
  model: number
  team: Team
  physics: number
  speed: number
  navigationFlags: number
  passengerCount: number
  passengers: number[]
  reservation: number
  turnAngle: number
  turnY: number
  heading: number
  active: boolean
  life: number
  destructionState: 0 | 5 | 6
}
export type Projectile = {
  id: number
  spell: Spell
  team: Team
  caster: number
  target: Point
  source: Point
  position: NativePoint
  destination: NativePoint
  origin: NativePoint
  phase: 'windup' | 'flying' | 'arrived'
  remaining: number
  turns: number
  visuals: Effect[]
  // Optional for legacy/ground casts. Parent spell and shot clear identity independently.
  blastTarget?: {
    personId: number | null
    shotPersonId: number | null
    destination: NativePoint
  }
  fireball?: boolean
}
export type AngelState = {
  presentation?: AngelPresentation
  phase: 'seeking' | 'striking' | 'dying'
  target: number | null
  heading: number
  timer: number
  lifetime: number
}
export type Battle = Point & {
  id: number
  members: number[]
  angle: number
  // Class 10 model 8 starts at zero. The globe reads bit 2 of this local byte.
  markerCounter?: number
  encounter?: [number, number]
  encounterBuilding?: number
  slots?: number[]
  tribes?: number[]
  center?: number
  winner?: number
  attackReservation?: AttackReservation
}
export type Unit = Point & {
  // Raw person byte +0x7f. Its Mission 12 script mutation is known; the later consumer is not.
  nativeFlags7f?: number
  // Numbered follower-group membership (native person +0x7a bits 1..6) and bit 0,
  // the previous-order selection snapshot recalled by Shift+Backspace. Kept on
  // the unit rather than its replaceable native records; absent means none.
  groups?: number
  attackReservation?: AttackReservation
  damageAttacker?: number
  supportHeight?: number
  entry?: BuildingEntry
  resident?: { building: number; slot: number; person: LivePerson }
  native: LivePerson | null
  burnTrail?: number
  flight?: LivePerson
  vault: VaultTask | null
  id: number
  team: Team
  kind: UnitKind
  hp: number
  path: Point[]
  target: number | null
  cooldown: number
  work: number | null
  inside: number | null
  cargo: number
  tree: number | null
  harvest?: { remaining: number }
  delivery?: { target: number }
  builder?: Builder & { person?: LivePerson }
  timer: number
  guard: boolean
  lift: number
  idleTurns: number
  heading: number
  fighting: boolean
  directWait?: { target: number; turn: number; frame: number }
  directFire?: { target: number; projectile: number; turn: number }
  fight: Fight | null
  casting: { spell: Spell; point: Point; remaining: number } | null
  shield?: number
  bloodlust?: number
  invisibility?: number
  hypnotise?: { originalTeam: Team; remaining: number; counter: number }
  ghost?: boolean
}
export type Building = Point & {
  attackReservation?: AttackReservation
  admission?: BuildingAdmission
  dismantled?: boolean
  dismantlingCompletedTower?: true
  id: number
  anchor?: { x: number; y: number }
  object?: number
  team: Team
  kind: BuildingKind
  hp: number
  progress: number
  timer: number
  boatLaunched?: boolean
  boatTimber?: number
  boatWorkpiece?: { counter: number; stage: number } | null
  foundation: number
  level: number
  logs: number
  upgrade: number
  upgrading: boolean
  angle: number
  counter: number
  preparation?: UnbuiltPlan & { height: number; alternateHeight: number; work: number }
  builders?: number[]
  birthPending?: boolean
  woodUnavailable?: boolean
  timberSearch?: number
  damageState:
    | (DamageBuilding & {
        plan: BuildingPlan
        renderFlags: number
        tilt: number
        roll: number
        remaining: number
      })
    | null
  burn?: BuildingBurn
  attackTaskMember?: number
  // Class 7/model 83 is attached to its Boat House until the lane clears.
  dockLaneStart?: number | null
  terrainState?: BuildingTerrain & { dirty: boolean }
  shake?: number
  shakeOrigin?: number
}
export type Shrine = Point &
  WorshipState & {
    triggerSlot?: number
    verifiedDecorationSlot?: number | null
    // First linked release turn while the successor Stone Head rises.
    riseStartTurn?: number
    id: number
    kind:
      | Spell
      | 'bridgeEffect'
      | 'erosionEffect'
      | 'flattenEffect'
      | 'volcanoEffect'
      | 'linkedEffects'
      | 'vault'
      | 'boat'
      | 'mana'
      | 'inert'
      | 'angel'
    reward?:
      | Spell
      | 'camp'
      | 'tower'
      | 'temple'
      | 'spyHut'
      | 'firewarriorHut'
      | 'boatHouse'
      | 'balloonHut'
      | 'mana'
    rewards?: NonNullable<Shrine['reward']>[]
    bridgeStart?: Point
    bridgeTarget?: Point
    effectTarget?: Point
    effectTargets?: Point[]
    earthquakeTargets?: Point[]
    lightningTargets?: Point[]
    firestormTargets?: Point[]
    volcanoTargets?: Point[]
    linkedTrees?: { x: number; z: number; model: number; authoredSlot?: number }[]
    linkedShrine?: Shrine
    rewardVehicle?: number
    rewardMana?: number
    rewardModel?: number
    rewardDelay?: number
    rewardRecipient?: number
    ordinarySpellReward?: OrdinaryWorshipSource
    // Completed local-player worship sample consumed by automatic panel presentation.
    panelActivity?: { turn: number; count: number }
    angelTarget?: Point
    nextSlot: number
    slotTimer: number
    range: number
    followers: number
    name: string
    progress: number
    duration: number
    uses: number
    forced: boolean
    mode?: number
    model: number
    morph: ModelMorph | null
    descent?: { height: number; wait: number }
    // Undefined legacy saves lazily derive only an authored model45 family; null is unsupported.
    stoneHead?: StoneHeadAnimation | null
    knowledgeGlow?: AnimatedUnit & { displayedFrame: number }
    angle: number
    shake?: number
    shakeOrigin?: number
  }
export type Tree = Point & {
  authoredSlot?: number | null
  sceneryBirth?: SceneryBirth
  timberMotion?: TimberMotion
  id: number
  logs: number
  model: number
  flags4?: number
  reservations?: number
  reservationTimer?: number
  burn?: BurningTree
  submergence?: TreeSubmergence
  counter?: number
  timberAge?: number
  growth?: number
  shake?: number
  shakeOrigin?: number
}
export type SoundEvent = Point & {
  serial: number
  cue: number
  turn: number
  owner?: number
  timberWorker?: number
  stop?: boolean
}
export type Effect = Point & {
  id: number
  team?: Team
  kind:
    | Spell
    | 'birth'
    | 'hit'
    | 'death'
    | 'splash'
    | 'trail'
    | 'buildingSmoke'
    | 'debris'
    | 'fire'
    | 'sinking'
    | 'blastWave'
    | 'orderMarker'
    | 'reincarnation'
    | 'gift'
    | 'volcanoChild'
    | 'firewarriorShot'
    | 'angel'
  height?: number
  sprite?: { sequence: string; frame: number; fixed?: boolean }
  animation?: (AnimatedUnit & { displacement?: { x: number; y: number; h: number } }) | SpellTrail
  lightning?: Lightning
  smoke?: BuildingSmoke
  debris?: BuildingDebris
  fire?: SceneryFire
  sinking?: SinkingBuilding & { stage: number }
  wave?: BlastWave
  startConversionLink?: number
  reincarnationWave?: StartWave & { tribe: number; mode: 2 }
  turnsRemaining?: number
  groundVersion?: number
  age: number
  duration: number
  unit?: Pick<Unit, 'team' | 'kind' | 'heading'>
  corpse?: { remaining: number; phase: number; ground: number; displayedFrame?: number }
  bridge?: LandBridge
  flatten?: Flatten
  erosion?: Erosion
  swamp?: Swamp
  firestorm?: Firestorm
  earthquake?: Earthquake
  fault?: import('./live-fault.ts').FaultComponent
  volcano?: Volcano
  volcanoFlight?: VolcanoFlight
  volcanoTrail?: number
  convertWild?: ConvertWild
  ghostArmy?: true
  armageddon?: Armageddon
  tornado?: Tornado
  swarm?: { tribe: number; remaining: number; applied: boolean }
  teleport?: { visits: number; target: NativePoint }
  reincarnation?: { team: Team; phase: number; ground: number; displayedFrame?: number }
  firewarriorShot?: {
    source: number
    target: number
    attacker: number
    remaining: number
    point?: boolean
    tower?: boolean
    bloodlust?: boolean
    impact?: boolean
    destination?: NativePoint
  }
  angel?: AngelState
}
export type Gift = Effect & {
  kind: 'gift'
  reward:
    | Spell
    | 'camp'
    | 'tower'
    | 'temple'
    | 'spyHut'
    | 'firewarriorHut'
    | 'boatHouse'
    | 'balloonHut'
    | 'vault'
    | 'mana'
  amount?: number
  recipient?: number
  rewardModel?: number
  buildingAcquisition?: BuildingAcquisitionSource & { completedTurn: number; serial: number }
  vaultKnowledgeHead?: number
  ordinaryWorship?: OrdinaryWorshipSource & { completedTurn: number; serial: number }
  remaining: number
  phase: number
  frame: number
}
export type CampaignAI = ScriptState &
  ComputerQueue & {
    states: number
    flags: number
    enemyTribe: number
    defencePosition: number
    defenceRadius: number
    task9a: number
    task9b: number
    spellEntries: { model: number; mana: number; range: number; people: number; mode: number }[]
    reincarnation: boolean
    includeIncompleteBuildings: boolean
    timberSearch?: { inner: number; outer: number; center: number }
    pendingCommands: { opcode: number; args: number[] }[]
    trainingSelections: number[][]
    // Previous completed object turn's class-2 membership; retain object aliases.
    constructionBuildings?: Building[]
  }

export type World = {
  // Persist owned low-bit coverage so an ejection just after a restore can clear it.
  spyTowerDirtyTribes?: number
  spyTowerMarkers?: SpyTowerCoverage[]
  clearance?: ClearanceState
  scenerySource?: ScenerySource
  capacityPolicy: CapacityPolicy
  objectCells: ObjectCells
  marching: LiveFormation[]
  combatMarches: CombatMarch[]
  lastOrderTurn: number
  lastOrderCell?: number
  buildingOrders: OrderPool
  motionRoutes: MotionRoutes
  pathfinding: ReturnType<typeof createLivePathfinding>
  timberSearches: ReturnType<typeof createTimberSearches>
  ai: CampaignAI
  campaignAIs: (CampaignAI | null)[]
  activeCampaignTribe: number
  messages: MessageState
  flyby: Flyby
  drawMode: number
  /** Authored person and building slots held back until their trigger fires. */
  tutorialTemplates?: number[]
  /** Turn the final section returned, before the next CPSCR057 ending poll. */
  tutorialLessonsCompleted?: number
  tutorialStoneRead?: number
  tutorialVaultUsed?: number
  tutorialTower?: {
    cleared: number
    worshipped?: number
    heightStep?: number
    firstWalk?: number
    secondWalk?: number
    fourthReleased?: number
    lastCleared?: number
    returnWorshipped?: number
  }
  tutorialHousing?: { built: number; occupied?: number }
  tutorialHighlight?: 2 | 41
  tutorialPanelRequest?: 'buildings' | 'spells' | 'followers'
  tutorialCameraRequest?: { x: number; y: number; angle: number }
  inputMask: number
  lastMessage: number
  campaignTimer: number | null
  spellCasts: number[][]
  killCredits: number[][]
  gifts: Gift[]
  giftCounts: Record<Spell, number>
  // Active native gift markers; absence preserves pre-split checkpoint behavior.
  giftStocks?: Partial<Record<Spell, number>>
  land: NativeTerrain & Territory
  landVersion: number
  lights: TerrainLights
  lightView: { x: number; y: number }
  lightRevision: number
  buildingFootprints: Map<number, RegisteredBuilding & { plan: boolean }>
  sceneryShadows: Map<number, SceneryShapePose>
  spellScan: SpellTargetScan
  spellScans: SpellTargetScan[]
  castingTribes: TribeCasting[]
  manaWorld: ManaWorld
  manaTribes: (ManaTribe & TribeTurnState)[]
  routeNotice:
    | ({
        serial: number
        cell?: number
      } & (
        | { flags: 0x200000; message: 603 }
        | { flags: 0x8000; message: 597 }
        | { flags: 0x8000000; message: 609 }
      ))
    | null
  tribeCount: number
  levelFlags2: number
  outcome: Omit<OutcomeWorld, 'turn' | 'landFlags' | 'playerTribe'> & {
    cameraTribe: number | null
    cameraRequest: number
    cameraPlaying: boolean
    completedLevel: number | null
    skyCounter: number
  }
  terrain: number[]
  terrainVersion: number
  units: Unit[]
  // Native class-4 allocation seed; legacy history cannot be inferred from IDs.
  vehicleAllocationSeed?: number
  boatWorkpieceSeed?: number
  vehicles: Vehicle[]
  buildings: Building[]
  effects: Effect[]
  projectiles: Projectile[]
  shrines: Shrine[]
  trees: Tree[]
  replants: Replant[]
  indexedSearch: Uint8Array
  fights: Battle[]
  levelStart: LevelStartSite[]
  levelStartStoneSound: number
  stoneDescent?: { tribe: number; firstTurn: number; heights: (number | null)[] }[]
  reincarnationSites: (StartPoint | null)[]
  sounds: SoundEvent[]
  soundSerial: number
  mana: number
  wood: number
  shots: Record<Spell, number>
  charging: boolean
  // Player-0 primary knowledge only, not placement/HUD availability. New Worlds
  // own these bits; absence in an existing checkpoint means unknown, not false.
  unlockedHut?: boolean
  unlockedGuardPost?: boolean
  unlockedCamp: boolean
  unlockedTower: boolean
  unlockedTemple: boolean
  unlockedSpyHut: boolean
  unlockedFirewarriorHut: boolean
  unlockedBoatHouse: boolean
  unlockedBalloonHut: boolean
  time: number
  turn: number
  attackAlert: number
  attackCell: number
  musicActivity: number
  pendingTime: number
  randomState: number
  cosmeticRandom: { randomState: number }
  worshipAcquisition: WorshipAcquisitionRuntime
  // One pending manual Spy discovery (native one-slot tribe command); checkpointed.
  spyDiscovery: { id: number } | null
  effectCounter: number
  secondaryEffects: SecondaryEffects
  nextId: number
  footprints: Footprints
  selected: number[]
  orderCursor: number
  // 'guardPost' is the building-panel model-17 placement tool (#1010).
  mode: Spell | BuildingKind | 'guardPost' | null
  // Tribe +0xc5c Guard Post chain index per tribe: 0 starts a new guard,
  // later Ctrl/Alt posts extend a route (004ba9b0). Reset by tribe command 0x7a.
  guardPostChain: number[]
  buildingDirections: Record<BuildingKind, number>
  paused: boolean
  speed: number
  message: string
  messageUntil: number
  // Only present while the current status belongs to an acknowledged order.
  orderAnnouncementSerial?: number
  status: 'playing' | 'won' | 'lost'
  respawn: number
  redRespawn: number
  respawnPoint?: Point
  redRespawnPoint?: Point
  respawns: number[]
  respawnPoints: (Point | undefined)[]
  stats: { built: number; cast: number; bridges: number; trained: number; battlesWon: number[] }
}
