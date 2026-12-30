/**
 * Who plays with whom, and who watches: one list, a row for each player. A click on Join leads there, and a mouse
 * can drag a row too. The host moves everybody. What comes of it, the server says.
 */
import {
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type { Room, RoomPlace, RoomSeat, Watcher } from '../../parts.ts'
import { Dropdown, Field, List } from '../parts/parts.tsx'
import type { Given } from './match.ts'
import { NAME } from './people.ts'

/** By seat, as in the original. */
export const TRIBES = ['Blue', 'Red', 'Yellow', 'Green']
/** Class with the colour of a tribe. Who watches has a number of his own, and no colour. */
export const tribeOf = (who: number) => (TRIBES[who] ? `pop-${TRIBES[who].toLowerCase()}` : '')

/** A way to the server and back in milliseconds: from here on it is felt, and from here on it disturbs. */
const [FELT, BAD] = [120, 250]
/** The letters of the original have a 1 that nobody knows for one. */
export const NUMBERS = ['', 'one', 'two', 'three', 'four']
/** A mouse that moves so far drags, in pixels. So long a row waits for the server where it was dropped. */
const [FAR, WAITS] = [5, 1000]

type Seen = Pick<Given, 'room' | 'people'>

/** So many players the map is for. */
export const placesOf = ({ maps, options, seats }: Room) =>
  maps.find(({ map }) => map === options.map)?.players ?? seats.length
export const playing = ({ seats }: Room) => seats.filter(Boolean).length
/** The seats of the team of a player, or nothing. */
const teamOf = ({ teams }: Room, who: number) => teams.find(team => team.includes(who))

/** What will be played. */
export function gameOf({ teams }: Pick<Room, 'teams'>): string {
  const sizes = teams.map(team => team.length)
  if (sizes.length < 2) return sizes[0]! > 1 ? 'All in one team' : 'Waiting for players'
  if (sizes.length > 2 && sizes.every(size => size === 1)) return 'All against all'
  const words = sizes.map(size => NUMBERS[size]).join(' vs ')
  return words[0]!.toUpperCase() + words.slice(1)
}

/** Whether somebody can come to this place, and it is another one than he has. */
function canGo(room: Room, who: number, { team, watch }: RoomPlace): boolean {
  const own = teamOf(room, who)
  if (watch) return own !== undefined
  if (!own) return playing(room) < placesOf(room)
  return team === -1 ? own.length > 1 : room.seats[who]!.team !== team
}

export function Ping({ room, one, seat }: { room: Room; one: RoomSeat; seat: number }) {
  const trip = seat === room.you ? room.trip : one.trip
  // After a match all have left it, but some are still in the room
  if (one.out && (room.state !== 'ended' || !one.here)) return <span>Has left</span>
  if (!one.here) return <span className="pop-red">Connection lost</span>
  if (trip === undefined) return null
  const colour = trip < FELT ? '' : trip < BAD ? 'pop-yellow' : 'pop-red'
  return <span className={colour}>{Math.round(trip)} ms</span>
}

export function Teams({ room, people }: Seen) {
  const { seats, teams, watchers, state, you, host } = room
  const waits = state === 'waits'
  const drag = useDrag(room)
  const draft = useState<Draft>()
  /** Those whom he can move. */
  const movable = you === host ? [...teams.flat(), ...watchers.map(({ who }) => who)] : [you]
  return (
    <div className="pop-teams" {...drag}>
      <List>
        {teams.map((team, i) => {
          const number = seats[team[0]!]!.team
          return (
            <Group
              key={number}
              {...{ room }}
              name={`Team ${NUMBERS[i + 1]}`}
              place={{ team: number }}
            >
              {team.map(seat => (
                <Player
                  // An open choice stays with him when he changes his seat
                  key={seats[seat]!.number ?? seat}
                  {...{ room, people, seat, draft }}
                  one={seats[seat]!}
                />
              ))}
            </Group>
          )
        })}
        {waits && movable.some(who => canGo(room, who, { team: -1 })) && <NewTeam {...{ room }} />}
        {(waits || watchers.length > 0) && (
          <Group {...{ room }} name="Watching" place={{ watch: true }}>
            <div className="pop-watchers">
              {watchers.map(one => (
                <Spectator key={one.who} {...{ room, people, one, draft }} />
              ))}
              {!watchers.length && <small>Nobody</small>}
            </div>
          </Group>
        )}
      </List>
    </div>
  )
}

/** A click on the heading does what its button says. */
function Group({
  room,
  name,
  place,
  children,
}: {
  room: Room
  name: string
  place: RoomPlace
  children: ReactNode
}) {
  const { you, state } = room
  const waits = state === 'waits'
  const goes = waits && canGo(room, you, place)
  /** Why he only watches. */
  const isFull = waits && place.watch && you > 3 && playing(room) >= placesOf(room)
  return (
    <section
      className={goes ? 'pop-group pop-goes' : 'pop-group'}
      data-to={JSON.stringify(place)}
      onClick={({ target }) => {
        if (goes && !(target as Element).closest('.pop-card')) room.move(place)
      }}
    >
      <h2>
        {name}
        {goes && (
          <button type="button" className="pop-light">
            Join
          </button>
        )}
        {isFull && <small>All places are taken</small>}
      </h2>
      {children}
    </section>
  )
}

function NewTeam({ room }: { room: Room }) {
  const place = { team: -1 }
  return (
    <button
      type="button"
      className="pop-new"
      data-to={JSON.stringify(place)}
      onClick={() => room.move(place)}
      disabled={!canGo(room, room.you, place)}
    >
      + New team
    </button>
  )
}

type Deed = readonly [does: () => void, words: string]

/** What can be done with somebody else: the host moves him, a player only goes to him. */
function deedsFor({ room, people }: Seen, who: number): Deed[] {
  const { you, host, state, seats, teams } = room
  const person = people.at(who)!
  const mute: Deed = [() => people.mute(person, !person.muted), person.muted ? 'Unmute' : 'Mute']
  if (state !== 'waits') return [mute]
  const place = (team: number) => ({ team: seats[teams[team]![0]!]!.team })
  if (you !== host) {
    const its = teams.findIndex(team => team.includes(who))
    if (its < 0 || !canGo(room, you, place(its))) return [mute]
    return [[() => room.move(place(its)), `Join team ${NUMBERS[its + 1]}`], mute]
  }
  const ways: [RoomPlace, string][] = [
    ...teams.map((_, i): [RoomPlace, string] => [place(i), `To team ${NUMBERS[i + 1]}`]),
    [{ team: -1 }, 'To a new team'],
    [{ watch: true }, 'To Watching'],
  ]
  return [
    ...ways
      .filter(([to]) => canGo(room, who, to))
      .map(([to, words]): Deed => [() => room.move(to, who), words]),
    mute,
    [() => room.kick(who), 'Kick'],
  ]
}
const Deeds = ({ given, who, children }: { given: Seen; who: number; children: ReactNode }) => (
  <Dropdown<Deed[0] | undefined>
    value={undefined}
    choices={deedsFor(given, who)}
    onChange={does => does?.()}
  >
    {children}
  </Dropdown>
)

function Player({
  room,
  people,
  one,
  seat,
  draft,
}: Seen & { one: RoomSeat; seat: number; draft: Drafts }) {
  const { you, host, state, seats } = room
  const { name, muted } = people.at(seat)!
  const waits = state === 'waits'
  const { wants } = one
  const tribe = tribeOf(seat)
  return (
    <div className="pop-card" data-who={seat} data-own={seat === you}>
      {waits && (seat === you || you === host) ? (
        <Colour {...{ room, seat, one }} />
      ) : (
        <i className={tribe} />
      )}
      {seat === you ? (
        <div>
          <OwnName {...{ name, tribe, draft, waits }} onChange={room.name} />
        </div>
      ) : (
        <Deeds given={{ room, people }} who={seat}>
          <b className={tribe}>{name}</b>
          {muted && <small>Muted</small>}
        </Deeds>
      )}
      {waits &&
        one.here &&
        (wants !== undefined && wants === you ? (
          <button type="button" className="pop-light" onClick={() => room.move({ seat })}>
            Swap colours?
          </button>
        ) : wants !== undefined && seats[wants] ? (
          <small className={tribeOf(wants)}>Wants {TRIBES[wants]!.toLowerCase()}</small>
        ) : seat === host ? (
          <small className="pop-gold">Host</small>
        ) : one.ready ? (
          <small className="pop-green">Ready</small>
        ) : (
          <small className="pop-dim">Not ready</small>
        ))}
      <small className="pop-dim">
        <Ping {...{ room, one, seat }} />
      </small>
    </div>
  )
}

/** The colour of a player, which is his start on the map too, and the others that he can have. */
function Colour({ room, seat, one }: { room: Room; seat: number; one: RoomSeat }) {
  const { seats, you, host } = room
  const wordsFor = (to: number) =>
    !seats[to] || to === seat
      ? TRIBES[to]!
      : you === host
        ? `${TRIBES[to]}: swap with ${seats[to].name}`
        : `${TRIBES[to]}: ask ${seats[to].name}`
  return (
    <Dropdown
      value={one.wants ?? seat}
      choices={TRIBES.slice(0, placesOf(room)).map((_, to) => [to, wordsFor(to)] as const)}
      onChange={to => room.move({ seat: to }, seat)}
    >
      <i className={tribeOf(seat)} />
    </Dropdown>
  )
}

function Spectator({ room, people, one: { who }, draft }: Seen & { one: Watcher; draft: Drafts }) {
  const { you, host, state } = room
  const { name, muted } = people.at(who)!
  const waits = state === 'waits'
  const isHost = who === host && waits && <small className="pop-gold">Host</small>
  return (
    <div className="pop-card pop-watcher" data-who={who} data-own={who === you}>
      {who === you ? (
        <div>
          <OwnName {...{ name, draft, waits }} onChange={room.name} />
          {isHost}
        </div>
      ) : (
        <Deeds given={{ room, people }} {...{ who }}>
          <b>{name}</b>
          {isHost}
          {muted && <small>Muted</small>}
        </Deeds>
      )}
    </div>
  )
}

/** What the player has typed as his name. */
interface Draft {
  text: string
  /** He is in the field. */
  types: boolean
  /** The name before. */
  old: string
}
type Drafts = [Draft | undefined, (draft?: Draft) => void]

/**
 * "Ann, you". A click on it lets him write. The others hear of it when it is ready. The draft outlives the row, because somebody
 * can move that meanwhile.
 */
function OwnName({
  name,
  tribe,
  waits,
  draft: [draft, setDraft],
  onChange,
}: {
  name: string
  tribe?: string
  /** He can change it. */
  waits: boolean
  draft: Drafts
  onChange(name: string): void
}) {
  const box = useRef<HTMLSpanElement>(null)
  // In a new row he types on
  useLayoutEffect(() => {
    const input = box.current?.querySelector('input')
    if (!input || input === document.activeElement) return
    input.focus()
    if (draft!.text === name) input.select()
  })
  const you = <small>you</small>
  if (!waits)
    return (
      <>
        <b className={tribe}>{name}</b>
        {you}
      </>
    )
  const type = (text: string) => setDraft({ text: text.slice(0, NAME), types: true, old: name })
  function done() {
    if (!draft?.types) return
    const text = draft.text.trim() || name
    if (text !== name) onChange(text)
    setDraft({ text, types: false, old: name })
  }
  // What is ready stays until the server has said it
  const value = draft && (draft.types || draft.old === name) ? draft.text : name
  return (
    <span className={`pop-name ${tribe ?? ''}`} ref={box} onBlur={done}>
      {draft?.types ? (
        // The keys go back to the window, and that ends it
        <Field
          {...{ value }}
          onChange={type}
          onEnter={() => box.current!.closest<HTMLElement>('.pop-window')!.focus()}
        />
      ) : (
        <button type="button" title="Change your name" onClick={() => type(value)}>
          <b>{value}</b>
          {/* The pen goes into the next line only with the end of the name */}
          {'\u00a0'}
          <svg viewBox="0 0 9 9" shapeRendering="crispEdges">
            <path
              fill="currentColor"
              d="M6 0h1v1h1v1h1v1H8v1H7V3H6V2H5V1h1zM4 2h1v1h1v1h1v1H6v1H5v1H4v1H3v1H0V6h1V5h1V4h1V3h1z"
            />
          </svg>
          {you}
        </button>
      )}
    </span>
  )
}

const placeIn = (box: HTMLElement) => JSON.parse(box.dataset.to!) as RoomPlace

/**
 * A mouse drags a picture of the row, and the row stays until the server has moved it. With fingers a list
 * scrolls, so they press.
 */
function useDrag(room: Room) {
  const held = useRef<{
    card: HTMLElement
    who: number
    /** Who he is and in which team, or that he watches. */
    from: string
    x: number
    y: number
    image?: HTMLElement
  }>(undefined)
  const over = useRef<HTMLElement>(undefined)
  /** The click at the end of a drag is for nobody. */
  const skips = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const placeOf = (who: number) => {
    const { number, team } = room.seats[who] ?? {}
    return `${number} ${team} ${room.watchers.some(one => one.who === who)}`
  }
  function drop() {
    clearTimeout(timer.current)
    held.current?.image?.remove()
    held.current?.card.classList.remove('pop-away')
    over.current?.classList.remove('pop-lit')
    held.current = over.current = timer.current = undefined
  }
  // The server has moved him, or he is gone. What others do does not take him out of the hand
  useLayoutEffect(() => {
    const now = held.current
    if (now && (now.from !== placeOf(now.who) || room.state !== 'waits')) drop()
  })
  // oxlint-disable-next-line react/exhaustive-effect-dependencies -- only at the end
  useLayoutEffect(() => drop, [])

  return {
    onClickCapture: (event: MouseEvent) => skips.current && event.stopPropagation(),
    onPointerDown({ target, clientX: x, clientY: y, button, pointerType }: PointerEvent) {
      skips.current = false
      const card = (target as Element).closest<HTMLElement>('[data-who]')
      if (!card || button || pointerType !== 'mouse' || room.state !== 'waits') return
      // In his name he marks letters
      if ((target as Element).closest('input, .pop-options')) return
      const who = Number(card.dataset.who)
      if (who !== room.you && room.you !== room.host) return
      drop()
      held.current = { card, who, from: placeOf(who), x, y }
    },
    onPointerMove({ clientX: x, clientY: y, currentTarget, pointerId, buttons }: PointerEvent) {
      const now = held.current
      if (!now || timer.current) return
      if (!buttons) return drop()
      if (!now.image) {
        if (Math.hypot(x - now.x, y - now.y) < FAR) return
        skips.current = true
        currentTarget.setPointerCapture(pointerId)
        const { left, top, width, height } = now.card.getBoundingClientRect()
        now.image = now.card.cloneNode(true) as HTMLElement
        now.image.classList.add('pop-held')
        for (const [key, value] of Object.entries({ left, top, width, height }))
          now.image.style.setProperty(key, `${value}px`)
        currentTarget.append(now.image)
        now.card.classList.add('pop-away')
      }
      now.image.style.translate = `${x - now.x}px ${y - now.y}px`
      const under = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-to]')
      const box = under && canGo(room, now.who, placeIn(under)) ? under : undefined
      if (box === over.current) return
      over.current?.classList.remove('pop-lit')
      box?.classList.add('pop-lit')
      over.current = box
    },
    onPointerUp() {
      const [now, box] = [held.current, over.current]
      if (!now?.image || !box?.isConnected) return drop()
      room.move(placeIn(box), now.who)
      timer.current = setTimeout(drop, WAITS)
    },
    onPointerCancel: drop,
  }
}
