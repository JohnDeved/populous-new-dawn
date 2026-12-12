import { clampPanelAnchor } from './panel-viewport-clamp.ts'
import { syncSecondaryReservations } from './scene-secondary-effects.ts'
import type { GameScene } from './scene.ts'
import { buildingModel, TURNS_PER_SECOND, type Building } from './model.ts'
import rules from './original-rules.json' with { type: 'json' }
import { drawOccupantPanel, occupantPanelControlLayout, paintPanel } from './training-panel.ts'
import { constructionPanel } from './construction-panel.ts'
import { selectBuildingOccupants, dismantleBuilding } from './live-building-entry.ts'
import { nativeUnitModel } from './unit-kinds.ts'
import {
  BALLOON_HUT_CAPACITY,
  BALLOON_HUT_WORKSHOP_PROFILE,
  BOAT_HOUSE_CAPACITY,
  configuredBoatPanel,
  drawWorkshopPanel,
  workshopPanelControls,
  workshopWorkBlocks,
} from './workshop-panel.ts'

// Building handles are recycled. Controls belong to the identity last painted,
// not whichever building later occupies that handle before the next paint.
const panelBuildings = new WeakMap<HTMLDivElement, Building>()

// The animated overview sets its stage before switching the active view.
function buildingPanelsSuspended(scene: GameScene) {
  return !!(scene.world.inputMask || scene.overviewActive || scene.overviewStage)
}

function currentPanelBuilding(scene: GameScene, panel: HTMLDivElement) {
  if (panel.hidden || !scene.isCurrent() || buildingPanelsSuspended(scene)) return
  const rendered = panelBuildings.get(panel)
  if (!rendered || scene.buildingPanels.get(rendered.id) !== panel) return
  return scene.world.buildings.find(
    b =>
      b === rendered &&
      b.team === 'blue' &&
      b.hp > 0 &&
      (b.progress < 1 || buildingOccupantPanelProfile(b))
  )
}

function currentPanelOccupant(scene: GameScene, b: Building, id: number) {
  return scene.world.units.find(
    u =>
      u.id === id &&
      u.team === 'blue' &&
      u.hp > 0 &&
      (b.progress < 1
        ? u.work === b.id && b.builders?.includes(id)
        : u.inside === b.id && b.admission?.occupants.includes(id))
  )
}

export function retainedBuildingPanel(
  b: Pick<Building, 'kind' | 'progress' | 'admission'>,
  playerTribe: number
) {
  return (
    b.progress >= 1 &&
    (b.kind === 'hut' ||
      b.kind === 'camp' ||
      (b.kind === 'temple' &&
        b.admission?.class === 2 &&
        b.admission.model === 5 &&
        b.admission.tribe === playerTribe))
  )
}

// Dismantling retains the existing independent browser-control adapter. Training
// activity can allocate only through the live conversion callback's record.
export function dismantlingCampPanel(b: Pick<Building, 'kind' | 'admission'>) {
  return b.kind === 'camp' && !!((b.admission?.activity ?? 0) & 0x8000)
}

// Active Temple/Firewarrior training and its exiting automatic record take precedence over
// the independent held-controls adapter, including failed/fresh allocation.
function trainingOwnsPanel(b: Building, record: { automatic: boolean } | undefined) {
  return (
    (b.kind === 'temple' || b.kind === 'firewarriorHut') &&
    b.progress >= 1 &&
    (!!((b.admission?.activity ?? 0) & 0x80) || !!record?.automatic)
  )
}

export function buildingOccupantPanelProfile(
  b: Pick<Building, 'kind' | 'level' | 'progress'>
): { kind: 'resident' | 'training' | 'workshop'; capacity: 1 | 3 | 4 | 5 | 6 } | null {
  if (b.progress < 1) return null
  if (b.kind === 'hut')
    return { kind: 'resident', capacity: rules.buildingCapacity[buildingModel(b)] as 3 | 4 | 5 }
  if (b.kind === 'tower') return { kind: 'resident', capacity: 1 }
  if (b.kind === 'boatHouse') return { kind: 'workshop', capacity: BOAT_HOUSE_CAPACITY }
  if (b.kind === 'balloonHut') return { kind: 'workshop', capacity: BALLOON_HUT_CAPACITY }
  if (
    b.kind === 'camp' ||
    b.kind === 'temple' ||
    b.kind === 'spyHut' ||
    b.kind === 'firewarriorHut'
  )
    return { kind: 'training', capacity: 5 }
  return null
}

