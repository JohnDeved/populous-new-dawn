'use client'

import {
  buildingControlEnabled,
  focusBuildingControl,
  isBuildingControl,
} from './building-focus.ts'
import { BuildingIcon, GuardPostIcon } from './building-icon'
import { bindHudPress } from './hud-press'

import { QueryControlArt } from './query-control.tsx'

import { FullscreenControl } from './fullscreen-control'
import { CampaignCountdown } from './campaign-countdown'
import { ClearanceArtOption } from './clearance-art-option'
import { OriginalOptions } from './original-options'
import { isStaySelectedShortcut } from './stay-selected-shortcut'
import { BrowserHelpTips } from './browser-help-tips'
import { prepareFrontendAssets, type FrontendAssets } from './frontend-assets'
import { OriginalLoadingScreen } from './original-loading-screen'
import { StartupLogo } from './startup-logo'

import { hudScale } from './hud-layout.ts'
import { CampaignMessageTab } from './campaign-message-tab'
import { OriginalCampaignPopup } from './original-campaign-popup'
import { OriginalResultScreen } from './original-result-screen'
import { resultCanSelect } from './original-result-layout'
import { flushSync } from 'react-dom'
import type {
  WorshipAcquisitionFamily,
  WorshipAcquisitionGeometry,
  WorshipTargetModel,
} from './worship-acquisition.ts'
import type { WorshipHudGeometry } from './worship-acquisition-layout.ts'

import { MinimapFrame } from './minimap-frame-view'
import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type SyntheticEvent,
} from 'react'
import {
  BUILDINGS,
  SPELLS,
  HOME,
  cancelInteraction,
  tell,
  guardShaman,
  ordinaryCaptiveBlastBlocked,
  scatterSelected,
  releasePlayerPatrols,
  resetGuardPostChain,
  disguiseSelectedSpies,
  rotateBuildingPlan,
  maxHp,
  population,
  populationLimit,
  isShaman,
} from './model'
import { routeNoticeText } from './route-notice'
import { createGameStore } from './game-store'
import { callToArms } from './call-to-arms'
import { overviewShortcut, quickCameraAction, quickCameraTarget } from './quick-camera-shortcuts'
import { isAngelCameraShortcut } from './angel-camera.ts'
import { WorldSelector } from './world-selector'
import { OriginalMainMenu } from './original-main-menu'
import { MenuText, OriginalPauseMenu } from './original-pause-menu'
import { OriginalPauseStatus } from './original-pause-status'
import { pauseStatusLayout } from './pause-status-layout'
import { SpellTestMenu } from './spell-test-menu'
import { CHEAT_SAVE_NOTICE, spellTestShortcut } from './spell-test-cheats'
import { followerGroupShortcut } from './follower-groups.ts'
import worldSelectorStyles from './world-selector.module.css'
import type { GameScene } from './scene'
import { Soundscape } from './audio'
import {
  DEFAULT_AUDIO_PREFERENCES,
  readAudioPreferences,
  saveAudioPreferences,
  type AudioPreferences,
} from './audio-preferences'
import {
  DEFAULT_GAME_PREFERENCES,
  readGamePreferences,
  saveGamePreferences,
  type GamePreferences,
} from './game-preferences'
import { closeReincarnationHint, messageText, messageViewPoint, removeMessage } from './messages'
import {
  messageBoxKey,
  messageBoxRequested,
  openMessageBox,
  showMessageBox,
} from './campaign-message-modal'
import {
  HudSprite,
  FollowerNumber,
  FollowerIcon,
  PopulationMeter,
  SpellButtonArt,
  ShamanHealth,
  ManaMeter,
} from './hud'
import { followerClassControls } from './hud-population'
import { FollowerTasks } from './follower-tasks-view'
import { hudTaskPeople } from './follower-tasks-runtime'
import { followerTaskCounts, type FollowerTask } from './hud-tasks'
import type { TransportKind } from './hud-transports'
import { hudTransports } from './follower-transports-runtime'
import { createTooltipSession } from './tooltip-controller'
import { tooltipPalette } from './tooltips'
import {
  spellHudButton,
  spellHudSlots,
  spellHudVisibility,
  spellHudCanCharge,
  spellHudPermanent,
} from './spell-visibility'
import { rightClickSpellCharging, spellChargingCommand } from './spell-charging'
import { nativeUnitModel } from './unit-kinds'
import { missionComputerTribes, missionNumbers, tutorialLevel } from './mission-data'
import { teamForTribe, type TribeTeam } from './world-types'

// Keep the fixed glyph runs independent of simulation updates.
const AdviceText = memo(MenuText)
const screenAdvice = ['Use a larger screen', 'with a keyboard', 'and mouse.']

// Building-panel model 17 (#1010): a player-local marker, not a wood-built hut.
const GUARD_POST = {
  name: 'Guard Post',
  description:
    'Select followers, then click open ground: they guard that spot. Ctrl-click more posts to make them patrol between them. Click a post again or Shift+right-click it to remove it.',
}

const timeLabel = (time: number) =>
  `${Math.floor(time / 60)
    .toString()
    .padStart(2, '0')}:${Math.floor(time % 60)
    .toString()
    .padStart(2, '0')}`

const messageScreenX = (value: number, width: number) => {
    const product = Math.imul(width, value)
    return (product + ((product >> 31) & 0xffff)) >> 16
  },
  messageScreenY = (value: number, height: number) => {
    const product = (Math.imul(height, value) + Math.trunc(height / 2)) | 0
    return (product + ((product >> 31) & 0xffff)) >> 16
  }

type LoadRequest =
  | { kind: 'mission'; mission: number }
  | { kind: 'checkpoint' }
  | { kind: 'restart' }
  | { kind: 'continue'; mission: number }

