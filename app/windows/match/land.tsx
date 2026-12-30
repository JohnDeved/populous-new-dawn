/** The map with the starts of all players, and the page where the host chooses another one. */
import { type ReactNode, useLayoutEffect, useRef } from 'react'
import type { Drawn, Room } from '../../parts.ts'
import { Button, List } from '../parts/parts.tsx'
import { NUMBERS, placesOf, playing, TRIBES, tribeOf } from './teams.tsx'

const COUNTS = [2, 3, 4]

/** `onChange`: only the host has it. */
export function Land({ room, onChange }: { room: Room; onChange?: (() => void) | undefined }) {
  const { maps, options } = room
  const one = maps.find(({ map }) => map === options.map)
  return (
    <div className="pop-land">
      <Picture drawn={one && room.picture(one.map)}>
        <Starts {...{ room }} />
      </Picture>
      <div>
        <b>{one?.name}</b>
        {one && <small>For {one.players} players</small>}
      </div>
      {onChange && <Button onClick={onChange}>Change</Button>}
    </div>
  )
}

/** All maps at once. A click takes one and leads back. */
export function Maps({ room, onBack }: { room: Room; onBack(): void }) {
  const { maps, options } = room
  const players = playing(room)
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(
    () => box.current!.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus(),
    []
  )
  return (
    <div className="pop-match">
      <header>
        <h1>Choose a map</h1>
        <Button onClick={onBack}>Back</Button>
      </header>
      <div className="pop-maps" ref={box}>
        <List>
          {COUNTS.map(count => (
            <section key={count} className={count < players ? 'pop-few' : ''}>
              <h2>
                {NUMBERS[count]} players
                {count < players && (
                  <small>
                    Too small for {NUMBERS[players]}: {NUMBERS[players - count]} would watch
                  </small>
                )}
              </h2>
              <div>
                {maps
                  .filter(map => map.players === count)
                  .map(({ map, name }) => (
                    <button
                      key={map}
                      type="button"
                      aria-pressed={map === options.map}
                      onClick={() => {
                        if (map !== options.map) room.choose({ map })
                        onBack()
                      }}
                    >
                      <Picture drawn={room.picture(map)} />
                      <small>{name}</small>
                    </button>
                  ))}
              </div>
            </section>
          ))}
        </List>
      </div>
    </div>
  )
}

/** On the map everybody stands where he begins. A click on a start leads there. */
function Starts({ room }: { room: Room }) {
  const { seats, you, options, state } = room
  const drawn = room.picture(options.map)
  if (!drawn) return null
  const isFull = !seats.slice(0, placesOf(room)).includes(null)
  return drawn.starts.map(({ x, y }, seat) => (
    <button
      key={seat}
      type="button"
      className={seats[seat] ? `pop-taken ${tribeOf(seat)}` : tribeOf(seat)}
      style={{ left: `${(100 * x) / drawn.width}%`, top: `${(100 * y) / drawn.height}%` }}
      title={seats[seat]?.name ?? TRIBES[seat]}
      onClick={() => room.move({ seat })}
      // Who watches takes only a free one
      disabled={state !== 'waits' || (!seats[you] && (isFull || Boolean(seats[seat])))}
    />
  ))
}

function Picture({ drawn, children }: { drawn: Drawn | undefined; children?: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    if (!drawn) return
    const { width, height, pixels } = drawn
    Object.assign(canvas.current!, { width, height })
    canvas.current!.getContext('2d')!.putImageData(new ImageData(pixels, width, height), 0, 0)
  }, [drawn])
  return (
    <div className="pop-picture">
      {drawn && <canvas ref={canvas} />}
      {children}
    </div>
  )
}