function createPanel(scene: GameScene, b: Building) {
  const panel = document.createElement('div')
  panel.className = 'training-panel'
  panel.setAttribute('role', 'group')
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  panel.appendChild(canvas)
  for (let i = 0; i < rules.buildingMaxWorkers[buildingModel(b)]; i++) {
    const button = document.createElement('button')
    button.type = 'button'
    button.addEventListener('click', event => {
      const building = currentPanelBuilding(scene, panel),
        person = building && currentPanelOccupant(scene, building, Number(button.dataset.person))
      if (!building || !person) return
      selectBuildingOccupants(scene.world, building, person.id, event.shiftKey)
      scene.onSound(0x6a)
      scene.onChange()
      scene.renderBuildingPanels()
    })
    button.addEventListener('contextmenu', event => {
      event.preventDefault()
      const building = currentPanelBuilding(scene, panel),
        u = building && currentPanelOccupant(scene, building, Number(button.dataset.person))
      if (!u) return
      scene.focus(u, { animate: true })
      scene.objectPanels.open(u.id, true)
      scene.onSound(0x6a)
    })
    panel.appendChild(button)
  }
  const dismantle = document.createElement('button')
  dismantle.type = 'button'
  dismantle.className = 'dismantle-control'
  dismantle.addEventListener('click', () => {
    const building = currentPanelBuilding(scene, panel)
    if (!building) return
    dismantleBuilding(scene.world, building)
    scene.onSound(0x6a)
    scene.onChange()
    scene.renderBuildingPanels()
  })
  panel.appendChild(dismantle)
  for (const type of ['pointerdown', 'pointerup', 'pointermove'])
    panel.addEventListener(type, event => event.stopPropagation())
  scene.buildingPanels.set(b.id, panel)
  scene.container.appendChild(panel)
  return panel
}

