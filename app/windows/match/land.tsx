/** The map, and who begins where. The host sees all maps at once. */
import { useLayoutEffect, useRef, useState } from 'react'
import type { Drawn, NetworkMap, Room } from '../../parts.ts'
import { placesOf, TRIBES, tribeOf } from './teams.tsx'

const COUNTS = [2, 3, 4]

export function Land({ room }: { room: Room }) {
  const { maps, options, you, host, state } = room
  /** The one under the pointer or with the keys shows large before it is chosen. */
  const [looks, setLooks] = useState<NetworkMap>()
  const chosen = maps.find(({ map }) => map === options.map)
  const chooses = you === host && state === 'waits'
  const one = (chooses && looks) || chosen
  const players = room.seats.filter(Boolean).length
  return (
    <div className="pop-land">
      <div className="pop-large">
        <Picture drawn={one && room.picture(one.map)} />
        {one && one === chosen && <Starts {...{ room }} />}
        <p>{one?.name}</p>
        <small>
          {one && (one.players < players ? tooSmall(one, players) : `For ${one.players} players`)}
        </small>
      </div>
      {chooses && (
        <div className="pop-maps" onBlur={() => setLooks(undefined)}>
          {COUNTS.map(count => (
            <div key={count}>
              <b className="pop-gold">{count}</b>
              {maps
                .filter(map => map.players === count)
                .map(map => (
                  <button
                    key={map.map}
                    type="button"
                    className={count < players ? 'pop-few' : ''}
                    aria-pressed={map === chosen}
                    onClick={() => room.choose({ map: map.map })}
                    onFocus={() => setLooks(map)}
                    onPointerEnter={() => setLooks(map)}
                    onPointerLeave={() => setLooks(undefined)}
                  >
                    <Picture drawn={room.picture(map.map)} />
                    {map.name}
                  </button>
                ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const tooSmall = ({ players }: NetworkMap, all: number) =>
  `Too small for ${all}: ${all - players} would watch`

/** On the map everybody stands where he begins. A click on a start leads there. */
function Starts({ room }: { room: Room }) {
  const { seats, you, options, state } = room
  const drawn = room.picture(options.map)
  if (!drawn) return null
  const isFull = !seats.slice(0, placesOf(room)).includes(null)
  return (
    <div>
      {drawn.starts.map(({ x, y }, seat) => (
        <button
          key={seat}
          type="button"
          className={seats[seat] ? `pop-taken ${tribeOf(seat)}` : tribeOf(seat)}
          style={{ left: `${(100 * x) / drawn.width}%`, top: `${(100 * y) / drawn.height}%` }}
          title={seats[seat]?.name ?? TRIBES[seat]}
          aria-pressed={seat === you}
          onClick={() => room.move({ seat })}
          // Who watches takes only a free one
          disabled={state !== 'waits' || (!seats[you] && (isFull || Boolean(seats[seat])))}
        >
          <span>{seats[seat]?.name[0]}</span>
        </button>
      ))}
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
