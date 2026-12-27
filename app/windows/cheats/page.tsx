import { type PointerEvent, useEffect, useReducer, useRef, useSyncExternalStore } from 'react'
import { CHEATS_ON } from '../../../game/situation.ts'
import { useGame } from '../place.tsx'
import { Button, Choice, Heading, Row, Slider, Switch, Text } from '../parts/parts.tsx'
import { type Needs, pressCheat } from './cheats.ts'
// oxlint-disable-next-line import/no-unassigned-import -- Vite puts it into the page
import './cheats.css'

/** Where the browser keeps how the window was left. */
const STORE = 'cheats window'
/** CSS pixels that the pointer goes before a press on the title is a drag. */
const DRAGS = 4
/** Where the slider stands while the mission has its own light. */
const USUAL = 9
const MARKS = [
  ['Dawn', 6.5],
  ['Noon', 12],
  ['Dusk', 17.5],
  ['Night', 22],
] as const
/** How long a day can be, in minutes. */
const DAYS = [1, 2, 5, 10, 20, 40].map(one => [one, `${one} min`] as const)
/** The settings for the weather, and whether the time runs. */
const [WEATHER, RUNS] = ['2d-hd weather', '2d-hd time']
/** The digit of each, see `CHEATS` in app/controls/keys.ts. */
const [ON_OFF, FREE] = [0, 2]
const CHEATS = [
  ['10,000 mana', 1],
  ['Free spells', FREE],
  ['All spells', 3],
  ['All buildings', 4],
  ['Charge all spells', 5],
] as const
/** Bit of `tribe.flags`: spells cost nothing. */
const FREE_SPELLS = 8

/** From the right and the top of the page, in CSS pixels. */
interface Left {
  open: boolean
  x: number
  y: number
}
let left: Left = { open: true, x: 0, y: 40 }
try {
  left = { ...left, ...(JSON.parse(localStorage.getItem(STORE) ?? '{}') as Partial<Left>) }
} catch {
  // Broken, or the browser refuses
}
const tellers = new Set<() => void>()
const listen = (tell: () => void) => {
  tellers.add(tell)
  return () => void tellers.delete(tell)
}
function leave(change: Partial<Left>) {
  left = { ...left, ...change }
  for (const tell of tellers) tell()
  try {
    localStorage.setItem(STORE, JSON.stringify(left))
  } catch {
    // The browser refuses
  }
}
/** Never out of the page. */
function put({ offsetWidth, offsetHeight }: HTMLElement, wantedX: number, wantedY: number) {
  const x = Math.min(Math.max(wantedX, 0), Math.max(innerWidth - offsetWidth, 0))
  const y = Math.min(Math.max(wantedY, 0), Math.max(innerHeight - offsetHeight, 0))
  if (x !== left.x || y !== left.y) leave({ x, y })
}
export const fold = () => leave({ open: !left.open })

export function Cheats(needs: Needs) {
  const { open, x, y } = useSyncExternalStore(listen, () => left)
  const frame = useRef<HTMLDivElement>(null)
  const held = useRef<{ x: number; y: number; drags: boolean }>(undefined)
  // Open it is larger
  useEffect(() => {
    const fit = () => put(frame.current!, left.x, left.y)
    fit()
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  })

  function down({ button, clientX, clientY, pointerId, currentTarget }: PointerEvent<HTMLElement>) {
    if (button) return
    currentTarget.setPointerCapture(pointerId)
    held.current = { x: clientX + x, y: clientY - y, drags: false }
  }
  function move({ clientX, clientY }: PointerEvent) {
    const from = held.current
    if (!from) return
    const [toX, toY] = [from.x - clientX, clientY - from.y]
    from.drags ||= Math.hypot(toX - x, toY - y) > DRAGS
    if (from.drags) put(frame.current!, toX, toY)
  }
  function up() {
    if (held.current && !held.current.drags) fold()
    held.current = undefined
  }
  return (
    <div className="pop-cheats" ref={frame} style={{ right: x, top: y }}>
      <header
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => void (held.current = undefined)}
      >
        <span>Cheats</span>
        <i>{open ? '-' : '+'}</i>
      </header>
      {open && (
        <div>
          <Look {...needs} />
          <Original />
        </div>
      )}
    </div>
  )
}

const clock = (hour: number) => {
  const minutes = Math.round(hour * 60) % (24 * 60)
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}

function Look({ picture, settings }: Needs) {
  const { sky } = picture
  const [, drawn] = useReducer((count: number) => count + 1, 0)
  useEffect(() => settings.on(drawn), [settings])
  // It moves by itself while the time runs, and others may write it
  useGame(() => Math.round((sky.hour ?? -1) * 60))
  const change = (to: Partial<typeof sky>) => {
    Object.assign(sky, to)
    drawn()
  }
  const isOwn = sky.hour === undefined
  const weather = settings.all.find(({ name }) => name === WEATHER)
  return (
    <section>
      {picture.looks.hd === 'off' && (
        <Text small>Time and weather only show in the look 2D-HD.</Text>
      )}
      <Heading>Time of day</Heading>
      <Slider
        value={sky.hour ?? USUAL}
        from={0}
        to={24}
        step={1 / 12}
        show={hour => (isOwn ? '' : clock(hour))}
        onChange={hour => change({ hour })}
      />
      <nav>
        {MARKS.map(([name, hour]) => (
          <Button key={name} onClick={() => change({ hour })}>
            {name}
          </Button>
        ))}
      </nav>
      <Row label="As in the mission">
        <Switch
          value={isOwn}
          onChange={own => {
            settings.set(RUNS, false)
            change({ hour: own ? undefined : USUAL })
          }}
        />
      </Row>
      <Row label="Time runs">
        <Switch
          value={sky.runs}
          onChange={runs => {
            // It goes on from the hour that is there, and stops at it
            const { hour } = sky
            settings.set(RUNS, runs)
            change({ hour })
          }}
        />
      </Row>
      {sky.runs && (
        <Row label="A day takes">
          <Choice value={sky.minutes} choices={DAYS} onChange={minutes => change({ minutes })} />
        </Row>
      )}
      {weather?.choices && (
        <>
          <Heading>Weather</Heading>
          <nav>
            {weather.choices.map(([value, name]) => (
              <Chosen key={name} on={settings.get(WEATHER) === value}>
                <Button onClick={() => settings.set(WEATHER, value)}>{name}</Button>
              </Chosen>
            ))}
          </nav>
          <Row label="Wind">
            <Slider
              value={sky.wind}
              from={0}
              to={3}
              step={0.1}
              show={wind => `${wind.toFixed(1)} x`}
              onChange={wind => change({ wind })}
            />
          </Row>
        </>
      )}
    </section>
  )
}

const Chosen = ({ on, children }: { on: boolean; children: React.ReactNode }) => (
  <span className={on ? 'pop-chosen' : ''}>{children}</span>
)

/** The cheats of the original. The buttons press its keys, so the game hears the same. */
function Original() {
  const isOn = useGame(({ globals }) => (globals.session_flags & CHEATS_ON) !== 0)
  const isFree = useGame(({ player }) => (player.flags & FREE_SPELLS) !== 0)
  return (
    <section>
      <Heading>Cheats of the original</Heading>
      <Row label="Switched on">
        <Switch value={isOn} onChange={() => pressCheat(ON_OFF)} />
      </Row>
      <nav>
        {CHEATS.map(([name, digit]) => (
          <Button
            key={name}
            disabled={!isOn || (digit === FREE && isFree)}
            onClick={() => pressCheat(digit)}
          >
            {name}
          </Button>
        ))}
      </nav>
    </section>
  )
}
