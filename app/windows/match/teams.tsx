/**
 * Who plays with whom, and who watches. A click into a box leads there, and a mouse can drag a card too. The
 * host moves everybody. What comes of it, the server says.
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
import { Button, Dropdown, Field, List } from '../parts/parts.tsx'
import type { Given } from './match.ts'
import { NAME } from './people.ts'

/** By seat, as in the original. */
export const TRIBES = ['Blue', 'Red', 'Yellow', 'Green']
/** Class with the colour of a tribe. Who watches has a number of his own, and none. */
export const tribeOf = (who: number) => `pop-${TRIBES[who]?.toLowerCase() ?? 'watcher'}`

/** A way to the server and back in milliseconds: from here on it is felt, and from here on it disturbs. */
const [FELT, BAD] = [120, 250]
/** The letters of the original have a 1 that nobody knows for one. */
const NUMBERS = ['', 'one', 'two', 'three', 'four']
/** A mouse that moves so far drags, in pixels. So long a card waits for the server where it was dropped. */
const [FAR, WAITS] = [5, 1000]

type Seen = Pick<Given, 'room' | 'people'>

/** So many players the map is for. */
export const placesOf = ({ maps, options, seats }: Room) =>
  maps.find(({ map }) => map === options.map)?.players ?? seats.length
const playing = ({ seats }: Room) => seats.filter(Boolean).length
/** The seats of the team of a player, or nothing. */
const teamOf = ({ teams }: Room, who: number) => teams.find(team => team.includes(who))

/** What will be played. */
export function gameOf({ teams }: Pick<Room, 'teams'>): string {
  const sizes = teams.map(team => team.length)
  if (sizes.length < 2) return sizes[0]! > 1 ? 'All in one team' : 'Waiting for players'
  return sizes.length > 2 && sizes.every(size => size === 1)
    ? 'All against all'
    : sizes.map(size => NUMBERS[size]).join(' vs ')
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
  const colour = trip < FELT ? 'pop-green' : trip < BAD ? 'pop-yellow' : 'pop-red'
  return <span className={colour}>{Math.round(trip)} ms</span>
}

export function Teams({ room, people }: Seen) {
  const { seats, teams, watchers, you, state } = room
  const waits = state === 'waits'
  const places = waits ? placesOf(room) : teams.length
  const isFull = playing(room) >= places
  const mayMove = (who: number) => waits && (who === you || you === room.host)
  const order = JSON.stringify([teams, watchers.map(({ who }) => who)])
  const drag = useDrag(order, mayMove, (who, place) => {
    if (!canGo(room, who, place)) return false
    room.move(place, who)
    return true
  })
  /** One place for each player that the map can have, so nothing moves when somebody comes. */
  const boxes = Array.from({ length: Math.max(places, teams.length) }, (_, i) => {
    const team = teams[i]
    if (team)
      return (
        <Box
          key={i}
          {...{ room }}
          name={`Team ${NUMBERS[i + 1]}`}
          place={{ team: seats[team[0]!]!.team }}
        >
          {team.map(seat => (
            <Player key={seat} {...{ room, people, seat }} one={seats[seat]!} />
          ))}
        </Box>
      )
    return i === teams.length && waits ? <NewTeam key={i} {...{ room }} /> : <div key={i} />
  })
  return (
    <div className="pop-teams" {...drag}>
      <div className="pop-boxes">
        {boxes.flatMap((box, i) => [
          i > 0 && (
            <b key={`vs ${i}`} className="pop-gold">
              {i < Math.max(teams.length, 2) && 'VS'}
            </b>
          ),
          box,
        ])}
      </div>
      <Box
        {...{ room }}
        name="Watching"
        place={{ watch: true }}
        note={isFull && waits && watchers.length ? 'All places are taken' : ''}
      >
        <List>
          <div className="pop-watchers">
            {watchers.map(one => (
              <Spectator key={one.who} {...{ room, people, one }} />
            ))}
          </div>
        </List>
      </Box>
    </div>
  )
}

/** A click anywhere in it does what its button says. */
function Box({
  room,
  name,
  place,
  note,
  children,
}: {
  room: Room
  name: string
  place: RoomPlace
  note?: string
  children: ReactNode
}) {
  const { you, state } = room
  const goes = state === 'waits' && canGo(room, you, place)
  return (
    <div
      className={goes ? 'pop-box pop-goes' : 'pop-box'}
      data-to={JSON.stringify(place)}
      onClick={({ target }) => {
        if (goes && !(target as Element).closest('.pop-card, aside')) room.move(place)
      }}
    >
      <small>
        <span>{name}</span>
        {note && <span>{note}</span>}
        {goes && <button type="button">{place.watch ? 'Watch' : 'Join'}</button>}
      </small>
      {children}
    </div>
  )
}

