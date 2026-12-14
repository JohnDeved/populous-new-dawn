import { measurePointerQuery, type PointerFrameMetrics } from './pointer-frame-metrics.ts'
import type { GameScene } from './scene.ts'
import { buildingInsidePoint, buildingPose } from './building-shapes.ts'
import { browserPosition, effect, nativePosition, type Point } from './model.ts'
import { ownedSwampAt } from './swamp-removal.ts'
import { retainedBuildingPanel } from './building-panels.ts'
import { buildingControlEnabled, buildingControls, isBuildingControl } from './building-focus.ts'
import { isShaman, SPELLS } from './world-rules.ts'
import { population, populationLimit } from './world-state.ts'
import { spellHudVisibility } from './spell-visibility.ts'
import type { Spell } from './world-types.ts'
import {
  stepTooltip,
  showRouteTooltip,
  tooltipPalette,
  worldTooltipObject,
  type TooltipObject,
} from './tooltips.ts'
import {
  acquireForcedTooltip as acquireForced,
  createTooltipController,
  createTooltipSession,
  finishOrdinaryTooltip,
  resetTooltipController,
  sampleTooltipFrontend,
  visitBlankCellTooltip,
  visitHudTooltip,
  visitObjectTooltip,
  type HudTooltip,
} from './tooltip-controller.ts'

export interface TooltipInputSample {
  pointer: { clientX: number; clientY: number } | null
  object: TooltipObject | null
  picked: number | null
  cell: number | null
  inspectionTarget: number | null
  route:
    | 'world'
    | 'hud'
    | 'outside'
    | 'unmapped-hud'
    | 'unmapped-object'
    | 'unmapped-cell'
    | 'unmapped-panel'
    | 'message'
  hud: HudTooltip | null
  message: number
}
export interface TooltipInspectionInput {
  kind: 'down' | 'up'
  pointerId: number
  target: number
  cell: number | null
}

export function getTooltipController(scene: GameScene) {
  return (scene.tooltipController ??= createTooltipController(
    scene.tooltip,
    (scene.tooltipSession ??= createTooltipSession())
  ))
}
const packedCell = (point: { x: number; y: number }) => ((point.x >> 8) & 254) | (point.y & 0xfe00)

function tooltipObject(scene: GameScene, id: number): TooltipObject | null {
  const object = worldTooltipObject(scene.world, id)
  if (object) {
    const { x, z, type, model, owner, tutorial, head } = object
    return { id, x, z, type, model, owner, tutorial, head }
  }
  const tree = scene.world.trees.find(
    candidate =>
      candidate.id === id && candidate.logs >= 1 && candidate.model >= 1 && candidate.model <= 6
  )
  return tree
    ? { id, x: tree.x, z: tree.z, type: 5, model: tree.model, owner: -1, tutorial: 0, head: null }
    : null
}

function hutCell(scene: GameScene, id: number) {
  const building = scene.world.buildings.find(candidate => candidate.id === id && candidate.hp > 0)
  return building ? packedCell(buildingInsidePoint(buildingPose(building))) : null
}

function blankCell(scene: GameScene, cell: number) {
  const index = (cell >> 9) * 128 + ((cell & 255) >> 1)
  return !(scene.world.land.flags[index] & (0x400 | 0x10000 | 0x4000000))
}
function inspectionTarget(scene: GameScene, picked: number | null, cell: number | null) {
  const building = scene.world.buildings.find(
    b =>
      b.id === picked &&
      retainedBuildingPanel(b, scene.world.manaWorld.playerTribe) &&
      b.team === 'blue' &&
      b.hp > 0
  )
  if (building) return building.id
  if (picked !== null || cell === null) return null
  const index = (cell >> 9) * 128 + ((cell & 255) >> 1),
    id = scene.world.land.buildingIds[index] & 1023
  return (
    scene.world.buildings.find(
      b =>
        b.id === id &&
        retainedBuildingPanel(b, scene.world.manaWorld.playerTribe) &&
        b.team === 'blue' &&
        b.hp > 0
    )?.id ?? null
  )
}

// The original HUD key is a live allocated control slot, not its action number.
// A mounted DOM control supplies the equivalent equality/lifetime relationship.
function hudOwner(scene: GameScene, element: Element) {
  scene.tooltipHudOwners ??= new WeakMap()
  let owner = scene.tooltipHudOwners.get(element)
  if (!owner) {
    scene.tooltipHudSerial = (scene.tooltipHudSerial ?? 0) + 1
    owner = `hud:${scene.tooltipHudSerial}`
    scene.tooltipHudOwners.set(element, owner)
  }
  return owner
}

