import { useEffect, useReducer, useRef } from 'react'
import type { Beacon, Moment } from '../../parts.ts'
import type { Given, Over } from './match.ts'
import { usePeople } from './room.tsx'
import { tribeOf } from './teams.tsx'

/** So long a place is shown, in milliseconds. */
const SHOWN = 6000
/** The sound of a new message. */
const COMES = 0xe3
/** The round map in pixels, and how much it is enlarged, see app/picture/map.ts and dots.ts. */
const [WIDTH, HEIGHT, ENLARGED] = [100, 96, 6 / 5]
/** What is farther away stands at the rim of the map, at this part of the way out. */
const RIM = 0.9
/** So near to the place the land on the screen has to be, in units of the map: 4 cells. */
const NEAR = 0x800
/** The short way around the world, as a part of it. */
const part = (way: number) => ((way << 16) >> 16) / 0x10000

/**
 * Places that somebody of the own team shows: a ring on the land, and a dot on the round map, where a far one stands
 * at the rim. Nothing of it is in the game.
 */
export function Beacons({ game, room, people, over }: Given & { over: Over }) {
  usePeople(people)
  /** When this was drawn, or an older time: one that comes later is fresh in any case. */
  const [now, look] = useReducer(
    () => performance.now(),
    0,
    () => performance.now()
  )
  /** What came last. What is here already is no news. */
  const heard = useRef(now)
  const all = room.beacons.filter(({ from, at }) => now - at < SHOWN && !people.at(from)?.muted)
  const times = all.map(({ at }) => at)
  const [oldest, newest] = [Math.min(...times), Math.max(...times)]
  useEffect(() => {
    if (newest <= heard.current) return
    heard.current = newest
    // Who is no longer muted has shown it long ago
    if (performance.now() - newest < SHOWN) over.sound.play(COMES)
  }, [newest, over])
  useEffect(() => {
    if (oldest === Infinity) return
    const timer = setTimeout(look, oldest + SHOWN - performance.now() + 1)
    return () => clearTimeout(timer)
  }, [oldest])
  return all.map(one => (
    <Mark key={`${one.from} ${one.at}`} {...{ game, one, over }} name={people.at(one.from)?.name} />
  ))
}

function Mark({
  game,
  one: { from, x, y, at: since },
  over: { picture, drawn },
  name,
}: Pick<Given, 'game'> & { one: Beacon; over: Over; name: string | undefined }) {
  const land = useRef<HTMLDivElement>(null)
  const dot = useRef<HTMLElement>(null)
  useEffect(() => {
    /** The land that is seen there, and not a hill before it or the sea at the horizon. */
    function isSeen(at: { x: number; y: number }) {
      const { ground } = picture.pick(at.x, at.y)
      const away = (here: number, there: number) => part(here - there) * 0x10000
      return ground !== undefined && Math.hypot(away(ground.x, x), away(ground.y, y)) < NEAR
    }
    function place({ camera, screen }: Moment) {
      if (performance.now() - since > SHOWN) return
      const unit = screen.scale / screen.ratio
      const put = (one: HTMLElement | null, at: { x: number; y: number } | undefined) => {
        if (!one) return
        one.hidden = !at
        if (at) one.style.translate = `${at.x * unit}px ${at.y * unit}px`
      }
      const height = game.engine.call('calc_point_height', x, y)
      const at = picture.project(x, y, height)
      // Under the control panel nothing of the world is seen
      put(land.current, at && at.x > screen.panel && isSeen(at) ? at : undefined)
      const { mapAt } = picture
      if (!mapAt || !screen.panel) return put(dot.current, undefined)
      const across = part(x - camera.x) * WIDTH * ENLARGED
      const down = -part(y - camera.y) * HEIGHT * ENLARGED
      const angle = ((2047 - camera.angle) * Math.PI) / 1024
      const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
      const rim = (RIM * WIDTH) / 2
      const size = (Math.min(1, rim / Math.hypot(across, down)) * mapAt.width) / WIDTH
      put(dot.current, {
        x: mapAt.x + mapAt.width / 2 + size * (across * cos - down * sin),
        y: mapAt.y + mapAt.height / 2 + size * (across * sin + down * cos),
      })
    }
    drawn.add(place)
    return () => void drawn.delete(place)
  }, [drawn, game, picture, since, x, y])
  return (
    <>
      <div ref={land} hidden className={`pop-beacon ${tribeOf(from)}`}>
        <i />
        <b>{name}</b>
      </div>
      <i ref={dot} hidden className={`pop-spot ${tribeOf(from)}`} />
    </>
  )
}