function NewTeam({ room }: { room: Room }) {
  const place = { team: -1 }
  return (
    <button
      type="button"
      className="pop-box pop-new"
      data-to={JSON.stringify(place)}
      onClick={() => room.move(place)}
      disabled={!canGo(room, room.you, place)}
    >
      New team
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

function Player({ room, people, one, seat }: Seen & { one: RoomSeat; seat: number }) {
  const { you, host, state, seats } = room
  const { name, muted } = people.at(seat)!
  const waits = state === 'waits'
  const { wants } = one
  const tribe = tribeOf(seat)
  const asks = waits && wants !== undefined && wants === you
  return (
    <div className="pop-card" data-who={seat} data-own={seat === you}>
      {waits && (seat === you || you === host) ? (
        <Colour {...{ room, seat, one }} />
      ) : (
        <i className={tribe} />
      )}
      {seat === you ? (
        waits ? (
          <OwnName key={name} {...{ name, tribe }} onChange={room.name} />
        ) : (
          <b className={tribe}>{name}</b>
        )
      ) : (
        <Deeds given={{ room, people }} who={seat}>
          <b className={tribe}>{name}</b>
        </Deeds>
      )}
      <small>
        {asks ? (
          <Button onClick={() => room.move({ seat })}>Swap colours?</Button>
        ) : (
          <>
            {seat === host && state !== 'ended' && <span className="pop-gold">Host</span>}
            {waits && one.ready && <span className="pop-green">Ready</span>}
            {waits && wants !== undefined && seats[wants] ? (
              <span className={tribeOf(wants)}>Wants {TRIBES[wants]!.toLowerCase()}</span>
            ) : (
              <Ping {...{ room, one, seat }} />
            )}
            {muted && <span>Muted</span>}
          </>
        )}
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

function Spectator({ room, people, one: { who, trip } }: Seen & { one: Watcher }) {
  const { you, host, state } = room
  const { name, muted } = people.at(who)!
  const words = (
    <>
      <span>{name}</span>
      {who === host && state === 'waits' && <span className="pop-gold">Host</span>}
      {muted && <span>Muted</span>}
      {!muted && state === 'waits' && trip !== undefined && <span>{Math.round(trip)} ms</span>}
    </>
  )
  return (
    <div className="pop-card pop-watcher" data-who={who} data-own={who === you}>
      {who === you ? (
        <b>{words}</b>
      ) : (
        <Deeds given={{ room, people }} {...{ who }}>
          {words}
        </Deeds>
      )}
    </div>
  )
}

/** The others hear of it when it is ready. */
function OwnName({
  name,
  tribe,
  onChange,
}: {
  name: string
  tribe: string
  onChange(name: string): void
}) {
  const [value, setValue] = useState(name)
  const done = () => {
    if (value.trim() && value !== name) onChange(value.trim())
    else setValue(name)
  }
  return (
    <span className={tribe} onBlur={done}>
      <Field {...{ value }} onChange={given => setValue(given.slice(0, NAME))} onEnter={done} />
    </span>
  )
}

/**
 * A mouse drags a picture of the card, and the card stays until the server has moved it. With fingers a list
 * scrolls, so they press. `order`: another one, and everything is where it belongs.
 */
function useDrag(
  order: string,
  mayMove: (who: number) => boolean,
  move: (who: number, place: RoomPlace) => boolean
) {
  const held = useRef<{ card: HTMLElement; x: number; y: number; image?: HTMLElement }>(undefined)
  const over = useRef<Element>(undefined)
  /** The click at the end of a drag is for nobody. */
  const skips = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  function drop() {
    clearTimeout(timer.current)
    held.current?.image?.remove()
    held.current?.card.classList.remove('pop-away')
    over.current?.classList.remove('pop-lit')
    held.current = over.current = timer.current = undefined
  }
  // oxlint-disable-next-line react/exhaustive-effect-dependencies -- anew with every order
  useLayoutEffect(() => drop, [order])

  return {
    onClickCapture: (event: MouseEvent) => skips.current && event.stopPropagation(),
    onPointerDown({ target, clientX: x, clientY: y, button, pointerType }: PointerEvent) {
      skips.current = false
      const card = (target as Element).closest<HTMLElement>('[data-who]')
      if (!card || button || pointerType !== 'mouse') return
      if ((target as Element).closest('input, .pop-options')) return
      if (!mayMove(Number(card.dataset.who))) return
      drop()
      held.current = { card, x, y }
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
      const box = document.elementFromPoint(x, y)?.closest('[data-to]') ?? undefined
      if (box === over.current) return
      over.current?.classList.remove('pop-lit')
      box?.classList.add('pop-lit')
      over.current = box
    },
    onPointerUp() {
      const now = held.current
      const to = (over.current as HTMLElement | undefined)?.dataset.to
      if (!now?.image || !now.card.isConnected || !to) return drop()
      if (!move(Number(now.card.dataset.who), JSON.parse(to) as RoomPlace)) return drop()
      timer.current = setTimeout(drop, WAITS)
    },
    onPointerCancel: drop,
  }
}