// English IDs requested by 0044b130. The last four models are not in ID order.
const spellHelp = {
  blast: 814,
  lightning: 815,
  tornado: 816,
  swarm: 817,
  invisibility: 818,
  hypnotise: 819,
  firestorm: 820,
  ghostArmy: 821,
  erosion: 822,
  swamp: 823,
  bridge: 824,
  angel: 825,
  earthquake: 826,
  flatten: 827,
  volcano: 828,
  convertWild: 829,
  shield: 830,
  teleport: 831,
  armageddon: 832,
  bloodlust: 833,
} as const satisfies Record<Spell, number>

// 0044b130 dispatches the same tab help whether the panel is open or closed.
function hudTooltipText(scene: GameScene, control: string | null) {
  if (!control) return null
  const { strings } = tooltipPalette
  switch (control) {
    case 'buildings':
      return strings[754]
    case 'spells':
      return strings[755]
    case 'followers':
      return strings[756]
    case 'nearby':
      return strings[758]
    case 'shaman':
    case 'shaman-health': {
      const shaman = scene.world.units.find(u => u.team === 'blue' && isShaman(u))
      if (!shaman || shaman.hp <= 0) return ''
      return strings[control === 'shaman' ? 759 : 968]
    }
    case 'mana':
      return strings[966]
    case 'population':
      // 0044d5d2 uses global meter counts, excluding the Shaman from both.
      return strings[761]
        .replace('%d', String(Math.max(0, population(scene.world, 'blue') - 1)))
        .replace('%d', String(Math.max(0, populationLimit(scene.world, 'blue') - 1)))
    case 'brave':
      return strings[762]
    case 'warrior':
      return strings[763]
    case 'firewarrior':
      return strings[764]
    case 'preacher':
      return strings[765]
    case 'spy':
      return strings[766]
  }
  if (isBuildingControl(control))
    return buildingControlEnabled(scene.world, control) ? strings[buildingControls[control][0]] : ''
  const spell = SPELLS.find(s => s.id === control)
  if (!spell) return null
  const visibility = spellHudVisibility(scene.world, spell)
  if (visibility === 'hidden') return ''
  return strings[visibility === 'undiscovered' ? 834 : spellHelp[spell.id]]
}

export function publishTooltipInput(
  scene: GameScene,
  geometryChanged = true,
  metrics?: PointerFrameMetrics,
  terrainPick?: Point | null
) {
  const pointer = scene.navigationPointer
      ? { clientX: scene.navigationPointer.x, clientY: scene.navigationPointer.y }
      : scene.pointerScreen,
    hit = pointer && document.elementFromPoint?.(pointer.clientX, pointer.clientY),
    hud = hit?.closest('[data-tooltip-hud]'),
    panel = hit?.closest('.training-panel,.person-panel'),
    message = hit?.closest<HTMLElement>('[data-message-serial]'),
    sample: TooltipInputSample = {
      pointer,
      object: null,
      picked: null,
      cell: null,
      inspectionTarget: null,
      route: 'outside',
      hud: null,
      message: 0,
    }
  const control = hud?.getAttribute('data-tooltip-hud') ?? null
  // 004a1170 and 0044b130 retain dwell for an empty model 7 slot, but reset
  // it on every visit while the local tribe hides the Shaman.
  const hiddenShaman =
    (control === 'shaman' || control === 'shaman-health') &&
    !!(scene.world.castingTribes[0].flags & 0x80000)
  const text = hiddenShaman ? '' : hudTooltipText(scene, control)
  if (hud && text !== null) {
    sample.route = 'hud'
    sample.hud = {
      owner: hudOwner(scene, hud),
      text,
      repeatable: !hiddenShaman,
      enabled: !hiddenShaman,
    }
  } else if (message) {
    sample.route = 'message'
    sample.message =
      scene.world.messages.slots.findIndex(
        entry => entry?.serial === Number(message.dataset.messageSerial)
      ) + 1
  } else if (panel) sample.route = 'unmapped-panel'
  else if (hit?.closest('aside')) sample.route = 'unmapped-hud'
  else if (scene.pointerScreen) {
    sample.route = 'world'
    const previous = scene.tooltipInput,
      reuse =
        !geometryChanged &&
        previous &&
        ['world', 'unmapped-cell', 'unmapped-object'].includes(previous.route),
      id = reuse
        ? previous.picked
        : metrics
          ? measurePointerQuery(metrics, 'object', () =>
              scene.picking.pick(scene.pointerScreen!, metrics)
            )
          : scene.picking.pick(scene.pointerScreen)
    sample.picked = id
    sample.object = id === null ? null : tooltipObject(scene, id)
    if (reuse) sample.cell = previous.cell
    else if (id !== null) sample.cell = hutCell(scene, id)
    if (id !== null && !sample.object) sample.route = 'unmapped-object'
    if (!reuse && sample.cell === null) {
      // Share only the ordinary terrain query from this pointer update, including misses.
      let ground = terrainPick
      if (metrics?.interaction && ground !== undefined) metrics.interaction.sharedTerrain = true
      if (ground === undefined)
        ground = metrics
          ? measurePointerQuery(metrics, 'terrain', () => scene.pick(scene.pointerScreen!, metrics))
          : scene.pick(scene.pointerScreen)
      if (ground) sample.cell = packedCell(nativePosition(scene.world, ground))
    }
    sample.inspectionTarget = inspectionTarget(scene, id, sample.cell)
    if (!sample.object && sample.cell !== null && !blankCell(scene, sample.cell))
      sample.route = 'unmapped-cell'
  }
  scene.tooltipInput = sample
}

