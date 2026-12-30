import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { Drawn, Room, RoomSeat } from '../../parts.ts'
import {
  Button,
  Dropdown,
  Field,
  Heading,
  List,
  Row,
  Sure,
  Tabs,
  Text,
  Window,
} from '../parts/parts.tsx'
import type { Given } from './match.ts'
import { NAME, type People, type Person, WORDS } from './people.ts'
// oxlint-disable-next-line import/no-unassigned-import -- Vite puts it into the page
import './match.css'

/** Numbers of texts of the original. Of what is new it has none. */
const [START, BACK, MULTIPLAYER, PLAYERS, EMPTY] = [318, 328, 307, 339, 345]
const [READY, CREATE, JOIN, CONNECTING, PLAYER_NAME, MESSAGE, LOADING] = [
  386, 455, 456, 481, 485, 486, 515,
]
/** By seat, as in the original. */
const TRIBES = ['Blue', 'Red', 'Yellow', 'Green']
/** Class with the colour of a tribe. */
export const tribeOf = (seat: number) => `pop-${TRIBES[seat]!.toLowerCase()}`

const ALONE = [1, 1, 1, 1]
/** Teams with four seats. */
const PAIRS = [
  [ALONE, 'No allies'],
  [[2, 2, 3, 3], 'Blue + Red'],
  [[2, 3, 2, 3], 'Blue + Yellow'],
  [[2, 3, 3, 2], 'Blue + Green'],
] as const
/** A way to the server and back in milliseconds: from here on it is felt, and from here on it disturbs. */
const [FELT, BAD] = [120, 250]
/** How long the question stays whether the player wants to leave, in milliseconds. */
const ASKS = 4000

/** Draws the component anew after each change of the room, and when somebody is muted. */
export const usePeople = (people: People) => useSyncExternalStore(people.on, () => people.count)

