import { useEffect, useReducer, useRef, useState } from 'react'
import { followersOf } from '../../../bridge/situation.ts'
import { Button, Field, isForWords } from '../parts/parts.tsx'
import { useGame } from '../place.tsx'
import { Beacons } from './beacons.tsx'
import type { Given } from './match.ts'
import { type Line, WORDS } from './people.ts'
import { usePeople, wonBy } from './room.tsx'
import { Ping, tribeOf } from './teams.tsx'

/** What the key for the chat does, see `process_cmd`. */
const CHAT = 0x5f
/** So long a line of the chat stays, and news of ours, in milliseconds. */
const [STAYS, NEWS] = [8000, 6000]
/** So many lines at most, and while somebody types. */
const [FEW, MORE] = [5, 8]

const Said = ({ line: { text, who, team } }: { line: Line }) => (
  <p className="pop-text pop-small">
    {who && (
      <b className={tribeOf(who.seat)}>
        {who.name}
        {team && ' to the team'}:{' '}
      </b>
    )}
    {text}
  </p>
)

/**
 * With whose eyes somebody without a seat watches, and all others that he can take: first nobody's, without a panel,
 * then those of each player who is not out, with the number of his followers.
 */
function Eyes({ room, people }: Pick<Given, 'room' | 'people'>) {
  const { living, eyes, watch } = room
  const followers = useGame(game => living.map(seat => followersOf(game, game.tribe(seat))))
  useEffect(() => {
    function next(event: KeyboardEvent) {
      // In a window it goes from field to field
      if (event.key !== 'Tab' || (event.target as Element).closest?.('#windows')) return
      const all = [undefined, ...room.living]
      const way = event.shiftKey ? all.length - 1 : 1
      watch(all[(all.indexOf(room.eyes) + way) % all.length])
    }
    addEventListener('keydown', next)
    return () => removeEventListener('keydown', next)
  }, [room, watch])
  return (
    // The keys stay with the game
    <nav title="Tab: the next one" onMouseDown={event => event.preventDefault()}>
      <button type="button" aria-pressed={eyes === undefined} onClick={() => watch()}>
        <span>Free</span>
      </button>
      {living.map((seat, i) => (
        <button
          key={seat}
          type="button"
          className={tribeOf(seat)}
          aria-pressed={seat === eyes}
          onClick={() => watch(seat)}
        >
          <span>{people.at(seat)!.name}</span>
          <span>{followers[i]}</span>
        </button>
      ))}
    </nav>
  )
}