export function cancelTooltipInspection(scene: GameScene) {
  if (scene.tooltipInspectionInputs) scene.tooltipInspectionInputs.length = 0
  scene.objectPanels?.releaseBuildingInspection?.()
}

function explicitAdmission(scene: GameScene) {
  return (
    scene.world.status === 'playing' &&
    !scene.world.paused &&
    !scene.world.inputMask &&
    !scene.world.mode &&
    !scene.world.selected.length &&
    !scene.overviewActive &&
    !scene.overviewStage &&
    !document.hidden &&
    !document.querySelector('dialog[open]')
  )
}

export function queueBuildingInspection(
  scene: GameScene,
  event: PointerEvent,
  kind: 'down' | 'up',
  target = 0
) {
  if (event.button !== 2) return
  scene.tooltipInspectionInputs ??= []
  const inputs = scene.tooltipInspectionInputs
  if (kind === 'up') {
    inputs.push({ kind: 'up', pointerId: event.pointerId, target, cell: null })
    return
  }
  if (
    !explicitAdmission(scene) ||
    event.shiftKey ||
    event.ctrlKey ||
    event.altKey ||
    event.metaKey
  ) {
    cancelTooltipInspection(scene)
    return
  }
  if (event.currentTarget !== scene.renderer.domElement) return
  if (!target && scene.picking.pick(event) !== null) return
  const direct = hutCell(scene, target)
  const ground = direct === null ? scene.pick(event) : null
  const point = ground && nativePosition(scene.world, ground)
  const cell = direct ?? (point ? packedCell(point) : null)
  const id = inspectionTarget(scene, target || null, cell)
  if (id !== null) inputs.push({ kind: 'down', pointerId: event.pointerId, target: id, cell })
  else if (!target && point) {
    // 0047ae00 tries the owned Swamp only after object and building misses.
    // 0049a220 uses the unsnapped cursor bytes, unlike the building cell.
    const trap = ownedSwampAt(scene.world, point)
    if (!trap?.swamp || trap.swamp.remaining <= 0) return
    scene.objectPanels.open(trap.id)
    effect(scene.world, 'orderMarker', browserPosition(trap.swamp.center))
    scene.onSound(0x6a)
  }
}

export function acquireForcedTooltip(
  scene: GameScene,
  object: TooltipObject | null,
  duration: number
) {
  const owner = getTooltipController(scene),
    hadRoute = !!scene.world.routeNotice
  // A later forced request also replaces a route request not yet visited.
  scene.world.routeNotice = null
  owner.routeNotice = null
  acquireForced(owner, scene.tooltip, object, duration)
  if (hadRoute) scene.onChange()
}