function createHudPreferenceStore() {
  let value = 'auto',
    initialized = false
  const listeners = new Set<() => void>()
  const set = (next: string) => {
    initialized = true
    if (value === next) return
    value = next
    for (const listener of listeners) listener()
  }
  return {
    getSnapshot: () => value,
    getServerSnapshot: () => 'auto',
    set,
    subscribe(listener: () => void) {
      listeners.add(listener)
      if (!initialized) {
        initialized = true
        let saved: string | null = null
        try {
          saved = localStorage.getItem('hud-size')
        } catch {
          // Storage can be disabled; the size control still works for this session.
        }
        if (saved && ['auto', '1', '1.5', '2', '2.5', '3', '4'].includes(saved)) set(saved)
      }
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

const HUD_TAB_SHORTCUTS = {
  buildings: { code: 'Insert', label: 'Insert' },
  spells: { code: 'Home', label: 'Home' },
  followers: { code: 'PageUp', label: 'Page Up' },
} as const

const audioStartFailure =
  'Audio could not start. Retry Enable sound in Menu > Options > Game > Browser compatibility and help.'

export default function Home() {
  const [store] = useState(() => createGameStore(undefined, () => globalThis.innerHeight))
  useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
  const world = store.getWorld(),
    update = store.update
  const completedMissions = store.getCompletedMissions()
  const [tab, setTab] = useState<'spells' | 'buildings' | 'followers'>('spells')
  const spellSlots = tab === 'spells' ? spellHudSlots(world) : []
  const [sound, setSound] = useState(false)
  const [audioPreferences, setAudioPreferences] =
    useState<AudioPreferences>(DEFAULT_AUDIO_PREFERENCES)
  const [audioStorageNotice, setAudioStorageNotice] = useState('')
  const [audioStartNotice, setAudioStartNotice] = useState('')
  const { volume, musicVolume } = audioPreferences
  const [gamePreferences, setGamePreferences] = useState<GamePreferences>(DEFAULT_GAME_PREFERENCES)
  const gamePreferencesRef = useRef(gamePreferences)
  // Keep the current default and use a page-session choice only; no saved format change.
  const [staySelected, setStaySelected] = useState(true)
  const staySelectedRef = useRef(true)
  const toggleStaySelected = useCallback(() => {
    staySelectedRef.current = !staySelectedRef.current
    setStaySelected(staySelectedRef.current)
  }, [])
  const [gameStorageNotice, setGameStorageNotice] = useState('')
  const [soundPending, setSoundPending] = useState(false)
  const [hudPreference] = useState(createHudPreferenceStore)
  const hudSize = useSyncExternalStore(
    hudPreference.subscribe,
    hudPreference.getSnapshot,
    hudPreference.getServerSnapshot
  )
  const setHudSize = hudPreference.set
  const [hudCamera, setHudCamera] = useState({ x: 0, y: 0 })
  const [nearbyPressed, setNearbyPressed] = useState(false)
  const [messageViewportHeight, setMessageViewportHeight] = useState(480)
  const frontendPreparation = useRef<Promise<FrontendAssets> | null>(null)
  const [frontendAssets, setFrontendAssets] = useState<FrontendAssets | null>(null)
  const [startup, setStartup] = useState<'loading' | 'choice' | 'playing'>('loading')
  const [startupLogoDone, setStartupLogoDone] = useState(false)
  const finishStartupLogo = useCallback(() => setStartupLogoDone(true), [])
  const [menu, setMenu] = useState(false)
  const [cheatsOpen, setCheatsOpen] = useState(false)
  const [selectorOpen, setSelectorOpen] = useState(false)
  const [startupCampaign, setStartupCampaign] = useState(false)
  const [ready, setReady] = useState(false)
  const [desktopNotice, setDesktopNotice] = useState(true)
  const [error, setError] = useState('')
  const shell = useRef<HTMLElement>(null)
  const hudPanel = useRef<HTMLElement>(null)
  const spellButtons = useRef(new Map<number, HTMLButtonElement>())
  const campButton = useRef<HTMLButtonElement>(null),
    templeButton = useRef<HTMLButtonElement>(null),
    towerButton = useRef<HTMLButtonElement>(null)
  const buildingButtonRefs = new Map([
    ['camp', campButton],
    ['temple', templeButton],
    ['tower', towerButton],
  ])
  const followerPress = useRef<{ target: EventTarget; scene: GameScene } | null>(null)
  const spellPress = useRef<EventTarget | null>(null)
  const nearbyPress = useRef<{
    scene: GameScene
    pointer?: number
    key?: string
  } | null>(null)
  const loadRequest = useRef<LoadRequest | null>(null)
  const messageDetails = useRef(new Map<number, HTMLDetailsElement>())
  useEffect(() => {
    const resize = () => {
      // Scale artwork uniformly; extra screen height extends only the panel background.
      shell.current?.style.setProperty(
        '--hud-scale',
        String(hudScale(window.innerWidth, window.innerHeight, hudSize))
      )

      // 0x4314c0 + 0x44a1f0: campaign notifications use independent screen
      // parameterization, not the user's uniformly scaled HUD artwork size.
      let normalizedMessageWidth = 0x0ccc
      if (messageScreenX(normalizedMessageWidth, window.innerWidth) & 1)
        normalizedMessageWidth += 0x66
      shell.current?.style.setProperty(
        '--message-width',
        `${messageScreenX(normalizedMessageWidth, window.innerWidth)}px`
      )
      shell.current?.style.setProperty(
        '--pause-status-height',
        `${pauseStatusLayout(window.innerWidth, window.innerHeight).height}px`
      )
      setMessageViewportHeight(window.innerHeight)
    }
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [hudSize])
  const [hover, setHover] = useState<string | null>(null)
  // Keyboard focus can preview a spell. Only the pointer controls its frame.
  const [pointedSpell, setPointedSpell] = useState<string | null>(null)
  const [heldSpell, setHeldSpell] = useState<string | null>(null)
  const bindSpellPanel = useCallback((panel: HTMLDivElement | null) => {
    if (!panel) return
    const release = bindHudPress(panel, button => setHeldSpell(button?.dataset.spellId ?? null))
    return () => {
      release?.()
      setPointedSpell(null)
    }
  }, [])
  const viewport = useRef<HTMLDivElement>(null),
    minimap = useRef<HTMLCanvasElement>(null),
    portrait = useRef<HTMLCanvasElement>(null),
    startupDialog = useRef<HTMLDialogElement>(null)
  const tooltipSession = useRef(createTooltipSession())
  const engine = useRef<GameScene | null>(null),
    audio = useRef<Soundscape | null>(null)
  const clearNearbyPress = useCallback(() => {
    nearbyPress.current = null
    setNearbyPressed(false)
  }, [])
  const cancelNearbyInput = useCallback(() => {
    clearNearbyPress()
    engine.current?.cancelNearbyFollowers()
  }, [clearNearbyPress])
  const pendingMenuCamera = useRef<((scene: GameScene) => void)[]>([])
  // Native 00458060 captures prior pause; only the same world may restore it.
  const menuSession = useRef<{ world: typeof world; paused: boolean } | null>(null)
  const openMenu = useCallback(() => {
    cancelNearbyInput()
    if (engine.current) engine.current.nearbyFollowersHudActive = false
    if (!menuSession.current) {
      const current = store.getWorld()
      pendingMenuCamera.current = []
      menuSession.current = { world: current, paused: current.paused }
      engine.current?.setModalSuspended(true)
      store.change(w => {
        w.paused = true
      })
    }
    setMenu(true)
  }, [cancelNearbyInput, store, setMenu])
  function closeMenu() {
    const session = menuSession.current
    menuSession.current = null
    setMenu(false)
    if (session?.world === store.getWorld()) {
      store.change(w => {
        w.paused = session.paused
      })
      if (engine.current?.world === session.world) {
        engine.current.setModalSuspended(false)
        for (const action of pendingMenuCamera.current) action(engine.current)
      }
    }
    pendingMenuCamera.current = []
  }
  const openSelector = useCallback(() => {
    cancelNearbyInput()
    if (engine.current) engine.current.nearbyFollowersHudActive = false
    setSelectorOpen(true)
  }, [cancelNearbyInput, setSelectorOpen])
  // Native 004af440 shows one box (0089bb81 state 2/3). While it is open,
  // 004a5590 runs 004af640 instead of every simulation turn. 004af640 pauses
  // through 00479f00(10, tribe, 1), the same pause branch as the P key (0089c661
  // bit 2, "Paused" status, paused sound). Closing calls 00479f00(10, tribe, 0).
  // The browser restores the prior pause state, which is unpaused for every
  // auto-opened box because auto-open needs running presentation visits.
  const messageSession = useRef<{ world: typeof world; paused: boolean } | null>(null)
  const syncMessageModal = useCallback(() => {
    const box = openMessageBox(messageDetails.current.values()),
      current = store.getWorld(),
      session = messageSession.current
    if (session && (session.world !== current || !box)) {
      messageSession.current = null
      if (session.world === current)
        store.change(w => {
          w.paused = session.paused
        })
      if (engine.current?.world === session.world) engine.current.setMessageModal(false)
    }
    if (box && !messageSession.current) {
      messageSession.current = { world: current, paused: current.paused }
      cancelNearbyInput()
      store.change(w => {
        w.paused = true
      })
      if (engine.current?.world === current) engine.current.setMessageModal(true)
    }
  }, [store, cancelNearbyInput])
  useEffect(() => {
    // A replaced world never inherits the previous world's open box.
    for (const details of messageDetails.current.values()) details.open = false
  }, [world])
  useEffect(() => {
    const opened: number[] = []
    for (const message of world.messages.slots) {
      if (!message || !(message.flags & 2)) continue
      const details = messageDetails.current.get(message.serial)
      if (!details) continue
      // A newer request replaces the open box.
      showMessageBox(messageDetails.current.values(), details)
      opened.push(message.serial)
    }
    if (opened.length) {
      // A summary that kept focus must not take the next key (focus edge case).
      const focused = document.activeElement
      if (
        focused instanceof HTMLElement &&
        focused.closest('.campaign-messages') &&
        !openMessageBox(messageDetails.current.values())?.contains(focused)
      )
        focused.blur()
      const serials = new Set(opened)
      store.change(w => {
        for (const message of w.messages.slots)
          if (message && serials.has(message.serial)) message.flags &= ~2
      })
    }
    syncMessageModal()
  })
  useEffect(() => {
    const scene = engine.current
    if (!scene) return
    scene.onNearbyFollowersCancel = () => {
      if (nearbyPress.current && nearbyPress.current.scene !== scene) return
      nearbyPress.current = null
      setNearbyPressed(false)
    }
    scene.nearbyFollowersHudActive =
      ready &&
      startup === 'playing' &&
      !menu &&
      !cheatsOpen &&
      !selectorOpen &&
      scene.world === world
    if (!scene.nearbyFollowersHudActive) scene.cancelNearbyFollowers()
    return () => {
      scene.nearbyFollowersHudActive = false
      scene.cancelNearbyFollowers()
      scene.onNearbyFollowersCancel = undefined
    }
  }, [world, ready, startup, menu, cheatsOpen, selectorOpen])
  useEffect(() => {
    const cancel = () => {
      nearbyPress.current = null
      setNearbyPressed(false)
      engine.current?.cancelNearbyFollowers()
    }
    const hidden = () => {
      if (document.hidden) cancel()
    }
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      nearbyPress.current = null
      setNearbyPressed(false)
    }
    globalThis.addEventListener('blur', cancel)
    document.addEventListener('visibilitychange', hidden)
    globalThis.addEventListener('keydown', escape)
    return () => {
      globalThis.removeEventListener('blur', cancel)
      document.removeEventListener('visibilitychange', hidden)
      globalThis.removeEventListener('keydown', escape)
      cancel()
    }
  }, [])
  const measureWorshipHud = useCallback(
    (
      model: WorshipTargetModel,
      family: WorshipAcquisitionFamily,
      fallback?: WorshipAcquisitionGeometry
    ): WorshipHudGeometry | null => {
      // Building and spell IDs overlap. Select within the source family even
      // while its allocated control is knowledge-disabled or its tab is detached.
      let button: HTMLButtonElement | null | undefined
      if (family === 'spell') button = spellButtons.current.get(model)
      else if (model === 4) button = towerButton.current
      else if (model === 5) button = templeButton.current
      else if (model === 7) button = campButton.current
      const root = shell.current,
        panel = hudPanel.current,
        view = viewport.current
      if (!root?.isConnected || !panel?.isConnected || !view?.isConnected) return null
      const shellRect = root.getBoundingClientRect(),
        panelRect = panel.getBoundingClientRect(),
        viewRect = view.getBoundingClientRect(),
        scale = panelRect.width / panel.offsetWidth,
        rectangle = button?.isConnected ? button.getBoundingClientRect() : null,
        targetHud =
          rectangle?.width && rectangle.height
            ? {
                x: (rectangle.x + rectangle.width / 2 - panelRect.x) / scale,
                y: (rectangle.y + rectangle.height / 2 - panelRect.y) / scale,
              }
            : fallback?.targetHud
      if (
        !targetHud ||
        !Number.isFinite(scale) ||
        scale <= 0 ||
        viewRect.width / scale < 16 ||
        viewRect.height <= 0
      )
        return null
      const targetRect =
          rectangle?.width && rectangle.height
            ? {
                x: rectangle.x - shellRect.x,
                y: rectangle.y - shellRect.y,
                width: rectangle.width,
                height: rectangle.height,
              }
            : {
                x:
                  panelRect.x -
                  shellRect.x +
                  (targetHud.x - fallback!.targetRect.width / 2) * scale,
                y:
                  panelRect.y -
                  shellRect.y +
                  (targetHud.y - fallback!.targetRect.height / 2) * scale,
                width: fallback!.targetRect.width * scale,
                height: fallback!.targetRect.height * scale,
              },
        geometry = {
          shell: { x: 0, y: 0, width: shellRect.width, height: shellRect.height },
          viewport: {
            x: viewRect.x - shellRect.x,
            y: viewRect.y - shellRect.y,
            width: viewRect.width,
            height: viewRect.height,
          },
          targetRect,
          targetHud,
          hudScale: scale,
        }
      return [
        ...Object.values(geometry.viewport),
        ...Object.values(targetRect),
        targetHud.x,
        targetHud.y,
      ].every(Number.isFinite)
        ? geometry
        : null
    },
    []
  )
  useEffect(() => {
    if (engine.current)
      engine.current.hoveredSpell =
        tab === 'spells' ? (SPELLS.find(s => s.id === hover)?.model ?? 0) : 0
  }, [hover, tab, ready])
  function changeAudioPreferences(next: AudioPreferences) {
    setAudioPreferences(next)
    audio.current?.setVolume(next.volume)
    audio.current?.setMusicVolume(next.musicVolume)
    setAudioStorageNotice(
      saveAudioPreferences(next)
        ? ''
        : 'Volume changes apply for this session; browser storage is unavailable.'
    )
  }
  function changeGamePreferences(next: GamePreferences) {
    gamePreferencesRef.current = next
    setGamePreferences(next)
    if (engine.current) engine.current.gamePreferences = next
    setGameStorageNotice(
      saveGamePreferences(next)
        ? ''
        : 'Game settings apply for this session; browser storage is unavailable.'
    )
  }
  useEffect(() => {
    audio.current = new Soundscape()
    return () => {
      audio.current?.dispose()
      audio.current = null
    }
  }, [])
  useEffect(() => {
    let active = true
    const initialWorld = store.getWorld()
    frontendPreparation.current ??= prepareFrontendAssets()
    void Promise.all([store.restoreCheckpoint(), frontendPreparation.current]).then(
      ([, assets]) => {
        if (!active || store.getWorld() !== initialWorld) return
        const preferences = readAudioPreferences()
        setAudioPreferences(preferences)
        audio.current?.setVolume(preferences.volume)
        audio.current?.setMusicVolume(preferences.musicVolume)
        const game = readGamePreferences()
        gamePreferencesRef.current = game
        setGamePreferences(game)
        setFrontendAssets(assets)
        setStartup('choice')
      }
    )
    return () => {
      active = false
    }
  }, [store])
  useEffect(() => {
    if (startup !== 'playing') return
    let disposed = false,
      scene: GameScene | null = null
    const selectAcquisitionPanel = (
      model: WorshipTargetModel,
      family: WorshipAcquisitionFamily
    ) => {
      if (disposed || store.getWorld() !== world) return null
      // The scene task owns this synchronous commit; React does not call it
      // during render. Automatic native selection preserves spell/build mode.
      flushSync(() => {
        setTab(family === 'building' ? 'buildings' : 'spells')
        setHover(null)
        update()
      })
      return measureWorshipHud(model, family)
    }
    if (window.innerWidth < 900)
      store.change(w => {
        w.paused = true
      })
    import('./scene')
      .then(({ GameScene }) => {
        if (
          disposed ||
          store.getWorld() !== world ||
          !viewport.current ||
          !minimap.current ||
          !portrait.current
        )
          return
        const created = new GameScene(
          viewport.current,
          minimap.current,
          portrait.current,
          world,
          () => {
            if (disposed || store.getWorld() !== world) return
            if (world.tutorialPanelRequest) {
              setTab(world.tutorialPanelRequest)
              delete world.tutorialPanelRequest
              setHover(null)
            }
            if (scene) {
              const { x, y } = scene.cameraPosition
              setHudCamera(previous => (previous.x === x && previous.y === y ? previous : { x, y }))
            }
            update()
          },
          (cue, attenuation, pan, finished) => audio.current?.cue(cue, attenuation, pan, finished),
          { select: selectAcquisitionPanel, measure: measureWorshipHud },
          store.bindPresentation(world),
          tooltipSession.current
        )
        // Import and terrain startup can outlive a setting change. Use the
        // latest page-owned choices without recreating the scene on each toggle.
        created.gamePreferences = gamePreferencesRef.current
        created.soundscape = () => audio.current
        created.staySelectedOrdinaryMove = () => staySelectedRef.current
        scene = created
        engine.current = created
        if (messageSession.current?.world === world) created.setMessageModal(true)
        setHudCamera({ x: created.cameraPosition.x, y: created.cameraPosition.y })
        if (world.drawMode === 2) created.overview()
        return created.ready.then(() => {
          if (
            !disposed &&
            store.getWorld() === world &&
            engine.current === created &&
            created.start()
          )
            setReady(true)
        })
      })
      .catch(e => {
        if (disposed || store.getWorld() !== world || scene?.terrainLoad.signal.aborted) return
        scene?.dispose()
        if (engine.current === scene) engine.current = null
        setError(e instanceof Error ? e.message : 'Unable to finish loading the 3D world.')
      })
    return () => {
      disposed = true
      if (followerPress.current?.scene === scene) followerPress.current = null
      scene?.dispose()
      if (engine.current === scene) engine.current = null
    }
  }, [world, update, store, startup, measureWorshipHud])
  useEffect(() => {
    const modal = startupDialog.current
    let resumeResult: ReturnType<typeof store.getWorld> | undefined
    let resultOpener: HTMLButtonElement | null = null
    if (((startup === 'choice' && startupCampaign) || selectorOpen) && modal && !modal.open) {
      if (selectorOpen) {
        resultOpener =
          modal.ownerDocument.activeElement?.closest<HTMLButtonElement>(
            '[data-original-result] button'
          ) ?? null
        store.change(w => {
          // Playing worlds return to the pause menu; a running result resumes.
          if (w.status !== 'playing' && !w.paused) resumeResult = w
          w.paused = true
        })
      }
      modal.showModal()
    }
    return () => {
      if (modal?.open) modal.close()
      // React can remove the dialog before close() can return focus.
      if (
        resultOpener?.isConnected &&
        resultOpener.ownerDocument.activeElement === resultOpener.ownerDocument.body
      )
        resultOpener.focus({ preventScroll: true })
      if (resumeResult && store.getWorld() === resumeResult)
        store.change(w => {
          w.paused = false
        })
    }
  }, [startup, startupCampaign, selectorOpen, store])
  useEffect(() => {
    const toggle = (event: KeyboardEvent) => {
      if (!ready || startup !== 'playing' || menu || selectorOpen || world.status !== 'playing')
        return
      if (!spellTestShortcut(event, cheatsOpen)) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (!cheatsOpen) cancelNearbyInput()
      setCheatsOpen(open => !open)
    }
    globalThis.addEventListener('keydown', toggle, true)
    return () => globalThis.removeEventListener('keydown', toggle, true)
  }, [ready, startup, menu, selectorOpen, world, cheatsOpen, cancelNearbyInput])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const stayShortcut = isStaySelectedShortcut(e)
      if (
        stayShortcut &&
        (!(e.target instanceof Element) ||
          e.target.closest('input,textarea,select,dialog,a,[contenteditable], [role="textbox"]'))
      )
        return
      if (
        !ready ||
        store.getWorld() !== world ||
        menu ||
        cheatsOpen ||
        (e.key === 'Escape' && e.repeat) ||
        (e.target as HTMLElement).closest('input,dialog')
      )
        return
      // Native 004af440 puts the message box in state 0089bb81 = 2/3. While it is
      // shown, 004a9d90 drops every key except an Enter/keypad-Enter press (any
      // modifiers), which reaches process_cmd 0xb0 and closes the box without
      // leaving World View. Only the box's own summary/button keeps activation.
      const box = openMessageBox(messageDetails.current.values())
      if (box) {
        const action = messageBoxKey(e, box)
        if (action === 'close' || action === 'block') e.preventDefault()
        if (action === 'close') {
          for (const details of messageDetails.current.values()) details.open = false
          syncMessageModal()
        }
        return
      }
      // A requested box is already modal natively (004a5985) before the page opens it.
      if (messageBoxRequested(world.messages)) return
      // Original number-row records own 1–6 (with Shift/Ctrl/Alt); spells do not.
      const group = followerGroupShortcut(e)
      if (group || (/^Digit[1-6]$/.test(e.code) && !e.metaKey)) {
        // Claim held/unsupported chords too, so Alt+digit cannot reach browser menus.
        e.preventDefault()
        if (group && store.getWorld() === world && engine.current?.world === world) {
          engine.current.followerGroup(group)
          update()
        }
        return
      }
      // Enter animates World View (action 0x15); exactly Shift or Ctrl (0xc5) snaps it.
      const overviewKey = overviewShortcut(e)
      if ((e.ctrlKey && !overviewKey) || e.metaKey || e.altKey) return
      // The visible statistics screen owns Space, including after a scripted
      // loss with a residual camera mask. Focused controls keep activation.
      if (
        (e.code === 'Space' || e.key === 'Escape') &&
        world.status !== 'playing' &&
        !world.outcome.cameraPlaying
      ) {
        if (
          e.code === 'Space' &&
          !selectorOpen &&
          !e.defaultPrevented &&
          !e.isComposing &&
          !(e.target as HTMLElement).closest(
            'button,summary,textarea,select,a,[contenteditable],[role="textbox"]'
          ) &&
          resultCanSelect(world)
        ) {
          e.preventDefault()
          if (!e.repeat) openSelector()
        }
        return
      }
      if (world.inputMask) {
        if ((e.code === 'Space' || e.key === 'Escape') && world.flyby.flags & 1) {
          e.preventDefault()
          engine.current?.skipIntroduction()
        }
        return
      }
      if (stayShortcut) {
        if (
          !selectorOpen &&
          world.status === 'playing' &&
          store.getWorld() === world &&
          engine.current?.world === world &&
          e.isTrusted &&
          !e.defaultPrevented
        ) {
          e.preventDefault()
          toggleStaySelected()
        }
        return
      }
      let nextTab: 'buildings' | 'spells' | 'followers' | null = null
      switch (e.code) {
        case 'Insert':
          nextTab = 'buildings'
          break
        case 'Home':
          nextTab = 'spells'
          break
        case 'PageUp':
          nextTab = 'followers'
          break
      }
      if (nextTab) {
        if (
          e.defaultPrevented ||
          e.repeat ||
          (e.shiftKey && e.code !== 'Insert') ||
          selectorOpen ||
          world.status !== 'playing' ||
          store.getWorld() !== world ||
          engine.current?.world !== world ||
          (e.target as HTMLElement).closest('textarea,select,a,[contenteditable]')
        )
          return
        e.preventDefault()
        setTab(nextTab)
        store.change(w => {
          w.mode = null
        })
        setHover(null)
        return
      }
      const s =
        !e.code.startsWith('Numpad') &&
        SPELLS.find(s => s.key === e.key && spellHudVisibility(world, s) === 'visible')
      if (s && !e.repeat && !ordinaryCaptiveBlastBlocked(world, s.id)) {
        store.change(w => {
          w.mode = w.mode === s.id ? null : s.id
        })
        setTab('spells')
      }
      // The visible result owns the foreground just as it does for Pause.
      const resultVisible = world.status !== 'playing' && !world.outcome.cameraPlaying
      // A listener left over from a replaced world must not drive the new scene.
      const camera =
        !resultVisible && store.getWorld() === world && engine.current?.world === world
          ? engine.current
          : null
      if (overviewKey && !(e.target as HTMLElement).closest('button,summary'))
        camera?.overview(overviewKey)
      if (e.key === 'Escape') {
        const current = store.getWorld()
        if (current !== world || current.status !== 'playing' || selectorOpen) return
        e.preventDefault()
        e.stopImmediatePropagation()
        // The native Escape menu binding applies beyond the tutorial. Preserve
        // existing browser targeting/selection cancellation before opening it.
        if (
          current.outcome.level === tutorialLevel ||
          (!current.mode && current.selected.length === 0)
        ) {
          openMenu()
          return
        }
        store.change(cancelInteraction)
        return
      }
      // Default G (005d6220) is a fresh press with no modifiers.
      if (e.key.toLowerCase() === 'g' && !e.repeat && !e.shiftKey) guardShaman(world)
      if (
        e.code === 'Backslash' &&
        (e.shiftKey ? isAngelCameraShortcut(e) : !e.repeat && !e.defaultPrevented)
      ) {
        if (
          camera &&
          e.isTrusted &&
          world.status === 'playing' &&
          !world.paused &&
          !(world.land.landFlags & 2) &&
          !world.inputMask &&
          !selectorOpen &&
          !camera.messageModal &&
          !camera.modalSuspended &&
          !camera.overviewActive &&
          !camera.overviewStage &&
          e.target instanceof Element &&
          !e.target.closest('textarea,select,a,[contenteditable],[role="textbox"]')
        ) {
          if (e.shiftKey) {
            e.preventDefault()
            camera.trackAngel()
          } else if (camera.trackPortrait()) e.preventDefault()
        }
        return
      }
      const quickCamera = quickCameraAction(e)
      if (quickCamera !== null && !resultVisible) {
        e.preventDefault()
        const target = quickCameraTarget(world, quickCamera)
        if (target) camera?.focus(target, { animate: true })
      }
      // Original D (no modifier, press edge) scatters; it is no longer a camera alias.
      if (
        e.key.toLowerCase() === 'd' &&
        !e.repeat &&
        !e.shiftKey &&
        !selectorOpen &&
        store.getWorld() === world
      )
        scatterSelected(world)
      if (e.key.toLowerCase() === 'f') {
        const u = world.units.find(u => world.selected.includes(u.id))
        camera?.focus(u ?? HOME, { animate: true })
      }
      // Plain B (005d61d8) calls the player's tower defenders.
      if (
        e.key.toLowerCase() === 'b' &&
        !e.repeat &&
        !e.shiftKey &&
        !e.defaultPrevented &&
        !e.isComposing &&
        !selectorOpen &&
        world.status === 'playing' &&
        engine.current?.world === world &&
        !(e.target as HTMLElement).closest('textarea,select,a,[contenteditable],[role="textbox"]')
      ) {
        e.preventDefault()
        callToArms(world)
      }
      if (e.code === 'Space' && !(e.target as HTMLElement).closest('button,summary')) {
        e.preventDefault()
        if (!e.repeat) {
          store.change(w => {
            // Native placement rotation (005d64cc) requires unmodified Space.
            if (e.shiftKey && w.mode && Object.hasOwn(w.buildingDirections, w.mode)) return
            if (rotateBuildingPlan(w)) audio.current?.cue(0x26)
            else w.paused = !w.paused
          })
        }
      }
      update()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [
    world,
    update,
    store,
    ready,
    openMenu,
    menu,
    cheatsOpen,
    selectorOpen,
    syncMessageModal,
    toggleStaySelected,
    openSelector,
  ])
  useEffect(() => {
    // N (default record 005d6208: plain press, exact modifier mask 0) issues
    // tribe command 0x68: patrols and area guards continue with their next
    // queued order. Shift/Ctrl/Alt/Meta+N do not match; repeats do not re-issue.
    const release = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() !== 'n' ||
        e.repeat ||
        e.shiftKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        !ready ||
        menu ||
        cheatsOpen ||
        selectorOpen ||
        store.getWorld() !== world ||
        world.inputMask ||
        messageBoxRequested(world.messages) ||
        [...messageDetails.current.values()].some(details => details.open) ||
        (e.target as HTMLElement).closest('input,dialog')
      )
        return
      releasePlayerPatrols(world)
      update()
    }
    globalThis.addEventListener('keydown', release)
    return () => globalThis.removeEventListener('keydown', release)
  }, [world, update, store, ready, menu, cheatsOpen, selectorOpen, messageDetails])
  useEffect(() => {
    const sound = audio.current
    if (!sound) return
    const refresh = () => {
      // Menus, the opening logo and the trailer own their silence or their own sound.
      void sound.setPaused(world.paused || document.hidden || startup !== 'playing').catch(() => {
        if (audio.current !== sound) return
        sound.mute()
        setSound(false)
      })
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [world, world.paused, startup])
  useEffect(() => {
    const refresh = () => {
      const scene = engine.current
      // A new sample needs a drawn frame. A frozen view keeps its last sample.
      if (audio.current?.enabled && scene && !scene.modalSuspended)
        audio.current.environment = scene.soundEnvironment()
    }
    refresh()
    const timer = setInterval(refresh, 250)
    return () => clearInterval(timer)
  }, [])
  // Browsers refuse audio before a click or key press. Start with the first one.
  const startSoundAutomatically = startup !== 'loading' && audioPreferences.sound && !sound
  const automaticSoundTried = useRef(false)
  const [automaticSoundPending, setAutomaticSoundPending] = useState(false)
  // The first start loads every sample. Turning sound off must not wait for it.
  const soundOn = sound || automaticSoundPending
  useEffect(() => {
    if (!startSoundAutomatically || automaticSoundTried.current) return
    const events = ['pointerdown', 'pointerup', 'keydown'] as const
    const stop = () => {
      for (const event of events) globalThis.removeEventListener(event, start, true)
    }
    const start = () => {
      // Touch presses and Escape do not count as user activation.
      if (navigator.userActivation && !navigator.userActivation.isActive) return
      const scape = audio.current
      if (!scape) return
      stop()
      automaticSoundTried.current = true
      setAutomaticSoundPending(true)
      void scape
        .enable(false)
        .then(
          started => {
            // False means the player turned sound off, or on again, meanwhile.
            if (started) setSound(true)
          },
          () => {
            scape.mute()
            setAudioStartNotice(audioStartFailure)
          }
        )
        .finally(() => setAutomaticSoundPending(false))
    }
    for (const event of events) globalThis.addEventListener(event, start, true)
    return stop
  }, [startSoundAutomatically])
  async function toggleSound() {
    setAudioStartNotice('')
    automaticSoundTried.current = true
    if (soundOn) {
      audio.current?.mute()
      setSound(false)
      setAutomaticSoundPending(false)
      changeAudioPreferences({ ...audioPreferences, sound: false })
    } else {
      setSoundPending(true)
      changeAudioPreferences({ ...audioPreferences, sound: true })
      try {
        if (engine.current && audio.current)
          audio.current.environment = engine.current.soundEnvironment()
        setSound(!!(await audio.current?.enable()))
      } catch {
        audio.current?.mute()
        setAudioStartNotice(audioStartFailure)
        tell(world, audioStartFailure)
        update()
      } finally {
        setSoundPending(false)
      }
    }
  }
  function onBuildingFocus(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 2 || event.currentTarget.disabled) return
    const kind = event.currentTarget.dataset.tooltipHud
    if (!isBuildingControl(kind)) return
    event.preventDefault()
    const scene = engine.current
    if (
      ready &&
      startup === 'playing' &&
      !menu &&
      !cheatsOpen &&
      !selectorOpen &&
      scene?.world === store.getWorld() &&
      scene.isCurrent()
    )
      focusBuildingControl(scene, kind)
  }
  const buildingFocusEvents = {
    onPointerDown: onBuildingFocus,
    onContextMenu: (event: MouseEvent<HTMLButtonElement>) => event.preventDefault(),
  }
  function buildingButtonState(id: (typeof BUILDINGS)[number]['id']) {
    if (!isBuildingControl(id) || !buildingControlEnabled(world, id))
      return { disabled: true, onContextMenu: buildingFocusEvents.onContextMenu }
    return {
      ...buildingFocusEvents,
      'data-tooltip-hud': id,
      'aria-describedby': `${id}-hud-instructions`,
    }
  }
  function followerControl(model: number, category?: FollowerTask, vehicle?: TransportKind) {
    const choose = (event: MouseEvent<HTMLButtonElement>, focus = false) => {
      if (event.currentTarget.disabled) return
      if (vehicle) engine.current?.chooseTransport(vehicle, model, event, focus)
      else engine.current?.chooseFollowers(model, event, focus, category)
    }
    return {
      onPointerDown: (event: MouseEvent<HTMLButtonElement>) => {
        const scene = engine.current
        followerPress.current =
          event.button === 0 && scene ? { target: event.currentTarget, scene } : null
      },
      onPointerCancel: () => {
        followerPress.current = null
      },
      onClick: (event: MouseEvent<HTMLButtonElement>) => {
        if (!event.ctrlKey || !event.detail) choose(event)
      },
      // macOS emits contextmenu instead of click for Ctrl + primary button.
      // Handle its release once; retain native button activation for keyboard users.
      onPointerUp: (event: MouseEvent<HTMLButtonElement>) => {
        const press = followerPress.current
        if (
          event.button === 0 &&
          event.ctrlKey &&
          press?.target === event.currentTarget &&
          press.scene === engine.current &&
          press.scene.world === store.getWorld()
        ) {
          choose(event)
          event.currentTarget.blur()
        }
        followerPress.current = null
      },
      onContextMenu: (event: MouseEvent<HTMLButtonElement>) => {
        event.preventDefault()
        if (!(event.button === 0 && event.ctrlKey)) choose(event, true)
      },
    }
  }
  function currentNearbyScene() {
    const scene = engine.current
    return ready &&
      startup === 'playing' &&
      !menu &&
      !selectorOpen &&
      scene?.world === world &&
      scene.canRequestNearbyFollowers()
      ? scene
      : null
  }
  function releaseNearbyPress(scene: GameScene | undefined) {
    clearNearbyPress()
    if (scene && scene === currentNearbyScene()) scene.requestNearbyFollowers()
  }
  const nearbyDisabled =
    !ready ||
    startup !== 'playing' ||
    menu ||
    selectorOpen ||
    !!world.inputMask ||
    !!(world.manaWorld.gameFlags & 32)
  const nearbyControl = {
    disabled: nearbyDisabled,
    'data-tooltip-hud': nearbyDisabled ? undefined : 'nearby',
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      const scene = currentNearbyScene()
      if (event.button !== 0 || !scene || event.currentTarget.disabled) return
      nearbyPress.current = { scene, pointer: event.pointerId }
      setNearbyPressed(true)
    },
    onPointerUp: (event: PointerEvent<HTMLButtonElement>) => {
      const press = nearbyPress.current
      if (event.button !== 0 || press?.pointer !== event.pointerId) return
      const bounds = event.currentTarget.getBoundingClientRect(),
        inside =
          event.clientX >= bounds.left &&
          event.clientX < bounds.right &&
          event.clientY >= bounds.top &&
          event.clientY < bounds.bottom
      releaseNearbyPress(inside ? press.scene : undefined)
    },
    onPointerLeave: clearNearbyPress,
    onPointerCancel: clearNearbyPress,
    onBlur: clearNearbyPress,
    onContextMenu: (event: MouseEvent<HTMLButtonElement>) => event.preventDefault(),
    onClick: (event: MouseEvent<HTMLButtonElement>) => {
      // Keyboard handling below suppresses browser key-generated clicks. A
      // detail-zero click remains the accessibility/assistive activation path.
      if (!event.detail && !nearbyPress.current) currentNearbyScene()?.requestNearbyFollowers()
    },
    onKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      if (event.repeat) return
      const scene = currentNearbyScene()
      if (!scene || event.currentTarget.disabled) return
      nearbyPress.current = { scene, key: event.key }
      setNearbyPressed(true)
    },
    onKeyUp: (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      const press = nearbyPress.current
      if (press?.key === event.key) releaseNearbyPress(press.scene)
    },
  }
  function beginLoad(request: LoadRequest) {
    setCheatsOpen(false)
    if (request.kind === 'checkpoint' && !store.hasCheckpoint()) return
    followerPress.current = null
    menuSession.current = null
    pendingMenuCamera.current = []
    cancelNearbyInput()
    if (engine.current) engine.current.nearbyFollowersHudActive = false
    setSelectorOpen(false)
    audio.current?.reset()
    setMenu(false)
    setReady(false)
    setError('')
    if (request.kind === 'checkpoint') {
      if (!store.loadCheckpoint()) return
      store.resumeLoadedCheckpoint()
    } else if (request.kind === 'restart') store.restart()
    else store.startMission(request.mission)
    loadRequest.current = request
    setTab('spells')
    setStartup('playing')
  }
  function restart() {
    beginLoad({ kind: 'restart' })
  }
  function continueCampaign() {
    beginLoad({ kind: 'continue', mission: world.outcome.level + 1 })
  }
  function startMission(mission: number) {
    beginLoad({ kind: 'mission', mission })
  }
  function exitTutorial() {
    setCheatsOpen(false)
    menuSession.current = null
    pendingMenuCamera.current = []
    cancelNearbyInput()
    if (engine.current) engine.current.nearbyFollowersHudActive = false
    audio.current?.reset()
    setMenu(false)
    setReady(false)
    setError('')
    loadRequest.current = null
    setStartupCampaign(false)
    setStartup('choice')
  }
  function loadCheckpoint() {
    beginLoad({ kind: 'checkpoint' })
  }
  function retryLoad() {
    if (loadRequest.current) beginLoad(loadRequest.current)
  }
  async function saveCheckpoint() {
    const session = menuSession.current
    return store.saveCheckpoint(session?.world === store.getWorld() ? session.paused : undefined)
  }
  function quitLevel() {
    setCheatsOpen(false)
    menuSession.current = null
    pendingMenuCamera.current = []
    cancelNearbyInput()
    audio.current?.reset()
    setMenu(false)
    setReady(false)
    setSelectorOpen(false)
    setError('')
    loadRequest.current = null
    setStartupCampaign(true)
    setStartup('choice')
  }
  const statusActive = ready && !world.routeNotice && world.messageUntil > world.time
  const nearby = !!(world.castingTribes[0].flags & 128),
    followerPeople = hudTaskPeople(world),
    followerCounts = followerTaskCounts(followerPeople, hudCamera, nearby),
    blue = world.units.filter(u => u.team === 'blue'),
    enemyTribes = missionComputerTribes(world.outcome.level).filter(
      tribe => world.outcome.level !== 6 || tribe !== 1
    ),
    enemies = enemyTribes.map(tribe => {
      const name = ['', 'Dakini', 'Chumara', 'Matak'][tribe]
      return {
        tribe,
        name,
        team: teamForTribe(tribe) as TribeTeam,
        units: world.units.filter(u => u.team === teamForTribe(tribe)),
      }
    })
  const shaman = blue.find(isShaman),
    selected = blue.filter(u => world.selected.includes(u.id))
  const modeName =
    SPELLS.find(s => s.id === world.mode)?.name ??
    BUILDINGS.find(b => b.id === world.mode)?.name ??
    (world.mode === 'guardPost' ? GUARD_POST.name : undefined)
  // 004aa1c0: while the box is open only a left-button release reaches it
  // (process_cmd 0x66 -> 004af780). HUD and world presses do nothing. The
  // browser fullscreen control and desktop notice stay usable.
  function blockMessageModalInteraction(event: SyntheticEvent) {
    if (
      (messageSession.current?.world !== world && !messageBoxRequested(world.messages)) ||
      (event.target as Element).closest(
        '.campaign-messages,[data-fullscreen-control],.desktop-recommendation,dialog'
      )
    )
      return false
    event.preventDefault()
    event.stopPropagation()
    return true
  }
  function blockLoadingInteraction(event: SyntheticEvent) {
    if (
      ready ||
      (event.target as Element).closest(
        '.loading-world,[data-world-selector],[data-original-main-menu],[data-startup-logo],[data-fullscreen-control]'
      )
    )
      return false
    event.preventDefault()
    event.stopPropagation()
    return true
  }
  const nextMission = missionNumbers.find(mission => mission === world.outcome.level + 1),
    objectives =
      world.outcome.level === 1
        ? [
            { text: 'Bridge to the central island', done: world.stats.bridges > 0 },
            { text: 'Discover warrior training', done: world.unlockedCamp },
            { text: 'Defeat the Dakini tribe', done: world.status === 'won' },
          ]
        : world.outcome.level === 2
          ? [
              {
                text: 'Open the way with the Totem Pole',
                done: world.effects.some(effect => !!effect.bridge),
              },
              { text: 'Claim Tornado from the stone head', done: world.giftCounts.tornado > 0 },
              { text: 'Defeat the Matak tribe', done: world.status === 'won' },
            ]
          : world.outcome.level === 3
            ? [
                { text: 'Reach the Chumara Vault', done: world.unlockedTemple },
                {
                  text: 'Build a Temple and train a Preacher',
                  done: blue.some(unit => unit.kind === 'preacher'),
                },
                { text: 'Defeat the Chumara tribe', done: world.status === 'won' },
              ]
            : world.outcome.level === 4
              ? [
                  { text: 'Convert the Wildmen', done: blue.length > 3 },
                  { text: 'Discover the Guard Tower', done: world.unlockedTower },
                  { text: 'Defeat the Matak tribe', done: world.status === 'won' },
                ]
              : world.outcome.level === 5
                ? [
                    {
                      text: 'Claim the Boat from the stone head',
                      done: world.vehicles.some(vehicle => vehicle.active),
                    },
                    {
                      text: 'Board followers onto the Boat',
                      done: world.vehicles.some(vehicle => vehicle.passengerCount > 0),
                    },
                    { text: 'Defeat the Dakini tribe', done: world.status === 'won' },
                  ]
                : world.outcome.level === 6
                  ? [
                      {
                        text: 'Defeat the Chumara tribe',
                        done: !!world.manaTribes[2].defeatTimer,
                      },
                      {
                        text: 'Defeat the Matak tribe',
                        done: !!world.manaTribes[3].defeatTimer,
                      },
                    ]
                  : world.outcome.level === 7
                    ? [
                        { text: 'Convert the Wildmen', done: blue.length > 1 },
                        {
                          text: 'Claim Invisibility from the stone head',
                          done: world.giftCounts.invisibility > 0,
                        },
                        {
                          text: 'Conceal followers with Invisibility',
                          done: blue.some(unit => !!unit.invisibility),
                        },
                      ]
                    : world.outcome.level === 8
                      ? [
                          {
                            text: 'Discover Firewarrior training',
                            done: world.unlockedFirewarriorHut,
                          },
                          {
                            text: 'Train a Firewarrior',
                            done: blue.some(unit => unit.kind === 'firewarrior'),
                          },
                          { text: 'Defeat the Dakini tribe', done: world.status === 'won' },
                        ]
                      : world.outcome.level === 9
                        ? [
                            {
                              text: 'Discover the Boat House',
                              done: world.unlockedBoatHouse,
                            },
                            {
                              text: 'Build the Boat House',
                              done: world.buildings.some(
                                building => building.kind === 'boatHouse' && building.progress === 1
                              ),
                            },
                            {
                              text: 'Send a Brave inside to launch and board a Boat',
                              done: world.vehicles.some(
                                vehicle => vehicle.active && vehicle.passengerCount
                              ),
                            },
                          ]
                        : world.outcome.level === 10
                          ? [
                              {
                                text: 'Board two followers onto the provided Boat',
                                done: world.vehicles.some(vehicle => vehicle.passengerCount >= 2),
                              },
                              {
                                text: 'Worship the Totem Pole across the water',
                                done: world.shrines.some(
                                  shrine => shrine.kind === 'linkedEffects' && shrine.uses > 0
                                ),
                              },
                              {
                                text: 'Reach the Totem Pole in the Matak settlement',
                                done: world.shrines.some(
                                  shrine => shrine.name === 'Erosion Totem Pole' && shrine.uses > 0
                                ),
                              },
                            ]
                          : world.outcome.level === 14
                            ? [
                                {
                                  text: 'Claim Angel of Death from the stone head',
                                  done: world.giftCounts.angel > 0,
                                },
                                {
                                  text: 'Claim Earthquake and Land Bridge together',
                                  done:
                                    world.giftCounts.earthquake > 0 && world.giftCounts.bridge > 0,
                                },
                                {
                                  text: 'Cast Angel of Death',
                                  done: world.effects.some(effect => !!effect.angel),
                                },
                              ]
                            : world.outcome.level === 20
                              ? [
                                  {
                                    text: 'Claim Land Bridge and reveal the next stone head',
                                    done: world.giftCounts.bridge > 0,
                                  },
                                  {
                                    text: 'Claim Flatten and Firestorm along the linked path',
                                    done:
                                      world.giftCounts.flatten > 0 &&
                                      world.giftCounts.firestorm > 0,
                                  },
                                  {
                                    text: 'Reach the final stone head and claim Volcano',
                                    done: world.giftCounts.volcano > 0,
                                  },
                                ]
                              : world.outcome.level === 21
                                ? [
                                    {
                                      text: 'Convert Wildmen and send three followers to seal the first fault',
                                      done:
                                        world.campaignAIs[1]?.variables[22] === 2 &&
                                        world.campaignAIs[1]?.variables[28] === 1,
                                    },
                                  ]
                                : world.outcome.level === 22
                                  ? [
                                      {
                                        text: 'Use Land Bridge to claim the southern mana gift',
                                        done: world.shrines.some(
                                          shrine =>
                                            shrine.kind === 'mana' &&
                                            shrine.rewardMana === 600_000 &&
                                            shrine.uses > 0
                                        ),
                                      },
                                      {
                                        text: 'Steal the enemy Boat and Balloon',
                                        done: [1, 3].every(model =>
                                          world.vehicles.some(
                                            vehicle =>
                                              vehicle.model === model && vehicle.team === 'blue'
                                          )
                                        ),
                                      },
                                      {
                                        text: 'Fly north and claim the final mana gift',
                                        done: world.shrines.some(
                                          shrine =>
                                            shrine.kind === 'mana' &&
                                            shrine.rewardMana === 1_000_000 &&
                                            shrine.uses > 0
                                        ),
                                      },
                                    ]
                                  : []
  const pendingLoadingPhase = startup === 'loading' ? 'restore' : 'loading'
  return (
    <main
      ref={shell}
      className="game-shell"
      onPointerDownCapture={e => blockLoadingInteraction(e) || blockMessageModalInteraction(e)}
      onPointerUpCapture={e => blockLoadingInteraction(e) || blockMessageModalInteraction(e)}
      onContextMenuCapture={e => blockLoadingInteraction(e) || blockMessageModalInteraction(e)}
      onClickCapture={e => {
        if (blockLoadingInteraction(e) || blockMessageModalInteraction(e)) return
        if (
          world.inputMask &&
          !(e.target as Element).closest(
            '[data-fullscreen-control],.top-actions,.wordmark,.game-dialog,[data-original-pause-menu],[data-spell-test-menu],.campaign-messages,.skip-introduction,.desktop-recommendation,.loading-world,.end-screen,[data-world-selector],[data-original-main-menu],[data-startup-logo]'
          )
        ) {
          e.preventDefault()
          e.stopPropagation()
          return
        }
        const button = (e.target as Element).closest('button')
        // Dialogs remember their focused opener; keep it through the opening click.
        if (
          e.detail > 0 &&
          (e.target as Element).closest('.native-hud') &&
          button?.getAttribute('aria-haspopup') !== 'dialog'
        )
          button?.blur()
      }}
    >
      <FullscreenControl />
      <div className="world-viewport" ref={viewport} />
      <div className="world-vignette" />
      {desktopNotice && (
        <aside className="desktop-recommendation">
          <p id="screen-advice">
            <span className="game-a11y-status">{screenAdvice.join(' ')}</span>
            {screenAdvice.map(line => (
              <span className="advice-line" key={line} aria-hidden="true">
                <AdviceText
                  text={line}
                  ready={!!frontendAssets?.ingame.fonts}
                  highlighted={false}
                />
              </span>
            ))}
          </p>
          <button
            aria-label="Continue anyway"
            aria-describedby="screen-advice"
            onClick={() => {
              setDesktopNotice(false)
            }}
          >
            <span className="advice-line">
              <AdviceText
                text="Continue anyway"
                ready={!!frontendAssets?.ingame.fonts}
                highlighted
              />
            </span>
          </button>
        </aside>
      )}
      <aside
        className="campaign-messages"
        aria-label="Campaign messages"
        style={{ visibility: menu ? 'hidden' : undefined }}
      >
        {world.messages.slots
          .map((message, slot) => ({ message, slot }))
          .filter(entry => entry.message)
          .sort((a, b) => b.message!.age - a.message!.age)
          .map(({ message, slot }) => {
            const top = messageScreenY(message!.position, messageViewportHeight),
              height = messageScreenY(message!.height, messageViewportHeight)
            return (
              <details
                key={message!.serial}
                data-message-serial={message!.serial}
                ref={element => {
                  if (element) messageDetails.current.set(message!.serial, element)
                  else messageDetails.current.delete(message!.serial)
                }}
                onToggle={event => {
                  const details = event.currentTarget
                  // A queued native toggle may arrive after this slot or element retired.
                  if (
                    store.getWorld() !== world ||
                    world.messages.slots[slot] !== message ||
                    messageDetails.current.get(message!.serial) !== details
                  )
                    return
                  // A user-opened box replaces the open one, like a new 004af440 call.
                  if (details.open) showMessageBox(messageDetails.current.values(), details)
                  else closeReincarnationHint(message!)
                  syncMessageModal()
                }}
                style={
                  {
                    '--message-height': `${height}px`,
                    top: `${top}px`,
                  } as CSSProperties
                }
              >
                <summary
                  onPointerDown={event => {
                    if (event.button !== 2 || !event.shiftKey) return
                    event.preventDefault()
                    event.stopPropagation()
                    // 0x43127e consumes the press even on a protected notice.
                    const details = event.currentTarget.parentElement
                    if (
                      store.getWorld() !== world ||
                      world.messages.slots[slot] !== message ||
                      messageDetails.current.get(message!.serial) !== details ||
                      !(message!.flags & 1) ||
                      messageSession.current?.world === world ||
                      messageBoxRequested(world.messages) ||
                      openMessageBox(messageDetails.current.values())
                    )
                      return
                    removeMessage(world.messages, slot)
                    update()
                  }}
                  onContextMenu={event => {
                    if (event.button === 2 && event.shiftKey) event.preventDefault()
                  }}
                  aria-label="Read campaign message"
                  onClick={event => {
                    if (store.getWorld() !== world || world.messages.slots[slot] !== message) {
                      event.preventDefault()
                      return
                    }
                    const target = messageViewPoint(message!),
                      details = event.currentTarget.parentElement as HTMLDetailsElement
                    if (!details.open && target && engine.current?.world === world)
                      engine.current.focus(target, { animate: true })
                  }}
                >
                  <CampaignMessageTab message={message!} />
                </summary>
                <OriginalCampaignPopup
                  text={messageText(message!.stringId)}
                  flags={message!.flags}
                  onDismiss={() => {
                    if (store.getWorld() !== world || world.messages.slots[slot] !== message) return
                    if (closeReincarnationHint(message!)) {
                      const box = messageDetails.current.get(message!.serial)
                      if (box) box.open = false
                      syncMessageModal()
                    } else removeMessage(world.messages, slot)
                    update()
                  }}
                />
              </details>
            )
          })}
      </aside>
      {ready && (world.status === 'playing' || world.outcome.cameraPlaying) && (
        <CampaignCountdown turns={world.campaignTimer} levelFlags={world.manaWorld.levelFlags} />
      )}
      {ready &&
        (world.status === 'playing' || world.outcome.cameraPlaying) &&
        !!(world.flyby.flags & 1) && (
          <button className="skip-introduction" onClick={() => engine.current?.skipIntroduction()}>
            Skip introduction <kbd>ESC</kbd>
          </button>
        )}
      <p className="game-a11y-status" role="status" aria-atomic="true" data-route-announcement>
        {ready && world.routeNotice && (
          <span key={world.routeNotice.serial}>{routeNoticeText(world.routeNotice.message)}</span>
        )}
      </p>
      <p className="game-a11y-status" role="status" aria-atomic="true" data-order-announcement>
        {statusActive && !menu && !!world.orderAnnouncementSerial && (
          <span key={world.orderAnnouncementSerial}>{world.message}</span>
        )}
      </p>
      <div className="game-status">
        {statusActive && !world.orderAnnouncementSerial && (
          <div
            className="world-message"
            role="status"
            style={{ visibility: menu ? 'hidden' : undefined }}
          >
            <span>✧</span>
            {world.message}
          </div>
        )}
      </div>
      {ready &&
        startup === 'playing' &&
        world.paused &&
        !menu &&
        !selectorOpen &&
        !cheatsOpen &&
        world.status === 'playing' && <OriginalPauseStatus />}
      <p className="game-a11y-status" role="status" aria-atomic="true" data-target-announcement>
        {world.mode && (
          <>
            Choose where to {SPELLS.some(s => s.id === world.mode) ? 'cast' : 'build'} {modeName}.
            {Object.hasOwn(world.buildingDirections, world.mode) &&
              ' With battlefield focus, Space rotates the plan.'}
            {world.outcome.level === tutorialLevel
              ? ' Right-click the battlefield or select the same tool again to cancel.'
              : ' Right-click the battlefield or press Escape to cancel.'}
          </>
        )}
      </p>

      <aside ref={hudPanel} className="native-hud" aria-label="Tribe controls">
        <div className="minimap-wrap">
          <canvas
            ref={minimap}
            width={100}
            height={96}
            aria-label="Minimap. Click to move the camera."
          />
          <MinimapFrame key={hudSize} />
        </div>
        <nav className="dock-tabs" aria-label="Command categories">
          {(['buildings', 'spells', 'followers'] as const).map((t, i) => (
            <button
              key={t}
              aria-label={t}
              data-tooltip-hud={t}
              aria-describedby={`hud-tab-${t}-instructions`}
              aria-keyshortcuts={HUD_TAB_SHORTCUTS[t].code}
              aria-pressed={tab === t}
              className={tab === t ? 'active' : ''}
              onClick={() => {
                setTab(t)
                store.change(w => {
                  w.mode = null
                })
                setHover(null)
              }}
            >
              <HudSprite id={676 + i * 2 + Number(tab === t)} />
              <span id={`hud-tab-${t}-instructions`} hidden>
                {`${t} · ${HUD_TAB_SHORTCUTS[t].label}`}
              </span>
            </button>
          ))}
        </nav>
        <div className="shaman-controls">
          <button
            className="nearby-followers-button"
            aria-label="Nearby followers"
            aria-pressed={nearby}
            aria-describedby="nearby-hud-instructions"
            {...nearbyControl}
          >
            <HudSprite id={875 + Number(nearby) * 2 + Number(nearbyPressed)} />
            <span id="nearby-hud-instructions" hidden>
              Limit counts and selection to the camera area.
            </span>
          </button>
          <button
            className="portrait"
            aria-label="Select shaman"
            aria-describedby="shaman-portrait-instructions"
            data-tooltip-hud="shaman"
            disabled={!shaman || shaman.hp <= 0}
            {...followerControl(7)}
          >
            <span id="shaman-portrait-instructions" className="sr-only">
              Click to add to selection. Right-click or press Period to focus the camera on the
              Shaman.
            </span>
            <canvas ref={portrait} width={100} height={480} aria-hidden="true" />
          </button>
          <button
            className="help-button"
            aria-label="Menu"
            aria-haspopup="dialog"
            title="Help and game menu"
            onClick={openMenu}
          >
            <QueryControlArt />
          </button>
          <ShamanHealth health={shaman?.hp ?? 0} maximum={maxHp('shaman')} />
          {enemies.map(enemy => (
            <button
              key={enemy.tribe}
              className={`tribe-flag ${enemy.name.toLowerCase()}`}
              title={`${enemy.name}: ${enemy.units.filter(u => !u.ghost).length} followers`}
              aria-label={`Focus ${enemy.name} tribe`}
              onClick={() => {
                const u = enemy.units.find(isShaman) ?? enemy.units[0]
                if (u) engine.current?.focus(u, { animate: true })
              }}
            />
          ))}
        </div>
        <section className="tribe-classes" aria-label="Followers">
          <button
            className="population-button"
            aria-label="Select follower"
            aria-describedby="follower-hud-instructions"
            data-tooltip-hud="population"
            {...followerControl(0)}
          >
            <PopulationMeter
              population={population(world, 'blue')}
              capacity={populationLimit(world, 'blue')}
            />
            <FollowerNumber count={followerCounts.displayTotals[0]} total alternate={nearby} />
          </button>
          {followerClassControls(blue, followerCounts).map(u => (
            <button
              key={u.kind}
              aria-label={`Select ${u.kind}`}
              aria-describedby={u.enabled ? 'follower-hud-instructions' : undefined}
              data-tooltip-hud={u.enabled ? u.kind : undefined}
              disabled={!u.enabled}
              aria-pressed={selected.length > 0 && selected.every(s => s.kind === u.kind)}
              {...followerControl(nativeUnitModel(u.kind))}
            >
              {u.enabled && (
                <>
                  <FollowerIcon sprite={u.sprite} />
                  <FollowerNumber count={u.count} alternate={nearby} />
                </>
              )}
            </button>
          ))}
        </section>
        <span id="follower-hud-instructions" hidden>
          Click to select one. Ctrl selects five. Shift selects all. Right-click to focus the next
          follower.
        </span>
        <ManaMeter tribe={world.manaTribes[0]} world={world.manaWorld} />
        <section
          className={`command-dock${tab === 'followers' ? ' followers-dock' : ''}`}
          aria-label="Command panel"
        >
          {tab === 'followers' && (
            <FollowerTasks
              counts={followerCounts}
              vehicles={hudTransports(world)}
              transportPeople={hudTaskPeople(world, false)}
              transportControl={(model, kind) => followerControl(model, undefined, kind)}
              center={hudCamera}
              nearby={nearby}
              control={followerControl}
            />
          )}
          {tab === 'spells' && (
            <div className="spell-list" ref={bindSpellPanel}>
              {spellSlots.map((entry, index) => {
                if (!entry) return <span key={index} className="spell-empty" aria-hidden="true" />
                const { spell: s, visibility } = entry
                const player = world.manaWorld.playerTribe,
                  permanent = spellHudPermanent(world, s),
                  canCharge = permanent && spellHudCanCharge(world, s),
                  undiscovered = visibility === 'undiscovered',
                  interactive = visibility === 'visible',
                  instructions = `${s.id}-hud-instructions`,
                  hint = undiscovered
                    ? tooltipPalette.strings[834]
                    : `${s.name}${canCharge ? ' · Right-click to pause or resume charging · Ctrl: charge only this · Shift: all' : ''}`,
                  view = spellHudButton(visibility, {
                    model: s.model,
                    width: spellSlots.length === 17 && index === 16 ? 30 : 31,
                    permanent,
                    mode2ChargingAllowed: !!(world.manaWorld.gameFlags & 256),
                    charging:
                      canCharge &&
                      !(world.manaWorld.spells[player].disabled & (1 << (s.model - 1))),
                    // Legacy painter names correspond to +24 (held) and +12 (over).
                    hovered: interactive && heldSpell === s.id,
                    selected: pointedSpell === s.id,
                    stock: world.shots[s.id],
                    gifts: world.giftStocks
                      ? (world.giftStocks[s.id] ?? 0)
                      : world.giftCounts[s.id],
                    progress: world.manaTribes[player].spellProgress[s.model],
                  })
                const chooseSpell = () => {
                  if (!interactive || ordinaryCaptiveBlastBlocked(world, s.id)) return
                  store.change(w => {
                    w.mode = w.mode === s.id ? null : s.id
                  })
                }
                return (
                  <button
                    key={s.id}
                    ref={element => {
                      if (element) spellButtons.current.set(s.model, element)
                      else spellButtons.current.delete(s.model)
                    }}
                    className="spell-card"
                    data-spell-id={s.id}
                    data-undiscovered={undiscovered || undefined}
                    onPointerEnter={() => setPointedSpell(s.id)}
                    onPointerLeave={() => setPointedSpell(null)}
                    style={{
                      borderImageSource: `url('/original/hud-${view.frame}.png')`,
                      cursor: undiscovered ? 'default' : undefined,
                    }}
                    aria-label={
                      undiscovered ? 'Undiscovered spell' : `${s.name}, ${world.shots[s.id]} shots`
                    }
                    aria-disabled={visibility !== 'visible'}
                    aria-pressed={interactive && world.mode === s.id}
                    aria-describedby={instructions}
                    onPointerDown={e => {
                      spellPress.current = e.button === 0 ? e.currentTarget : null
                    }}
                    onPointerCancel={() => {
                      spellPress.current = null
                    }}
                    // The native left callback 0x49e5c0 ignores modifiers. macOS emits
                    // contextmenu instead of click for Ctrl + primary, so that release
                    // selects once here and the click path ignores pointer Ctrl clicks.
                    onPointerUp={e => {
                      const pressed = spellPress.current === e.currentTarget
                      spellPress.current = null
                      if (pressed && e.button === 0 && e.ctrlKey) chooseSpell()
                    }}
                    onClick={e => {
                      if (!e.ctrlKey || !e.detail) chooseSpell()
                    }}
                    onContextMenu={e => {
                      e.preventDefault()
                      if (undiscovered || (e.button === 0 && e.ctrlKey)) return
                      if (spellChargingCommand(world, s, e))
                        store.change(w => {
                          rightClickSpellCharging(w, s, e)
                        })
                    }}
                    data-tooltip-hud={s.id}
                    onMouseEnter={() => {
                      if (!undiscovered) setHover(s.id)
                    }}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => {
                      if (!undiscovered) setHover(s.id)
                    }}
                    onBlur={() => setHover(null)}
                  >
                    <SpellButtonArt view={view} />
                    <span id={instructions} className="sr-only">
                      {hint}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
          {tab === 'buildings' && (
            <div
              ref={bindHudPress}
              className="building-list"
              onContextMenu={event => event.preventDefault()}
            >
              {BUILDINGS.map(b => (
                <button
                  key={b.id}
                  ref={buildingButtonRefs.get(b.id)}
                  {...buildingButtonState(b.id)}
                  className="building-card"
                  aria-label={`${b.name}, ${b.cost} wood`}
                  aria-pressed={world.mode === b.id}
                  onClick={event =>
                    store.change(w => {
                      // 0049d9b0: without Shift, tribe command 0x7a restarts the Guard Post chain.
                      if (!event.shiftKey) resetGuardPostChain(w)
                      w.mode = w.mode === b.id ? null : b.id
                    })
                  }
                  onMouseEnter={() => setHover(b.id)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(b.id)}
                  onBlur={() => setHover(null)}
                >
                  <BuildingIcon kind={b.id} />
                  {isBuildingControl(b.id) && buildingControlEnabled(world, b.id) && (
                    <span id={`${b.id}-hud-instructions`} className="sr-only">
                      With battlefield focus, Space rotates the plan.{' '}
                      {b.id === 'hut'
                        ? 'Right-click to focus on your huts.'
                        : 'Right-click to focus on your buildings of this type.'}
                    </span>
                  )}
                  {b.id === 'hut' && world.tutorialHighlight === 2 && (
                    <canvas
                      className="tutorial-hut-highlight"
                      width={53}
                      height={59}
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        pointerEvents: 'none',
                        imageRendering: 'pixelated',
                        zIndex: 1,
                      }}
                    />
                  )}
                </button>
              ))}
              {/* Ninth panel descriptor (005cc458 + 8 * 0x42): menu model 17. */}
              <button
                key="guardPost"
                disabled={!world.unlockedGuardPost}
                className="building-card"
                aria-label={`${GUARD_POST.name}, no wood`}
                aria-pressed={world.mode === 'guardPost'}
                data-tooltip-hud={world.unlockedGuardPost ? 'guardPost' : undefined}
                aria-describedby={
                  world.unlockedGuardPost ? 'guardPost-hud-instructions' : undefined
                }
                {...buildingFocusEvents}
                onClick={event =>
                  store.change(w => {
                    if (!event.shiftKey) resetGuardPostChain(w)
                    w.mode = w.mode === 'guardPost' ? null : 'guardPost'
                  })
                }
                onMouseEnter={() => setHover('guardPost')}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover('guardPost')}
                onBlur={() => setHover(null)}
              >
                <GuardPostIcon />
                {world.unlockedGuardPost && (
                  <span id="guardPost-hud-instructions" className="sr-only">
                    Ctrl-click the battlefield to keep placing. Right-click to focus on your Guard
                    Posts.
                  </span>
                )}
              </button>
            </div>
          )}
          {tab === 'followers' && selected.some(u => u.kind === 'spy') && (
            <div className="follower-list">
              {enemies.map(enemy => (
                <button
                  key={`disguise-${enemy.tribe}`}
                  aria-label={`Disguise selected spies as ${enemy.name}`}
                  title={`Disguise selected spies as ${enemy.name}`}
                  onClick={() =>
                    store.change(w => {
                      disguiseSelectedSpies(w, enemy.tribe)
                    })
                  }
                >
                  {enemy.name}
                </button>
              ))}
            </div>
          )}
        </section>
        <div className="top-actions">
          <button
            aria-label={world.paused ? 'Resume game' : 'Pause game'}
            title="Pause / resume · Space"
            onClick={() =>
              store.change(w => {
                w.paused = !w.paused
              })
            }
          >
            {world.paused ? '▷' : 'Ⅱ'}
          </button>
          <button
            aria-label="Game settings"
            aria-haspopup="dialog"
            title="Game settings"
            onClick={openMenu}
          >
            ☰
          </button>
        </div>
      </aside>

      {startup === 'choice' && !startupLogoDone && (
        <StartupLogo
          sound={audioPreferences.sound}
          volume={volume}
          onComplete={finishStartupLogo}
        />
      )}
      {startup === 'choice' && startupLogoDone && !startupCampaign && frontendAssets && (
        <OriginalMainMenu
          prepared={frontendAssets}
          sound={audioPreferences.sound}
          volume={volume}
          hasCheckpoint={store.hasCheckpoint()}
          checkpointReadStatus={store.getCheckpointReadStatus()}
          onRetryCheckpoint={() => {
            void store.restoreCheckpoint()
          }}
          onNewGame={() => setStartupCampaign(true)}
          onTutorial={() => startMission(tutorialLevel)}
          onLoad={loadCheckpoint}
          renderOptions={(onBack, onTextRowsChange) => (
            <OriginalOptions
              skin="frontend"
              preparedFrontend={frontendAssets}
              onBack={onBack}
              onTextRowsChange={onTextRowsChange}
              volume={volume}
              musicVolume={musicVolume}
              storageNotice={audioStorageNotice}
              gamePreferences={gamePreferences}
              onGamePreferences={changeGamePreferences}
              staySelected={staySelected}
              onToggleStaySelected={toggleStaySelected}
              gameStorageNotice={gameStorageNotice}
              onVolume={nextVolume =>
                changeAudioPreferences({ ...audioPreferences, volume: nextVolume })
              }
              onMusicVolume={nextVolume =>
                changeAudioPreferences({ ...audioPreferences, musicVolume: nextVolume })
              }
            />
          )}
        />
      )}
      {((startup === 'choice' && startupCampaign) || selectorOpen) && (
        <dialog
          ref={startupDialog}
          className={worldSelectorStyles.dialog}
          data-world-selector
          aria-label="Start game"
          onCancel={event => {
            event.preventDefault()
            if (selectorOpen) {
              setSelectorOpen(false)
              if (world.status === 'playing') openMenu()
            } else setStartupCampaign(false)
          }}
        >
          <WorldSelector
            missions={missionNumbers}
            replacingWorld={selectorOpen}
            completed={completedMissions}
            hasCheckpoint={store.hasCheckpoint()}
            onStart={startMission}
            onTutorial={() => startMission(tutorialLevel)}
            onLoad={loadCheckpoint}
            onBack={
              selectorOpen
                ? () => {
                    setSelectorOpen(false)
                    if (world.status === 'playing') openMenu()
                  }
                : () => setStartupCampaign(false)
            }
          />
        </dialog>
      )}
      {(startup === 'loading' || (startup === 'playing' && (!ready || error))) && (
        <OriginalLoadingScreen
          key={error ? 'failed' : startup}
          phase={error ? 'failed' : pendingLoadingPhase}
          error={error}
          onRetry={retryLoad}
        />
      )}
      {world.status !== 'playing' && !world.outcome.cameraPlaying && (
        <OriginalResultScreen
          status={world.status}
          level={world.outcome.level}
          player={world.manaWorld.playerTribe + 1}
          enemyTribesDestroyed={world.outcome.defeatedCounts[world.manaWorld.playerTribe]}
          time={world.time}
          spaceTurn={ready && resultCanSelect(world) ? world.turn : undefined}
          primaryLabel={
            world.status === 'won' && nextMission
              ? `Continue to Mission ${nextMission}`
              : 'Restart Level'
          }
          onPrimary={world.status === 'won' && nextMission ? continueCampaign : restart}
          onSelectLevel={openSelector}
        />
      )}
      {cheatsOpen && (
        <SpellTestMenu
          store={store}
          sceneRef={engine}
          onClose={() => setCheatsOpen(false)}
          onSelect={spell => {
            store.change(w => {
              w.mode = spell
            })
            setTab('spells')
            setCheatsOpen(false)
          }}
        />
      )}
      {menu && (
        <OriginalPauseMenu
          prepared={frontendAssets?.ingame}
          tutorial={world.outcome.level === tutorialLevel}
          hasCheckpoint={store.hasCheckpoint()}
          checkpointReadStatus={store.getCheckpointReadStatus()}
          onRetryCheckpoint={() => {
            void store.restoreCheckpoint()
          }}
          onContinue={closeMenu}
          onSave={saveCheckpoint}
          saveDisabledReason={store.hasUsedCheats() ? CHEAT_SAVE_NOTICE : undefined}
          onLoad={loadCheckpoint}
          onRestart={restart}
          onQuitLevel={quitLevel}
          onQuitGame={exitTutorial}
          renderOptions={onBack => (
            <OriginalOptions
              skin="ingame"
              preparedIngame={frontendAssets?.ingame}
              onBack={onBack}
              volume={volume}
              musicVolume={musicVolume}
              storageNotice={audioStorageNotice}
              gamePreferences={gamePreferences}
              onGamePreferences={changeGamePreferences}
              staySelected={staySelected}
              onToggleStaySelected={toggleStaySelected}
              gameStorageNotice={gameStorageNotice}
              onVolume={nextVolume =>
                changeAudioPreferences({ ...audioPreferences, volume: nextVolume })
              }
              onMusicVolume={nextVolume =>
                changeAudioPreferences({ ...audioPreferences, musicVolume: nextVolume })
              }
              compatibility={
                <>
                  {engine.current && [18, 19, 22].includes(world.outcome.level) && (
                    <ClearanceArtOption scene={engine.current} />
                  )}
                  <p>
                    {world.outcome.level === tutorialLevel
                      ? 'Leave the World View with Return, then learn to move and rotate the camera.'
                      : world.outcome.level === 1
                        ? 'Worship for Land Bridge, discover warrior training, then defeat every Dakini follower.'
                        : world.outcome.level === 2
                          ? 'Open the way with the Totem Pole, claim Tornado, then defeat every Matak follower.'
                          : world.outcome.level === 3
                            ? 'Use Swarm against the Chumara, steal Temple knowledge, then train preachers to turn their followers.'
                            : world.outcome.level === 4
                              ? 'Convert Wildmen, discover the Guard Tower, claim Lightning, then defeat the Matak.'
                              : world.outcome.level === 5
                                ? 'Claim the Boat from the stone head, board your followers, cross the water, then defeat the Dakini.'
                                : world.outcome.level === 6
                                  ? 'Establish your settlement, then defeat both the Chumara and Matak tribes.'
                                  : world.outcome.level === 7
                                    ? 'Convert Wildmen, claim Invisibility from the stone head, then conceal followers before engaging the Chumara.'
                                    : world.outcome.level === 8
                                      ? 'Claim Firewarrior training from the Vault, build the school, then train ranged defenders against the Dakini.'
                                      : world.outcome.level === 9
                                        ? 'Claim Boat House knowledge from the Vault, build at the shore, then send a Brave inside to build and board a Boat.'
                                        : world.outcome.level === 10
                                          ? 'Board two followers onto the provided Boat, cross the water, and worship the Totem Pole before the island sinks.'
                                          : world.outcome.level === 11
                                            ? 'Explore the Hypnotise, Swamp, and Flatten knowledge sites before facing the Chumara and Matak tribes.'
                                            : world.outcome.level === 12
                                              ? 'Prepare for all three Enemy tribes and seek Tornado, Spy Training, and Erosion knowledge.'
                                              : world.outcome.level === 13
                                                ? 'Seek Balloon Hut, Firestorm, Shield, Volcano, and Earthquake knowledge before facing the Chumara and Matak tribes.'
                                                : world.outcome.level === 14
                                                  ? 'Worship the stone heads to claim Angel of Death, Earthquake, and Land Bridge before facing all three Enemy tribes.'
                                                  : world.outcome.level === 15
                                                    ? 'Free your imprisoned Shaman before the Dakini timer expires.'
                                                    : world.outcome.level === 16
                                                      ? 'Claim Bloodlust, cast it on your followers, and use their fighting frenzy against every enemy tribe.'
                                                      : world.outcome.level === 17
                                                        ? 'Claim Armageddon and survive the final arena battle against every tribe.'
                                                        : world.outcome.level === 20
                                                          ? 'Create new land for war by following the linked stone heads through Land Bridge, Flatten, Firestorm, and Volcano.'
                                                          : world.outcome.level === 21
                                                            ? 'Focus mana on Convert Wild, then send three followers to the fault’s Flatten totem before it erupts.'
                                                            : world.outcome.level === 22
                                                              ? 'Restore your magic at the southern stone head, cross the water alone, and steal enemy transport to reach the other tribes.'
                                                              : world.outcome.level === 18 ||
                                                                  world.outcome.level === 23
                                                                ? "Prepare for the enemy tribes' powerful magic and seek Armageddon."
                                                                : null}
                  </p>
                  <div className="menu-actions">
                    <button
                      className="secondary-button"
                      onClick={() => {
                        setMenu(false)
                        openSelector()
                      }}
                    >
                      Select Level
                    </button>
                  </div>
                  {objectives.length > 0 && (
                    <details className="menu-objectives">
                      <summary>
                        Objectives · {objectives.filter(o => o.done).length} / {objectives.length}
                      </summary>
                      <ul>
                        {objectives.map(o => (
                          <li key={o.text}>
                            {o.done ? '✓ ' : ''}
                            {o.text}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                  <div className="menu-utilities">
                    <span>{timeLabel(world.time)}</span>
                    <button
                      onClick={() => {
                        store.change(w => {
                          w.speed = w.speed === 1 ? 2 : 1
                        })
                      }}
                    >
                      {world.speed}× game speed
                    </button>
                    <button
                      onClick={() => pendingMenuCamera.current.push(scene => scene.zoom(true))}
                    >
                      Zoom in
                    </button>
                    <button
                      onClick={() => pendingMenuCamera.current.push(scene => scene.zoom(false))}
                    >
                      Zoom out
                    </button>
                    <button
                      onClick={() =>
                        pendingMenuCamera.current.push(scene =>
                          scene.focus(shaman ?? HOME, { animate: true })
                        )
                      }
                    >
                      Focus settlement
                    </button>
                  </div>
                  <p>Camera changes apply when you continue.</p>
                  <button
                    className="secondary-button"
                    aria-pressed={!!engine.current?.fpsGraph}
                    onClick={() => {
                      engine.current?.togglePerformance()
                      update()
                    }}
                  >
                    Toggle performance overlay · F8
                  </button>
                  <label className="hud-settings">
                    HUD size
                    <select
                      aria-label="HUD size"
                      value={hudSize}
                      onChange={e => {
                        setHudSize(e.target.value)
                        try {
                          localStorage.setItem('hud-size', e.target.value)
                        } catch {
                          // Keep the session preference when storage is unavailable.
                        }
                      }}
                    >
                      <option value="auto">Automatic</option>
                      {[1, 1.5, 2, 2.5, 3, 4].map(size => (
                        <option key={size} value={size}>
                          {size * 100}%
                        </option>
                      ))}
                    </select>
                    <span>Fits your window without stretching.</span>
                  </label>
                  <h3>Controls</h3>
                  <div className="help-grid">
                    <span>Click</span>
                    <strong>Select a follower or give a move / attack order</strong>
                    <span>Right-click / Escape</span>
                    <strong>Cancel targeting, then deselect followers · Orders keep running</strong>
                    <span>Drag on land</span>
                    <strong>Select a group · Ctrl adds to selection</strong>
                    <span>Shift Z / X / C / V · Z / X / C / V</span>
                    <strong>Set camera bookmarks · Recall them</strong>
                    <span>Ctrl-click / Shift-click</span>
                    <strong>Toggle a follower / Give an order through friendly followers</strong>
                    <span>HUD follower buttons</span>
                    <strong>
                      Click adds one · Ctrl adds five · Shift adds all · Right-click focuses next
                    </strong>
                    <span>Right / middle drag</span>
                    <strong>Right drag turns the view · middle drag moves it</strong>
                    <span>Scroll · = / −</span>
                    <strong>Switch view · W / A / S to move · Q / E to turn</strong>
                    <span>↑ / ↓ · ← / →</span>
                    <strong>
                      Move forward / back ·{' '}
                      {gamePreferences.rotation === 'cursor' ? 'Rotate' : 'Pan'} left / right
                    </strong>
                    <span>Ctrl + ← / → · Shift</span>
                    <strong>
                      {gamePreferences.rotation === 'cursor' ? 'Pan sideways' : 'Rotate'} · Hold
                      Shift for fast panning
                    </strong>
                    <span>Delete / Page Down</span>
                    <strong>
                      {gamePreferences.rotation === 'cursor' ? 'Pan sideways' : 'Rotate'} · Ctrl
                      swaps pan and turn
                    </strong>
                    <span>Flip Rotation</span>
                    <strong>
                      Keyboard turn direction is{' '}
                      {gamePreferences.flipRotation ? 'reversed' : 'normal'} · Mouse drag and
                      sideways pan are unchanged
                    </strong>
                    <span>Screen edges</span>
                    <strong>Move the pointer to an outer edge to scroll</strong>
                    <span>Shift 1–6 · 1–6 · Alt 1–6</span>
                    <strong>
                      Store selected followers as group 1–6 · Select that group (Ctrl adds) · Select
                      it and move the camera to it
                    </strong>
                    <span>Shift+Backspace · , (comma)</span>
                    <strong>
                      Add back the followers you last ordered or deselected · Hold to show every
                      group number
                    </strong>
                    <span>7 / 8 / 9 / 0 · B</span>
                    <strong>
                      Browser additions: choose Firestorm / Earthquake / Tornado / Shield · Open
                      buildings · Pick other spells from the spells tab
                    </strong>
                    <span>Space with a building plan</span>
                    <strong>Rotate the entrance before placing</strong>
                    <span>F8</span>
                    <strong>Toggle live FPS, frame times and CPU/render diagnostics</strong>
                    <span>Return · Shift / Ctrl + Return</span>
                    <strong>
                      Enter or leave the World View · Instantly, without the transition
                    </strong>
                    <span>. (period) / H</span>
                    <strong>Camera to the Shaman / to your reincarnation site</strong>
                    <span>D</span>
                    <strong>Scatter selected followers · Selection and orders are kept</strong>
                    <span>F / G / Space / Esc</span>
                    <strong>Focus selection / guard shaman / pause / cancel</strong>
                    <span>Ctrl-click with a spell</span>
                    <strong>Cast and keep the spell selected · Plain click casts once</strong>
                    <span>Right-click a spell · Ctrl · Shift</span>
                    <strong>
                      Pause or resume its charging · Charge only that spell (repeat to restore) ·
                      Pause or resume all spells together
                    </strong>
                    <span>Ctrl+Alt-click</span>
                    <strong>
                      Add a patrol point (one point guards that area; two to eight points loop) · On
                      your shaman: guard her
                    </strong>
                    <span>N</span>
                    <strong>Patrolling followers leave for their next queued order</strong>
                    <span>Shift+right-click</span>
                    <strong>Remove a Guard Post (its guards stay)</strong>
                  </div>
                  <BrowserHelpTips level={world.outcome.level} />
                  <div className="audio-settings">
                    <button
                      className="secondary-button"
                      data-option-key="audio"
                      aria-label={soundOn ? '♪ Sound on' : '♫ Enable sound'}
                      onClick={toggleSound}
                      disabled={soundPending}
                      aria-busy={soundPending}
                    >
                      {soundOn ? '♪ Sound on' : '♫ Enable sound'}
                    </button>
                  </div>
                  {audioStorageNotice && <p role="status">{audioStorageNotice}</p>}
                  {audioStartNotice && <p role="status">{audioStartNotice}</p>}
                  <details className="reference-details">
                    <summary>About this recreation & references</summary>
                    <p>
                      Mission 1 reference: The Journey Begins. Terrain, starting objects and shrine
                      timings were read from the supplied original level file. Building and tree
                      meshes, texture coordinates, layered unit animations, HUD artwork and
                      landscape bank c were decoded from the supplied game archive. The browser
                      renderer approximates the original lighting, terrain displacement and water
                      animation. Selection voices, spell cues and combat sounds use the original
                      recordings. Original music and percussion now play alongside environmental
                      sounds; exact world mixing, activity ownership and the complete native sound
                      scheduler are still being reconstructed. Village growth and mana use rules
                      traced from the executable. Combat state selection, pathfinding and defensive
                      AI still differ from the original.
                    </p>
                    <div>
                      <a
                        href="https://store.steampowered.com/app/2616430/Populous_The_Beginning/"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Original game & visual references ↗
                      </a>
                      <a
                        href="https://wiki.popre.net/Populous%3A_The_Beginning"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Gameplay reference ↗
                      </a>
                      <a
                        href="https://www.youtube.com/watch?v=kIY_4F47R6Q"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Mark Knight’s original soundtrack ↗
                      </a>
                      <a
                        href="https://sounds.spriters-resource.com/pc_computer/populousbegin/asset/393974/"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Shaman voice reference ↗
                      </a>
                    </div>
                  </details>
                </>
              }
            />
          )}
        />
      )}
    </main>
  )
}
