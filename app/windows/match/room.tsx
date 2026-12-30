import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Room } from '../../parts.ts'
import { Button, Field, List, Row, Text, Window } from '../parts/parts.tsx'
import { Land, Maps } from './land.tsx'
import type { Given } from './match.ts'
import { NAME, type People, WORDS } from './people.ts'
import { gameOf, Teams, TRIBES, tribeOf } from './teams.tsx'
// oxlint-disable-next-line import/no-unassigned-import -- Vite puts it into the page
import './match.css'

/** Numbers of texts of the original. Of what is new it has none. */
const [START, BACK, MULTIPLAYER] = [318, 328, 307]
const [CREATE, JOIN, CONNECTING, PLAYER_NAME, MESSAGE] = [455, 456, 481, 485, 486]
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

function InRoom({ game, room, people }: Given) {
  /** The host chooses a map, in place of the room. */
  const [picks, setPicks] = useState(false)
  const [asks, setAsks] = useState(false)
  useEffect(() => {
    if (!asks) return
    const timer = setTimeout(() => setAsks(false), ASKS)
    return () => clearTimeout(timer)
  }, [asks])
  const { you, seats, state, notice, missing } = room
  const ended = state === 'ended'
  const isHost = you === room.host
  const me = seats[you]
  const leave = () => (asks || ended ? room.leave() : setAsks(true))
  // Another one is the host now
  if (picks && (!isHost || ended)) setPicks(false)
  if (picks) {
    const back = () => setPicks(false)
    return (
      <Window onClose={back}>
        <Maps {...{ room }} onBack={back} />
      </Window>
    )
  }
  return (
    <Window onClose={leave}>
      <div
        className="pop-match"
        onKeyDown={event => {
          // From a field Esc only leads back to the window, or a line of the chat would end in leaving
          if (event.key !== 'Escape' || !(event.target instanceof HTMLInputElement)) return
          event.preventDefault()
          event.currentTarget.closest<HTMLElement>('.pop-window')!.focus()
        }}
      >
        <header>
          <h1 className={ended ? 'pop-gold' : ''}>{ended ? resultOf(room) : gameOf(room)}</h1>
          {!ended && <Invite link={room.link} />}
        </header>
        <div className="pop-room">
          <Teams {...{ room, people }} />
          <aside>
            <Land {...{ room }} onChange={isHost && !ended ? () => setPicks(true) : undefined} />
            <Chat {...{ game, room, people }} />
          </aside>
        </div>
        <footer>
          <Button onClick={leave}>{asks ? 'Sure?' : 'Leave'}</Button>
          <p>{notice ?? (ended ? '' : (missing ?? 'All are ready'))}</p>
          {ended ? (
            <Button onClick={room.again}>
              {room.watches && !room.winners ? 'Watch again' : 'Play again'}
            </Button>
          ) : isHost ? (
            <Button onClick={room.start} disabled={(notice ?? missing) !== undefined}>
              {game.text(START)}
            </Button>
          ) : (
            me && (
              <span className={me.ready ? 'pop-chosen' : ''}>
                <Button
                  onClick={() => room.ready(!me.ready)}
                  disabled={!room.loaded || notice !== undefined}
                >
                  Ready
                </Button>
              </span>
            )
          )}
        </footer>
      </div>
    </Window>
  )
}

const resultOf = (room: Room) =>
  room.watches
    ? wonBy(room)
    : room.result === 'won'
      ? 'You have won'
      : room.result
        ? 'You have lost'
        : 'You have left the game'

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

/** The way for friends. On a phone the list of its apps opens. */
function Invite({ link }: { link: string }) {
  const [state, setState] = useState<'copied' | 'refused'>()
  const box = useRef<HTMLSpanElement>(null)
  const shares = matchMedia('(pointer: coarse)').matches && 'share' in navigator
  async function copy() {
    try {
      if (shares) return await navigator.share({ url: link })
      await navigator.clipboard.writeText(link)
      setState('copied')
    } catch (error) {
      // The player has put the list away again
      if (!(error instanceof Error && error.name === 'AbortError')) setState('refused')
    }
  }
  // The browser refuses, so he copies the address himself
  useLayoutEffect(() => {
    if (state === 'refused') box.current!.querySelector('input')!.select()
  }, [state])
  if (state === 'refused')
    return (
      <span className="pop-address" ref={box}>
        <Field value={link} onChange={() => {}} />
      </span>
    )
  return (
    <Button onClick={() => void copy()}>
      {state ? 'Link copied' : shares ? 'Invite' : 'Copy invite link'}
    </Button>
  )
}
