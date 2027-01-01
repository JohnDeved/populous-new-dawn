import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Room } from '../../parts.ts'
import { wear } from '../parts/art.ts'
import { Button, Field, List, Row, SURE, Text, useSure, Window } from '../parts/parts.tsx'
import { Calm } from './calm.tsx'
import { Land, Maps } from './land.tsx'
import type { Given } from './match.ts'
import { NAME, type People, WORDS } from './people.ts'
import { gameOf, Teams, TRIBES, tribeOf } from './teams.tsx'
import css from './match.css?inline'

wear(css)

/** Numbers of texts of the original. Of what is new it has none. */
const [START, BACK, MULTIPLAYER] = [318, 328, 307]
const [CREATE, JOIN, CONNECTING, PLAYER_NAME, MESSAGE] = [455, 456, 481, 485, 486]
/** What only shows for a while, in milliseconds: "Sure?", "Link copied", and that somebody is the host now. */
const [ASKS, COPIED, NEW] = [4000, 2500, 2500]

/** On, and by itself off again. */
function useBriefly(milliseconds: number) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!on) return
    const timer = setTimeout(() => setOn(false), milliseconds)
    return () => clearTimeout(timer)
  }, [on, milliseconds])
  return [on, setOn] as const
}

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

function Enter({ game, room, settings, isWrong, hasMods, onBack }: Given) {
  const [name, setName] = useState(String(settings.get('player name') ?? ''))
  const [link, setLink] = useState('')
  const [wrong, setWrong] = useState(isWrong)
  function join() {
    if (link.trim()) setWrong(!room.enter(link.trim()))
  }
  return (
    <Window title={game.text(MULTIPLAYER)} onClose={onBack}>
      <List>
        {room.notice && !room.link && <Text>{room.notice}</Text>}
        {room.goesOn && (
          <div className="pop-next">
            <Button onClick={room.again}>Go to the next one</Button>
          </div>
        )}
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
  const { asks, press } = useSure(room.leave, ASKS)
  /** The line of the chat. It waits while the maps are there. */
  const text = useState(room.draft)
  const [draft] = text
  useEffect(() => {
    room.types(draft)
    return () => room.types('')
  }, [room, draft])
  const { you, seats, state, notice, missing, update, isNewest } = room
  const ended = state === 'ended'
  const isHost = you === room.host
  // Start comes to the place of Ready. Who was about to press that must not begin the match
  const [wasHost, setWasHost] = useState(isHost)
  const [isNew, setNew] = useBriefly(NEW)
  if (wasHost !== isHost) {
    setWasHost(isHost)
    setNew(isHost)
  }
  const me = seats[you]
  const leave = () => (ended ? room.leave() : press())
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
        <Calm {...{ room }}>
          <Teams {...{ room, people }} />
          <aside>
            <Land {...{ room }} onChange={isHost && !ended ? () => setPicks(true) : undefined} />
            <Chat {...{ game, room, people, text }} />
          </aside>
        </Calm>
        <footer>
          <Button onClick={leave}>{asks() ? SURE : 'Leave'}</Button>
          <p>
            {notice ??
              (ended ? (
                ''
              ) : update ? (
                <Two title={update.title} text={update.text} />
              ) : isNew ? (
                'You are the host now'
              ) : isNewest ? (
                <Two title={missing!} text="You have the new version" />
              ) : (
                (missing ?? 'All are ready')
              ))}
          </p>
          <Calm {...{ room }} className="pop-main">
            {ended ? (
              <Button onClick={room.again}>
                {room.watches && !room.winners ? 'Watch again' : 'Play again'}
              </Button>
            ) : update ? (
              <Button
                onClick={() => update.button?.[1]()}
                disabled={!update.button || notice !== undefined}
              >
                {update.button?.[0] ?? 'Update'}
              </Button>
            ) : isHost ? (
              <Button onClick={room.start} disabled={isNew || (notice ?? missing) !== undefined}>
                {game.text(START)}
              </Button>
            ) : (
              me && (
                <span className={me.ready ? 'pop-back' : ''}>
                  <Button
                    onClick={() => room.ready(!me.ready)}
                    disabled={!room.loaded || notice !== undefined}
                  >
                    {me.ready ? 'Cancel' : 'Ready'}
                  </Button>
                </span>
              )
            )}
          </Calm>
        </footer>
      </div>
    </Window>
  )
}

/** A headline and a line below it. */
const Two = ({ title, text }: { title: string; text: string }) => (
  <>
    <b className="pop-gold">{title}</b>
    <small>{text}</small>
  </>
)

const resultOf = (room: Room) =>
  room.watches
    ? wonBy(room)
    : room.result === 'won'
      ? 'You have won'
      : room.result
        ? 'You have lost'
        : 'You have left the game'

function Chat({
  game,
  room,
  people,
  text: [text, setText],
}: Pick<Given, 'game' | 'room' | 'people'> & { text: [string, (text: string) => void] }) {
  const box = useRef<HTMLDivElement>(null)
  /** Whoever reads what was said before stays there. */
  const atEnd = useRef(true)
  /** The size of the lines and of their pane. */
  const size = useRef('')
  const pane = () => box.current!.querySelector('.pop-list > div')!
  const measured = () => `${pane().scrollHeight} ${pane().clientHeight}`
  function follow() {
    if (atEnd.current) pane().scrollTop = pane().scrollHeight
    size.current = measured()
  }
  useLayoutEffect(() => {
    follow()
    const watch = new ResizeObserver(follow)
    watch.observe(pane())
    return () => watch.disconnect()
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
        // With another size it is the browser that scrolls, and not the player
        if (size.current !== measured()) return follow()
        const { scrollTop, scrollHeight, clientHeight } = pane()
        atEnd.current = scrollHeight - scrollTop - clientHeight < 8
      }}
    >
      <List>
        {people.lines.map(({ id, text: words, who, team }) => (
          <Text small key={id}>
            {who && (
              <b className={tribeOf(who.seat)}>
                {who.name}
                {team && ' to the team'}:{' '}
              </b>
            )}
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
  const [copied, setCopied] = useBriefly(COPIED)
  const [refused, setRefused] = useState(false)
  const box = useRef<HTMLSpanElement>(null)
  const shares = matchMedia('(pointer: coarse)').matches && 'share' in navigator
  async function copy() {
    try {
      if (shares) return await navigator.share({ url: link })
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch (error) {
      // The player has put the list away again
      if (!(error instanceof Error && error.name === 'AbortError')) setRefused(true)
    }
  }
  // The browser refuses, so he copies the address himself
  useLayoutEffect(() => {
    if (refused) box.current!.querySelector('input')!.select()
  }, [refused])
  if (refused)
    return (
      <span className="pop-address" ref={box}>
        <Field value={link} onChange={() => {}} />
      </span>
    )
  return (
    <span className={copied ? 'pop-copied' : ''}>
      <Button onClick={() => void copy()}>
        {copied ? 'Link copied' : shares ? 'Invite' : 'Copy invite link'}
      </Button>
    </span>
  )
}