/** For somebody who has watched the match. */
export function wonBy({ winners, seats }: Room): string {
  if (!winners) return 'You have stopped watching'
  const names = winners.map(seat => seats[seat]?.name ?? TRIBES[seat]!)
  if (!names.length) return 'All have left the game'
  return names.length > 1 ? `${names.join(' and ')} have won` : `${names[0]} has won`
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

/** In place of the original's menu Multiplayer: the way to a room, the room, and the result. */
export function RoomPage(given: Given) {
  const { room, people } = given
  usePeople(people)
  if (room.state === 'none') return <Enter {...given} />
  if (room.state === 'enters') return <Waits {...given} />
  return <InRoom {...given} />
}

function Enter({ game, room, settings, hasMods, onBack }: Given) {
  const [name, setName] = useState(String(settings.get('player name') ?? ''))
  const [link, setLink] = useState('')
  const [wrong, setWrong] = useState(false)
  function join() {
    if (link.trim()) setWrong(!room.enter(link.trim()))
  }
  return (
    <Window title={game.text(MULTIPLAYER)} onClose={onBack}>
      <List>
        {room.notice && !room.link && <Text>{room.notice}</Text>}
        {room.notice && room.link && (
          <Row label={room.notice}>
            {/* The address still leads into the room. It can also need the newest page */}
            <Button onClick={() => location.reload()}>Try again</Button>
          </Row>
        )}
        {hasMods() && (
          <Text>
            Mods rest in a match. The page loads again without them. Afterwards they come back.
          </Text>
        )}
        <Row label={game.text(PLAYER_NAME)}>
          <Field
            value={name}
            onChange={value => {
              setName(value.slice(0, NAME))
              room.name(value.slice(0, NAME))
            }}
          />
        </Row>
        <Row
          label={game.text(CREATE)}
          hint="You get a link. Whoever opens it is in your game, without an account."
        >
          <Button onClick={room.create}>Create</Button>
        </Row>
        <Row
          label={game.text(JOIN)}
          hint={
            wrong ? 'This is no link and no code of a game.' : 'The link or the code of a game.'
          }
        >
          <span className="pop-join">
            <Field value={link} onChange={setLink} onEnter={join} />
            <Button onClick={join} disabled={!link.trim()}>
              Join
            </Button>
          </span>
        </Row>
      </List>
      <footer>
        <Button onClick={onBack}>{game.text(BACK)}</Button>
      </footer>
    </Window>
  )
}

/** On the way into a room. */
const Waits = ({ game, room }: Given) => (
  <Window title={game.text(MULTIPLAYER)} onClose={room.leave}>
    <div className="pop-waits-for">
      <Text>{room.notice ?? `${game.text(CONNECTING)}...`}</Text>
    </div>
    <footer>
      <Button onClick={room.leave}>{game.text(BACK)}</Button>
    </footer>
  </Window>
)

/** On a phone one part after the other shows. The width is that of parts.css. */
const phone = matchMedia('(max-width: 480px)')
const onPhone = (tell: () => void) => {
  phone.addEventListener('change', tell)
  return () => phone.removeEventListener('change', tell)
}

function InRoom({ game, room, people }: Given) {
  const isNarrow = useSyncExternalStore(onPhone, () => phone.matches)
  const [open, setOpen] = useState(0)
  /** The last line that was seen while the chat did not show. */
  const [seen, setSeen] = useState(-1)
  const [asks, setAsks] = useState(false)
  useEffect(() => {
    if (!asks) return
    const timer = setTimeout(() => setAsks(false), ASKS)
    return () => clearTimeout(timer)
  }, [asks])
  const { you, seats, state } = room
  const ended = state === 'ended'
  const me = seats[you]
  const hasPlace = you < (placesOf(room) ?? seats.length)
  const leave = () => (asks || ended ? room.leave() : setAsks(true))

  const last = people.lines.at(-1)?.id ?? -1
  const news = people.lines.filter(({ id, who }) => who && id > seen).length
  const parts: [string, ReactNode][] = [
    [game.text(PLAYERS), <Seats key="players" {...{ game, room, people }} />],
    ['Chat', <Chat key="chat" {...{ game, room, people }} />],
    ['Map', <Land key="map" {...{ room }} />],
  ]
  const names = parts.map(([name], i) =>
    i === 1 && open !== 1 && news ? `${name} (${news})` : name
  )
  return (
    <Window onClose={leave}>
      {isNarrow && (
        <Tabs
          pages={names}
          open={names[open]!}
          onOpen={name => {
            // What has come until now was seen, or will be at once
            if (open === 1 || names.indexOf(name) === 1) setSeen(last)
            setOpen(names.indexOf(name))
          }}
        />
      )}
      <div
        className="pop-room"
        onKeyDown={event => {
          // From a field Esc only leads back to the window, or a line of the chat would end in leaving
          if (event.key !== 'Escape' || !(event.target instanceof HTMLInputElement)) return
          event.preventDefault()
          event.currentTarget.closest<HTMLElement>('.pop-window')!.focus()
        }}
      >
        {parts.map(([name, part], i) =>
          isNarrow ? (
            i === open && <section key={name}>{part}</section>
          ) : (
            <section key={name}>
              <Heading>{name}</Heading>
              {part}
            </section>
          )
        )}
      </div>
      {ended ? (
        <h1 className="pop-result">
          {room.watches
            ? wonBy(room)
            : room.result === 'won'
              ? 'You have won'
              : room.result
                ? 'You have lost'
                : 'You have left the game'}
        </h1>
      ) : (
        <Link link={room.link} />
      )}
      <footer className="pop-ends">
        <Button onClick={leave}>{asks ? 'Sure?' : 'Leave'}</Button>
        <Text small>{room.notice ?? (ended ? (room.missing ?? '') : hintOf(room))}</Text>
        {ended ? (
          <Button onClick={room.again} disabled={room.missing !== undefined}>
            {room.watches && !room.winners ? 'Watch again' : 'Play again'}
          </Button>
        ) : (
          <>
            <span className={me?.ready ? 'pop-chosen' : ''}>
              <Button onClick={() => room.ready(!me?.ready)} disabled={!room.loaded || !hasPlace}>
                {room.loaded ? (me?.ready ? 'Ready' : game.text(READY)) : game.text(LOADING)}
              </Button>
            </span>
            {you === room.host && (
              <Button onClick={room.start} disabled={room.missing !== undefined}>
                {game.text(START)}
              </Button>
            )}
          </>
        )}
      </footer>
    </Window>
  )
}

/** So many players the map is for. */
const placesOf = ({ maps, options }: Room) => maps.find(({ map }) => map === options.map)?.players

/** What the player waits for. */
function hintOf({ seats, missing, you, host }: Room): string {
  if (seats.filter(Boolean).length < 2) return 'Send the link to your friends.'
  return missing ?? (you === host ? 'All are ready.' : 'All are ready. The host can start.')
}

function Seats({ game, room, people }: Pick<Given, 'game' | 'room' | 'people'>) {
  const { seats, state, you } = room
  const count = placesOf(room) ?? seats.length
  return (
    <List>
      {seats.map((one, seat) => {
        const person = people.at(seat)
        if (one && person)
          return <Seat key={seat} {...{ room, people, one, seat, person }} fits={seat < count} />
        if (seat >= count || state === 'ended') return null
        return (
          <div key={seat} className={`pop-seat pop-free ${tribeOf(seat)}`}>
            <button type="button" onClick={() => room.sit(seat)} disabled={seats[you]?.ready}>
              {game.text(EMPTY)}
            </button>
            <small>{TRIBES[seat]}</small>
          </div>
        )
      })}
    </List>
  )
}

function Seat({
  room,
  people,
  one,
  seat,
  person,
  fits,
}: {
  room: Room
  people: People
  one: RoomSeat
  seat: number
  person: Person
  /** The map has a place for him. */
  fits: boolean
}) {
  const { you, host, state, options } = room
  const { teams } = options
  const ally = teams.findIndex((team, other) => team > 1 && team === teams[seat] && other !== seat)
  return (
    <div className="pop-seat">
      {seat === you && state === 'waits' ? (
        <OwnName key={person.name} name={person.name} onChange={room.name} tribe={tribeOf(seat)} />
      ) : (
        <b className={tribeOf(seat)}>{person.name}</b>
      )}
      <small>{state === 'waits' && one.ready && <span className="pop-green">Ready</span>}</small>
      <small>
        <span className={tribeOf(seat)}>{TRIBES[seat]}</span>
        {seat === host && state !== 'ended' && <span className="pop-gold">Host</span>}
        {ally >= 0 && <span>with {TRIBES[ally]}</span>}
        {!fits && <span className="pop-red">No place</span>}
        <Ping {...{ room, one, seat }} />
      </small>
      <nav>
        {seat !== you && (
          <Button onClick={() => people.mute(person, !person.muted)}>
            {person.muted ? 'Unmute' : 'Mute'}
          </Button>
        )}
        {seat !== you && you === host && state === 'waits' && (
          <Sure onClick={() => room.kick(seat)}>Kick</Sure>
        )}
      </nav>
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

function Chat({ game, room, people }: Pick<Given, 'game' | 'room' | 'people'>) {
  const [text, setText] = useState('')
  const box = useRef<HTMLDivElement>(null)
  /** Whoever reads what was said before stays there. */
  const atEnd = useRef(true)
  const pane = () => box.current!.querySelector('.pop-list > div')!
  useLayoutEffect(() => {
    if (atEnd.current) pane().scrollTop = pane().scrollHeight
  })
  function send() {
    if (!room.say(text)) return
    setText('')
    atEnd.current = true
  }
  return (
    <div
      className="pop-chat"
      ref={box}
      onScrollCapture={() => {
        const { scrollTop, scrollHeight, clientHeight } = pane()
        atEnd.current = scrollHeight - scrollTop - clientHeight < 8
      }}
    >
      <List>
        {people.lines.map(({ id, text: words, who }) => (
          <Text small key={id}>
            {who ? <b className={tribeOf(who.seat)}>{who.name}: </b> : null}
            {who ? words : <i>{words}</i>}
          </Text>
        ))}
      </List>
      {!room.watches && (
        <Field
          value={text}
          placeholder={game.text(MESSAGE)}
          onChange={value => setText(value.slice(0, WORDS))}
          onEnter={send}
        />
      )}
    </div>
  )
}

function Land({ room }: { room: Room }) {
  const { maps, options, you, host, state } = room
  const { map, teams } = options
  const chosen = maps.find(one => one.map === map)
  const four = chosen?.players === 4
  const chooses = you === host && state === 'waits'
  const pair = PAIRS.find(([one]) => String(one) === String(teams)) ?? PAIRS[0]
  return (
    <div className="pop-land">
      <Picture drawn={room.picture(map)} />
      {chooses ? (
        <Dropdown
          value={map}
          choices={maps.map(one => [one.map, `${one.name} (${one.players})`] as const)}
          onChange={wanted => {
            const next = maps.find(one => one.map === wanted)!
            room.choose({ map: wanted, ...(next.players < 4 && { teams: ALONE }) })
          }}
        />
      ) : (
        <Text>{chosen?.name}</Text>
      )}
      {four && chooses && (
        <Dropdown
          value={pair[0]}
          choices={PAIRS}
          onChange={wanted => room.choose({ teams: wanted })}
        />
      )}
      {four && !chooses && <Text>{pair[1]}</Text>}
      {!four && chosen && <Text small>{chosen.players} players, no allies</Text>}
    </div>
  )
}

function Picture({ drawn }: { drawn: Drawn | undefined }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    if (!drawn) return
    const { width, height, pixels } = drawn
    Object.assign(canvas.current!, { width, height })
    canvas.current!.getContext('2d')!.putImageData(new ImageData(pixels, width, height), 0, 0)
  }, [drawn])
  return <div className="pop-picture">{drawn && <canvas ref={canvas} />}</div>
}

function Link({ link }: { link: string }) {
  const [copied, setCopied] = useState(false)
  const row = useRef<HTMLDivElement>(null)
  async function copy() {
    try {
      if (matchMedia('(pointer: coarse)').matches && 'share' in navigator)
        return await navigator.share({ url: link })
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch (error) {
      // The player has put the list of ways away again
      if (error instanceof Error && error.name === 'AbortError') return
      // The browser refuses, so he does it himself
      const input = row.current!.querySelector('input')!
      input.focus()
      input.select()
    }
  }
  return (
    <div className="pop-link" ref={row}>
      <Field value={link} onChange={() => {}} />
      <Button onClick={() => void copy()}>{copied ? 'Copied' : 'Copy'}</Button>
    </div>
  )
}
