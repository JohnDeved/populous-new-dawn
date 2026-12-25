import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type CSSProperties,
} from 'react'
import {
  campaignMissionAvailable,
  campaignMissions,
  missingPrerequisites,
  recommendedCampaignMission,
} from './world-selector-data'
import { selectorArt, selectorWorld } from './world-selector-art'
import styles from './world-selector.module.css'
import { titles } from './original-result-ui.json'
import { WorldSelectorScene } from './world-selector-scene'
import {
  SelectorLabel,
  SelectorTitle,
  SelectorTooltip,
  useSelectorArt,
} from './world-selector-text'

interface Props {
  missions: readonly number[]
  completed: readonly number[]
  hasCheckpoint: boolean
  onStart: (mission: number) => void
  onTutorial: () => void
  onLoad: () => void
  onBack?: () => void
  replacingWorld?: boolean
}

export function WorldSelector({
  missions,
  completed,
  hasCheckpoint,
  onStart,
  onTutorial,
  onLoad,
  onBack,
  replacingWorld = false,
}: Props) {
  const container = useRef<HTMLElement>(null)
  const backdrop = useRef<HTMLCanvasElement>(null)
  const directHeading = useRef<HTMLHeadingElement>(null)
  const focusDirectHeading = useRef(false)
  const focusCampaignPanel = useRef(false)
  const descriptionId = useId()
  const [selected, setSelected] = useState(() => recommendedCampaignMission(completed))
  const [allMissions, setAllMissions] = useState(false)
  const [compatibility, setCompatibility] = useState(false)
  const [failedArt, setFailedArt] = useState<string[]>([])
  const art = useSelectorArt()
  const label = (text: string) => <SelectorLabel text={text} ready={art.normal} />
  useLayoutEffect(() => {
    if (compatibility) return
    if (!allMissions && backdrop.current?.width) backdrop.current.width = 0
    if (focusCampaignPanel.current && !allMissions) {
      focusCampaignPanel.current = false
      // Campaign worlds also removes its switch. Return to a non-launch glyph
      // even when the campaign view was already mounted.
      container.current
        ?.querySelector<HTMLButtonElement>(`[data-selector-mission="${selected}"]`)
        ?.focus()
      return
    }
    if (!focusDirectHeading.current || !allMissions) return
    focusDirectHeading.current = false
    // The activated switch disappears. Focus a non-action heading so a held
    // Enter/Space cannot follow it into a mission launch; Tab reaches the grid.
    directHeading.current?.focus({ preventScroll: true })
  }, [allMissions, compatibility, selected])
  const { panel: panelArt, cursor } = selectorArt(selected)
  const artFailed = failedArt.includes(panelArt[0])
  const failArt = () =>
    setFailedArt(previous =>
      previous.includes(panelArt[0]) ? previous : [...previous, panelArt[0]]
    )
  function prerequisites(mission: number) {
    const missing = missingPrerequisites(mission, completed)
    return `Mission${missing.length > 1 ? 's' : ''} ${missing.join(' and ')} to continue`
  }
  const worlds = campaignMissions.map(mission => {
    if (completed.includes(mission))
      return {
        mission,
        state: 'Completed',
        description: 'Completed, ready to replay',
        tooltip: 980,
      }
    if (campaignMissionAvailable(mission, completed))
      return {
        mission,
        state: 'Available',
        description: missions.includes(mission) ? 'Available' : 'Not playable in this version',
        tooltip: 979,
      }
    return {
      mission,
      state: 'Locked',
      description: `Locked, complete ${prerequisites(mission)}`,
    }
  })
  function glyphPlace(mission: number) {
    const { localXY, width, height } = selectorWorld(mission).panel
    const place = { '--x': localXY[0], '--y': localXY[1], '--width': width, '--height': height }
    return place as CSSProperties
  }
  function glyphArt(mission: number) {
    const { availableFrame, completedFrame } = selectorWorld(mission).panel
    const frame = completed.includes(mission) ? completedFrame : availableFrame
    return panelArt[String(frame) as keyof typeof panelArt]
  }
  const inspected = worlds.find(world => world.mission === selected)
  function missionName(mission: number) {
    return `Mission ${mission}${completed.includes(mission) ? ', completed' : ''}`
  }
  const showLegend = missions.some(mission => completed.includes(mission))
  const available = campaignMissionAvailable(selected, completed)
  const canStart = available && missions.includes(selected)
  const isCompleted = completed.includes(selected)
  let status = 'Available'
  if (isCompleted) status = 'Completed - ready to replay'
  else if (!available) status = `Complete ${prerequisites(selected)}.`
  else if (!canStart) status = 'Not playable in this version'

  function navigate(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const availableMissions = campaignMissions.filter(mission =>
      campaignMissionAvailable(mission, completed)
    )
    // Locked worlds can still be inspected through the panel. Search from that
    // mission's position rather than treating it as a missing available index.
    const next =
      event.key === 'ArrowLeft'
        ? (availableMissions.findLast(mission => mission < selected) ??
          availableMissions[availableMissions.length - 1])
        : (availableMissions.find(mission => mission > selected) ?? availableMissions[0])
    setSelected(next)
    // Keep panel activation tied to the world just selected by the arrow key.
    // Arrows on Start retain its focus so Enter still launches that world.
    if (event.currentTarget.hasAttribute('data-selector-mission')) {
      container.current
        ?.querySelector<HTMLButtonElement>(`[data-selector-mission="${next}"]`)
        ?.focus()
    }
  }

  return (
    <section
      ref={container}
      className={`${styles.selector} ${styles.nativePointer}`}
      data-direct={allMissions}
      data-selector-font={art.normal}
      data-selector-highlight={art.highlight}
      data-selector-completed={art.completed}
      aria-label="World selection"
      style={
        {
          '--selector-cursor': `url("${cursor}") 0 0`,
        } as CSSProperties
      }
    >
      <h2 className={styles.visuallyHidden}>Select Level</h2>
      <canvas
        ref={backdrop}
        className={styles.scene}
        hidden={!allMissions}
        width={0}
        height={480}
        aria-hidden="true"
      />
      <button
        className={styles.compatibilityToggle}
        aria-expanded={compatibility}
        aria-controls="selector-browser-controls"
        onClick={() => setCompatibility(value => !value)}
      >
        {label('Browser controls')}
      </button>
      {compatibility && (
        <section
          id="selector-browser-controls"
          className={styles.compatibility}
          aria-label="Browser compatibility controls"
        >
          <div className={styles.tabs}>
            <button
              aria-pressed={!allMissions}
              onClick={() => {
                focusCampaignPanel.current = true
                setAllMissions(false)
                setCompatibility(false)
              }}
            >
              {label('Campaign worlds')}
            </button>
            <button
              aria-pressed={allMissions}
              onClick={() => {
                focusDirectHeading.current = true
                setAllMissions(true)
                setCompatibility(false)
              }}
            >
              {label('All missions')}
            </button>
          </div>
          <label>
            {label('Inspect campaign world')}
            <span className={styles.inspector}>
              <select
                aria-label="Inspect campaign world"
                value={selected}
                onChange={event => {
                  const mission = campaignMissions.find(
                    value => value === Number(event.target.value)
                  )
                  if (mission) setSelected(mission)
                  setAllMissions(false)
                }}
              >
                {worlds.map(({ mission, state }) => (
                  <option key={mission} value={mission}>
                    Mission {mission} · {state}
                  </option>
                ))}
              </select>
              {art.normal && inspected && (
                <span className={styles.inspected} aria-hidden="true">
                  {label(`Mission ${selected} : ${inspected.state}`)}
                </span>
              )}
            </span>
          </label>
          <div className={styles.compatibilityActions}>
            <button onClick={onTutorial}>{label('Tutorial')}</button>
            {hasCheckpoint && <button onClick={onLoad}>{label('Load Game')}</button>}
            {onBack && <button onClick={onBack}>{label('Back')}</button>}
          </div>
          {allMissions && (
            <p>
              {label('Voice control example')}
              <br />
              {label(missionName(selected))}
            </p>
          )}
          {replacingWorld && (
            <p>
              {label('Starting a mission')} {label('replaces the current world.')}
            </p>
          )}
        </section>
      )}
      {allMissions ? (
        <section className={styles.direct} aria-label="All missions">
          <h3 ref={directHeading} tabIndex={-1} aria-describedby={descriptionId}>
            {label('Choose any playable mission')}
          </h3>
          <p id={descriptionId} className={styles.visuallyHidden}>
            Direct access is available here, independently of campaign progress. Buttons are named
            Mission followed by the number and, when applicable, completed.
          </p>
          <div
            className={styles.missions}
            style={
              { '--rows': Math.ceil((missions.length + Number(showLegend)) / 2) } as CSSProperties
            }
          >
            {missions.map(mission => (
              <button
                key={mission}
                aria-label={missionName(mission)}
                aria-describedby={`${descriptionId}-title-${mission}`}
                onClick={() => onStart(mission)}
              >
                <span className={styles.missionLine}>
                  {completed.includes(mission) && (
                    <span className={styles.completed} aria-hidden="true">
                      {art.completed ? null : '✓'}
                    </span>
                  )}
                  <span id={`${descriptionId}-title-${mission}`}>
                    {label(titles[String(mission) as keyof typeof titles] ?? `Mission ${mission}`)}
                  </span>
                </span>
              </button>
            ))}
            {showLegend && (
              <span className={styles.legend} aria-hidden="true">
                <span className={styles.missionLine}>
                  <span className={styles.completed}>{art.completed ? null : '✓'}</span>
                  {label('Completed')}
                </span>
              </span>
            )}
          </div>
        </section>
      ) : (
        <>
          <WorldSelectorScene
            mission={selected}
            progressionMission={recommendedCampaignMission(completed)}
            backdrop={compatibility ? backdrop : undefined}
          />
          <div className={styles.selectedTitle}>
            <p role="status" className={canStart ? styles.visuallyHidden : styles.lockedStatus}>
              {label(status)}
            </p>
            <SelectorTitle mission={selected} />
          </div>
          <div
            className={`${styles.panel} ${artFailed ? styles.artFallback : ''}`}
            aria-label="Campaign status panel"
          >
            {!artFailed && (
              <img className={styles.panelArt} src={panelArt[0]} alt="" onError={failArt} />
            )}
            <div className={styles.panelGlyphs}>
              {worlds.map(({ mission, description, tooltip }) => (
                <button
                  key={mission}
                  className={`${styles.panelGlyph} ${mission >= 16 && mission <= 21 ? styles.branchGlyph : ''}`}
                  aria-label={`Panel Mission ${mission}${completed.includes(mission) ? ', completed' : ''}`}
                  aria-pressed={mission === selected}
                  data-selector-mission={mission}
                  aria-describedby={`${descriptionId}-${mission}`}
                  data-selector-tooltip={tooltip}
                  onKeyDown={navigate}
                  onClick={() => setSelected(mission)}
                  style={glyphPlace(mission)}
                >
                  <span id={`${descriptionId}-${mission}`} className={styles.visuallyHidden}>
                    {description}
                  </span>
                  {artFailed && <span>{mission}</span>}
                  {!artFailed && tooltip && (
                    <img src={glyphArt(mission)} alt="" onError={failArt} />
                  )}
                </button>
              ))}
            </div>
            <button
              className={styles.start}
              disabled={!canStart}
              data-selector-tooltip={canStart ? 978 : undefined}
              aria-label={isCompleted ? `Replay Mission ${selected}` : `Start Mission ${selected}`}
              onKeyDown={navigate}
              onClick={() => onStart(selected)}
            >
              {!artFailed && <img src={panelArt[10]} alt="" onError={failArt} />}
              <span className={artFailed ? undefined : styles.visuallyHidden}>Start</span>
            </button>
          </div>
          <SelectorTooltip key={selected} mission={selected} container={container} />
        </>
      )}
    </section>
  )
}