export function updateTooltipController(scene: GameScene, now: number) {
  const owner = getTooltipController(scene),
    state = scene.tooltip
  if (scene.world.routeNotice && owner.routeNotice !== scene.world.routeNotice) {
    resetTooltipController(owner, state)
    owner.routeNotice = scene.world.routeNotice
    showRouteTooltip(state, owner.routeNotice.cell, 24, owner.routeNotice.message)
  }
  const routeActive = !!owner.routeNotice,
    sample = scene.tooltipInput,
    picked = sample?.picked,
    object = picked === null || picked === undefined ? null : tooltipObject(scene, picked),
    currentInspection = sample ? inspectionTarget(scene, sample.picked, sample.cell) : null,
    modal = !!document.querySelector('dialog[open]'),
    blocked = modal || !!scene.world.inputMask || scene.overviewActive || !!scene.overviewStage,
    ordinary =
      !blocked &&
      !scene.world.mode &&
      !scene.world.selected.length &&
      scene.world.status === 'playing',
    entryRemaining = state.remaining,
    inspection: string[] = []
  if (
    !blocked &&
    sample &&
    (sample.route.startsWith('unmapped-') || sample.route === 'message') &&
    !owner.unsupportedHistory.includes(sample.route)
  )
    owner.unsupportedHistory.push(sample.route)
  state.draw = 0
  sampleTooltipFrontend(owner, now)
  if (!blocked) {
    owner.owners.message = sample?.message ?? 0
    if (!routeActive) visitHudTooltip(owner, state, sample?.hud ?? null)
  }
  const handled = stepTooltip(
    state,
    !routeActive && !!worldTooltipObject(scene.world, state.target),
    24
  )
  let route: string = sample?.route ?? 'outside'
  if (blocked) route = 'blocked'
  if (handled) route = 'forced'
  let firstDisplay: number | null = null
  if (handled && !state.remaining) {
    const expiredRoute = owner.routeNotice && owner.routeNotice === scene.world.routeNotice
    if (expiredRoute) scene.world.routeNotice = null
    owner.routeNotice = null
    resetTooltipController(owner, state)
    if (expiredRoute) {
      scene.onChange()
      // Publication can revoke this Scene before the panel/output work below.
      if (!scene.isCurrent()) return
    }
  }
  if (!handled && ordinary && !sample?.hud) {
    const worldRoute =
      sample && ['world', 'unmapped-cell', 'unmapped-object'].includes(sample.route)
    if (worldRoute && object) {
      route = 'object'
      if (visitObjectTooltip(owner, state, object)) {
        firstDisplay = object.id
        inspection.push(scene.objectPanels.inspectBuilding(object.id, 'hover'))
      }
    } else if (worldRoute && sample.cell !== null && blankCell(scene, sample.cell)) {
      route = 'cell'
      visitBlankCellTooltip(owner, state, sample.cell)
    } else if (worldRoute && sample.cell !== null) {
      route = 'unmapped-cell'
      if (!owner.unsupportedHistory.includes(route)) owner.unsupportedHistory.push(route)
    } else if (sample?.route === 'world' && sample.picked === null) route = 'no-handler'
    if (route === 'object' || route === 'cell' || route === 'outside' || route === 'no-handler')
      finishOrdinaryTooltip(owner, state)
  } else if (!handled && !blocked && sample?.hud) finishOrdinaryTooltip(owner, state)

  if (!explicitAdmission(scene)) cancelTooltipInspection(scene)
  const pending = scene.tooltipInspectionInputs?.splice(0) ?? []
  for (const event of pending) {
    if (event.kind === 'up') {
      scene.objectPanels.releaseBuildingButton(event.pointerId)
      inspection.push('release')
    } else if (
      explicitAdmission(scene) &&
      sample &&
      ['world', 'unmapped-cell', 'unmapped-object'].includes(sample.route) &&
      currentInspection === event.target &&
      sample.cell === event.cell
    ) {
      inspection.push(scene.objectPanels.inspectBuilding(event.target, 'explicit', event.pointerId))
      const building = scene.world.buildings.find(candidate => candidate.id === event.target)!
      // 0047ae00 -> 004afff0 keeps feedback after the allocation attempt, even
      // on capacity failure. Keep the existing browser coordinate/marker adapter;
      // native packed-plan placement and physical allocation are separate limits.
      effect(
        scene.world,
        'orderMarker',
        browserPosition(buildingInsidePoint(buildingPose(building)))
      )
      scene.onSound(0x6a)
    } else inspection.push('cancel-stale')
  }
  // A paused route visit owns the warning countdown only.
  if (!scene.world.paused) {
    if (!blocked) scene.objectPanels.renewBuildingInspection(object?.id ?? null)
    scene.objectPanels.stepBuildingInspections(
      !modal && !scene.overviewActive && !scene.overviewStage
    )
  }
  owner.output = {
    ...state,
    pointer: sample?.pointer ? { ...sample.pointer } : null,
    kind: handled ? 'forced' : owner.category,
    draw: modal ? 0 : state.draw,
  }
  owner.lastVisit = {
    ordinal: owner.session.visits,
    now,
    route,
    forced: { entryRemaining, handled, remaining: state.remaining },
    firstDisplay,
    inspection,
  }
}

// Normal world painting clears status ownership. An actual unsupported panel
// handoff remains visible in the input route; it is not asserted to be no-handler.
export function publishTooltipStatus(scene: GameScene) {
  if (scene.tooltipController && !scene.overviewActive) scene.tooltipController.owners.status = 0
}