export function renderBuildingPanels(scene: GameScene, atlas: HTMLImageElement | null) {
  const { world } = scene,
    // Preserve the fraction already elapsed before Space and carry the
    // resulting phase through resume. Other HUD blinks use the draw clock.
    pausedTurns = scene.gameClock?.pausedPanelTurns ?? 0,
    turn = pausedTurns
      ? (world.turn + Math.floor(pausedTurns + world.pendingTime * TURNS_PER_SECOND + 1e-8)) >>> 0
      : world.turn,
    modal = !!document.querySelector('dialog[open]'),
    suspended = buildingPanelsSuspended(scene)
  for (const [id, panel] of scene.buildingPanels) {
    const building = world.buildings.find(b => b.id === id && b.hp > 0),
      record = scene.objectPanels.buildingRecords.get(id),
      controlsHeld = panel.matches(':hover') || panel.contains(document.activeElement)
    if (!building) {
      panel.remove()
      scene.buildingPanels.delete(id)
    } else if (
      building.team !== 'blue' ||
      !scene.visible(building) ||
      (trainingOwnsPanel(building, record) &&
        !((building.admission?.activity ?? 0) & 0x8000) &&
        (modal || !record || record.phase < 0)) ||
      (retainedBuildingPanel(building, world.manaWorld.playerTribe) &&
        !dismantlingCampPanel(building) &&
        !(building.kind === 'temple' && (building.admission?.activity ?? 0) & 0x8000) &&
        (modal ||
          (building.kind === 'temple' && record && record.phase < 0) ||
          (!scene.objectPanels.buildingRecords.has(id) &&
            !((building.kind === 'camp' || building.kind === 'temple') && controlsHeld)))) ||
      suspended ||
      !controlsHeld
    )
      panel.hidden = true
  }
  if (suspended || !atlas?.complete || !atlas.naturalWidth) {
    syncSecondaryReservations(scene)
    return
  }
  for (const b of world.buildings) {
    const plan = b.progress < 1,
      profile = buildingOccupantPanelProfile(b),
      school = profile?.kind === 'training',
      workshop = profile?.kind === 'workshop',
      tower = profile?.kind === 'resident' && b.kind === 'tower',
      hut = profile?.kind === 'resident' && b.kind === 'hut',
      admission = b.admission,
      activity = admission?.activity ?? 0
    if ((!plan && !profile) || b.team !== 'blue' || b.hp <= 0 || !scene.visible(b)) continue
    const record = scene.objectPanels.buildingRecords.get(b.id),
      retained =
        retainedBuildingPanel(b, world.manaWorld.playerTribe) || trainingOwnsPanel(b, record),
      existing = scene.buildingPanels.get(b.id),
      trainingHeld =
        (b.kind === 'camp' || b.kind === 'temple' || b.kind === 'firewarriorHut') &&
        !modal &&
        existing &&
        !existing.hidden &&
        (existing.matches(':hover') || existing.contains(document.activeElement)),
      independentControls =
        dismantlingCampPanel(b) ||
        trainingHeld ||
        ((b.kind === 'temple' || b.kind === 'firewarriorHut') && !!(activity & 0x8000)),
      paintable =
        record &&
        !(
          (b.kind === 'temple' ||
            b.kind === 'firewarriorHut' ||
            (b.kind === 'camp' && record.automatic)) &&
          record.phase < 0
        )
    if (retained && !independentControls && (!paintable || modal)) continue
    // Other building types retain the existing visibility adapter.
    if (
      !retained &&
      !(activity & (128 | 0x8000)) &&
      !(plan && b.builders?.some(Boolean)) &&
      !(tower && admission?.inside) &&
      scene.hoveredObject !== b.id &&
      (scene.buildingPanels.get(b.id)?.hidden ?? true)
    )
      continue
    const ids = plan ? b.builders : admission?.occupants
    const occupants = (ids ?? [])
      .flatMap(id => {
        const u =
          id &&
          world.units.find(
            unit =>
              unit.id === id && unit.hp > 0 && (plan ? unit.work === b.id : unit.inside === b.id)
          )
        return u
          ? [
              {
                id: u.id,
                model: nativeUnitModel(u.kind),
                kind: u.kind,
                selected: world.selected.includes(u.id),
              },
            ]
          : []
      })
      .slice(0, plan ? undefined : profile!.capacity)
    const old = scene.buildingPanels.get(b.id)
    if (old && old.children.length !== rules.buildingMaxWorkers[buildingModel(b)] + 2) {
      old.remove()
      scene.buildingPanels.delete(b.id)
    }
    const panel = scene.buildingPanels.get(b.id) ?? createPanel(scene, b)
    panelBuildings.set(panel, b)
    const canvas = panel.firstElementChild as HTMLCanvasElement,
      dismantle = panel.lastElementChild as HTMLButtonElement
    const buttons = [...panel.children].slice(1, -1) as HTMLButtonElement[]
    const dismantling = !!(activity & 0x8000)
    const shared = {
      occupants: occupants.map(({ model, selected }) => ({ model, selected })),
      dismantling,
      warning: plan ? !!b.woodUnavailable : !!((admission?.flags3 ?? 0) & 0x1000),
      turn,
      controlHover: dismantle.matches(':hover'),
      controlPressed: dismantle.matches(':active'),
    }
    panel.classList.toggle('construction-panel', plan)
    panel.classList.toggle('tower-panel', tower)
    if (plan) {
      const model = buildingModel(b),
        state = {
          ...shared,
          capacity: rules.buildingMaxWorkers[model],
          wood: Math.trunc(
            (b.damageState?.plan.remaining ?? b.progress * rules.buildingLife[model]) / 100
          ),
          totalWood: Math.trunc(rules.buildingLife[model] / 100),
          linked: !b.preparation,
        }
      const key = JSON.stringify({
        ...state,
        turn: (state.warning ? turn & 4 : 0) | (dismantling ? turn & 2 : 0),
      })
      if (canvas.dataset.layout !== key) {
        const layout = constructionPanel(state)
        paintPanel(canvas, atlas, layout)
        canvas.dataset.layout = key
        for (let i = 0; i < buttons.length; i++) {
          const p = layout.people[i]
          if (p) {
            buttons[i].style.left = `${p.x}px`
            buttons[i].style.top = `${p.y}px`
          }
        }
        dismantle.hidden = !layout.control
        if (layout.control) {
          dismantle.style.left = `${layout.control.x}px`
          dismantle.style.top = '0px'
        }
      }
      panel.setAttribute(
        'aria-label',
        `Construction: ${occupants.length} of ${state.capacity} workers; ${state.wood} of ${state.totalWood} timber`
      )
    } else if (workshop) {
      const workshopProfile =
          b.kind === 'balloonHut' ? BALLOON_HUT_WORKSHOP_PROFILE : configuredBoatPanel,
        controls = workshopPanelControls(workshopProfile),
        work = b.kind === 'boatHouse' ? b.boatTimber! : b.timer,
        progress = workshopWorkBlocks(work, workshopProfile),
        workshopName = b.kind === 'balloonHut' ? 'Balloon Hut' : 'Boat House',
        vehicleName = b.kind === 'balloonHut' ? 'Balloon' : 'Boat'
      drawWorkshopPanel(
        canvas,
        atlas,
        {
          occupants: shared.occupants,
          progress: work,
          dismantling,
          turn,
          controlHover: dismantle.matches(':hover'),
          controlPressed: dismantle.matches(':active'),
        },
        workshopProfile
      )
      for (let i = 0; i < buttons.length; i++) {
        const slot = controls.people[i]
        if (!slot) continue
        buttons[i].style.left = `${slot.x}px`
        buttons[i].style.top = `${slot.y}px`
      }
      dismantle.hidden = false
      dismantle.style.left = `${controls.control.x}px`
      dismantle.style.top = `${controls.control.y}px`
      panel.setAttribute(
        'aria-label',
        `${workshopName}: ${occupants.length} of ${workshopProfile.capacity} workers; ${progress} of ${workshopProfile.workBlocks} ${vehicleName} work`
      )
    } else {
      const capacity = profile!.capacity as 1 | 3 | 4 | 5,
        cost = school ? (admission?.trainingCost ?? 0) : 0,
        progress = b.timer,
        active = school && !!(activity & 128),
        controls = occupantPanelControlLayout({ capacity, active, cost })
      drawOccupantPanel(canvas, atlas, {
        ...shared,
        capacity,
        cost,
        progress,
        active,
      })
      for (let i = 0; i < buttons.length; i++) {
        const slot = controls.people[i]
        if (!slot) continue
        buttons[i].style.left = `${slot.x}px`
        buttons[i].style.top = `${slot.y}px`
      }
      dismantle.hidden = false
      dismantle.style.left = `${controls.control.x}px`
      dismantle.style.top = `${controls.control.y}px`
      panel.setAttribute(
        'aria-label',
        tower
          ? `Guard tower: ${occupants.length} of 1 occupants`
          : hut
            ? `Hut: ${occupants.length} of ${capacity} occupants`
            : `${b.kind === 'temple' ? 'Preacher' : b.kind === 'spyHut' ? 'Spy' : b.kind === 'firewarriorHut' ? 'Firewarrior' : 'Warrior'} training: ${occupants.length} of 5 occupants; ${cost ? Math.min(100, Math.trunc((progress * 100) / cost)) : 0}% charged`
      )
    }
    const p = scene.screen(b),
      containerRect = scene.container.getBoundingClientRect(),
      rendererRect = scene.renderer.domElement.getBoundingClientRect(),
      scale = Number.parseFloat(getComputedStyle(panel).getPropertyValue('--hud-scale')) || 1,
      rendererLeft = rendererRect.left - containerRect.left,
      rendererTop = rendererRect.top - containerRect.top,
      anchorX = rendererLeft + ((p.x + 1) * rendererRect.width) / 2,
      anchorY = rendererTop + ((1 - p.y) * rendererRect.height) / 2,
      halfPanelWidth = (canvas.width * scale) / 2,
      panelHeight = canvas.height * scale,
      left = clampPanelAnchor(
        anchorX,
        rendererLeft + halfPanelWidth,
        rendererLeft + rendererRect.width - halfPanelWidth
      ),
      top = clampPanelAnchor(anchorY, rendererTop + panelHeight, rendererTop + rendererRect.height)
    panel.hidden = false
    panel.style.left = `${left}px`
    panel.style.top = `${top}px`
    panel.style.width = `${canvas.width}px`
    panel.style.height = `${canvas.height}px`
    for (let i = 0; i < buttons.length; i++) {
      const person = occupants[i],
        button = buttons[i]
      button.hidden = !person
      if (!person) continue
      button.dataset.person = String(person.id)
      button.setAttribute(
        'aria-label',
        `${plan || workshop ? 'Worker' : school ? 'Trainee' : 'Occupant'} ${i + 1}: ${person.kind}`
      )
      button.setAttribute('aria-pressed', String(person.selected))
      button.title = 'Click to select; Shift-click for all workers; right-click to focus'
    }
    dismantle.setAttribute('aria-pressed', String(dismantling))
    const name = {
      camp: 'warrior hut',
      hut: 'hut',
      tower: 'guard tower',
      temple: 'temple',
      spyHut: 'spy training hut',
      firewarriorHut: 'firewarrior hut',
      boatHouse: 'boat house',
      balloonHut: 'balloon hut',
      prison: 'prison',
    }[b.kind]
    dismantle.setAttribute('aria-label', dismantling ? 'Cancel dismantling' : `Dismantle ${name}`)
    dismantle.title = dismantling ? 'Cancel dismantling' : `Dismantle ${name} and recover timber`
  }
  syncSecondaryReservations(scene)
}
