import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { Room } from '../../parts.ts'
import { Button, Field, Heading, List, Row, Tabs, Text, Window } from '../parts/parts.tsx'
import { Land } from './land.tsx'
import type { Given } from './match.ts'
import { NAME, type People, WORDS } from './people.ts'
import { gameOf, Teams, TRIBES, tribeOf } from './teams.tsx'
// oxlint-disable-next-line import/no-unassigned-import -- Vite puts it into the page
import './match.css'

/** Numbers of texts of the original. Of what is new it has none. */
const [START, BACK, MULTIPLAYER, PLAYERS] = [318, 328, 307, 339]
const [READY, CREATE, JOIN, CONNECTING, PLAYER_NAME, MESSAGE, LOADING] = [
  386, 455, 456, 481, 485, 486, 515,
]
/** How long the question stays whether the player wants to leave, in milliseconds. */
const ASKS = 4000

/** Draws the component anew after each change of the room, and when somebody is muted. */
export const usePeople = (people: People) => useSyncExternalStore(people.on, () => people.count)

/** For somebody who has watched the match. */
export function wonBy({ winners, seats }: Room): string {
  if (!winners) return 'You have stopped watching'
  const names = winners.map(seat => seats[seat]?.name ?? TRIBES[seat]!)
  if (!names.length) return 'All have left the game'
  const last = names.pop()
  return names.length ? `${names.join(', ')} and ${last} have won` : `${last} has won`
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

/** On a phone one part after the other shows. The sizes are those of parts.css and match.css. */
const phone = matchMedia('(max-width: 480px), (pointer: coarse) and (max-height: 480px)')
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
  const leave = () => (asks || ended ? room.leave() : setAsks(true))

  const last = people.lines.at(-1)?.id ?? -1
  const news = people.lines.filter(({ id, who }) => who && id > seen).length
  const result = (
    <h1 className="pop-result">
      {room.watches
        ? wonBy(room)
        : room.result === 'won'
          ? 'You have won'
          : room.result
            ? 'You have lost'
            : 'You have left the game'}
    </h1>
  )
  const players = game.text(PLAYERS)
  const parts: Record<string, ReactNode> = {
    Map: <Land {...{ room }} />,
    Chat: <Chat {...{ game, room, people }} />,
    [players]: (
      <>
        <header>
          {!isNarrow && <Heading>{players}</Heading>}
          <strong>{gameOf(room)}</strong>
          {!ended && <Link link={room.link} />}
        </header>
        <Teams {...{ room, people }} />
      </>
    ),
  }
  const pages = [players, 'Chat', 'Map']
  const names = pages.map((name, i) => (i === 1 && open !== 1 && news ? `${name} (${news})` : name))
  const shown = isNarrow ? [pages[open]!] : Object.keys(parts)
  return (
    <Window onClose={leave}>
      {ended && result}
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
        className={isNarrow ? 'pop-room pop-narrow' : 'pop-room'}
        onKeyDown={event => {
          // From a field Esc only leads back to the window, or a line of the chat would end in leaving
          if (event.key !== 'Escape' || !(event.target instanceof HTMLInputElement)) return
          event.preventDefault()
          event.currentTarget.closest<HTMLElement>('.pop-window')!.focus()
        }}
      >
        {shown.map(name => (
          <section key={name}>
            {!isNarrow && name !== players && <Heading>{name}</Heading>}
            {parts[name]}
          </section>
        ))}
      </div>
      <footer className="pop-ends">
        <Button onClick={leave}>{asks ? 'Sure?' : 'Leave'}</Button>
        <Text small>{room.notice ?? (ended ? (room.missing ?? '') : hintOf(room))}</Text>
        {ended ? (
          <Button onClick={room.again} disabled={room.missing !== undefined}>
            {room.watches && !room.winners ? 'Watch again' : 'Play again'}
          </Button>
        ) : (
          <>
            {me && (
              <span className={me.ready ? 'pop-chosen' : ''}>
                <Button onClick={() => room.ready(!me.ready)} disabled={!room.loaded}>
                  {room.loaded ? (me.ready ? 'Ready' : game.text(READY)) : game.text(LOADING)}
                </Button>
              </span>
            )}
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

/** What the player waits for. */
function hintOf({ seats, watchers, missing, you, host }: Room): string {
  if (seats.filter(Boolean).length + watchers.length < 2) return 'Send the link to your friends.'
  return missing ?? (you === host ? 'All are ready.' : 'All are ready. The host can start.')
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