/** Over a running match: news, the chat, and who has lost his line. Every click goes through to the game. */
export function TalkLayer(given: Given) {
  const { game, room, people, over } = given
  usePeople(people)
  /** When this was drawn, or an older time: a line that comes later is fresh in any case. */
  const [now, look] = useReducer(
    () => performance.now(),
    0,
    () => performance.now()
  )
  const [types, setTypes] = useState(false)
  /** Only his team is to hear it. That stays so when he is alone meanwhile, or all would read it. */
  const [toTeam, setToTeam] = useState(false)
  const wasForTeam = useRef(false)
  /** The key that has opened it is still held. */
  const holds = useRef(false)
  const hasTeam = toTeam || room.allies.length > 0
  const [text, setText] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const end = ({ at, who }: Line) => at + (who ? STAYS : NEWS)
  const fresh = people.lines.filter(line => end(line) > now)
  const said = types ? people.lines : fresh
  const next = Math.min(...fresh.map(end))
  // The next one goes by itself
  useEffect(() => {
    if (next === Infinity) return
    const timer = setTimeout(look, next - performance.now() + 1)
    return () => clearTimeout(timer)
  }, [next])
  useEffect(() => {
    // Who watches only reads
    if (room.watches) return
    const mod = game.mod('chat')
    // Before the engine looks: while the game is paused it opens no line. Then there is most to say
    mod.hook('process_cmd', {
      before: ({ args: [what] }) => void (what === CHAT && open(false)),
    })
    function open(wantsTeam: boolean) {
      const forTeam = wantsTeam && room.allies.length > 0
      // What he has given up with Esc was for other ears
      if (wasForTeam.current && !forTeam) setText('')
      wasForTeam.current = forTeam
      holds.current = true
      setToTeam(forTeam)
      setTypes(true)
    }
    const askTeam = () => open(true)
    over?.asks.add(askTeam)
    return () => {
      mod.remove()
      over?.asks.delete(askTeam)
    }
  }, [game, room, over])
  useEffect(() => {
    if (!types) return
    box.current!.querySelector('input')!.focus()
    // A finger beside it takes the keys from no field, so it shuts the chat here, also with its button
    const shut = ({ target, pointerType }: PointerEvent) => {
      if (pointerType !== 'mouse' && !box.current!.contains(target as Node)) setTypes(false)
    }
    addEventListener('pointerup', shut)
    return () => removeEventListener('pointerup', shut)
  }, [types])

  /** For the others, or for all. */
  function turn() {
    wasForTeam.current = !toTeam
    setToTeam(!toTeam)
  }
  function send() {
    // The line may be back in a moment
    if (!room.say(text, toTeam)) return
    setText('')
    setTypes(false)
  }
  const seats = room.seats.flatMap((one, seat) =>
    one ? [{ one, seat, who: people.at(seat)! }] : []
  )
  const talk = (
    <div className="pop-talk">
      <div className="pop-news">
        {room.watches && <Eyes {...{ room, people }} />}
        {room.winners && <p className="pop-heading">{wonBy(room)}</p>}
        {room.notice && <p className="pop-heading">{room.notice}</p>}
        {seats.map(
          ({ one, seat, who }) =>
            !one.here &&
            !one.out &&
            seat !== room.you && (
              <p key={seat} className="pop-text pop-small">
                <b className={tribeOf(seat)}>{who.name}</b> has lost the connection
              </p>
            )
        )}
        {fresh
          .filter(({ who }) => !who)
          .slice(-FEW)
          .map(line => (
            <Said key={line.id} {...{ line }} />
          ))}
      </div>
      <div
        className={types ? 'pop-chat pop-types' : 'pop-chat'}
        ref={box}
        onBlur={() => setTypes(false)}
        onKeyDownCapture={event => {
          if (!event.repeat) holds.current = false
          // Among the words of a Japanese keyboard these are for their list
          if (isForWords(event)) return
          if (event.key === 'Escape') setTypes(false)
          else if (event.key === 'Tab' && hasTeam && !event.shiftKey) {
            event.preventDefault()
            if (!event.repeat) turn()
          } else if (event.repeat && holds.current) event.preventDefault()
        }}
        // The field keeps the keys while somebody presses a button
        onMouseDown={event => {
          if (!(event.target instanceof HTMLInputElement)) event.preventDefault()
        }}
      >
        {types && (
          <table>
            <tbody>
              {seats.map(({ one, seat, who }) => (
                <tr key={seat}>
                  <td className={tribeOf(seat)}>{who.name}</td>
                  <td>
                    <Ping {...{ room, one, seat }} />
                  </td>
                  <td>
                    {seat !== room.you && (
                      <Button onClick={() => people.mute(who, !who.muted)}>
                        {who.muted ? 'Unmute' : 'Mute'}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {types && room.watchers.length > 0 && (
          <p className="pop-text pop-small pop-watchers">
            {room.watchers.length} watching: {room.watchers.map(({ name }) => name).join(', ')}
          </p>
        )}
        {/* Two, because the outer one begins at the last line when it scrolls */}
        <div>
          <div>
            {said
              .filter(({ who }) => who)
              .slice(types ? -MORE : -FEW)
              .map(line => (
                <Said key={line.id} {...{ line }} />
              ))}
          </div>
        </div>
        {types && (
          <section className="pop-line">
            {hasTeam && <Button onClick={turn}>{toTeam ? 'Team' : 'All'}</Button>}
            <Field
              value={text}
              placeholder={toTeam ? 'To your team' : game.text(486)}
              onChange={value => setText(value.slice(0, WORDS))}
              onEnter={send}
            />
          </section>
        )}
      </div>
    </div>
  )
  return (
    <>
      {talk}
      {over && !room.watches && <Beacons {...given} over={over} />}
    </>
  )
}
