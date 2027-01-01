import { useEffect, useRef, useState } from 'react'
import { beacons } from '../../../bridge/beacon.ts'
import type { Moment } from '../../parts.ts'
import type { Given, Over } from './match.ts'
import { usePeople } from './room.tsx'
import { tribeOf } from './teams.tsx'

/** So near to the place the land on the screen has to be, in units of the map: 4 cells. */
const NEAR = 0x800
const short = (way: number) => (way << 16) >> 16

interface Place {
  key: string
  seat: number
  x: number
  y: number
}

/** The names at the smoke that shows a place to the team. */
export function Beacons({ game, people, over }: Given & { over: Over }) {
  usePeople(people)
  const [all, setAll] = useState<readonly Place[]>([])
  const labels = useRef(new Map<string, HTMLElement>())
  const { picture, drawn } = over
  useEffect(() => {
    let known = ''
    /** The land that is seen there, and not a hill before it or the sea at the horizon. */
    function isSeen(at: { x: number; y: number }, { x, y }: Place) {
      const { ground } = picture.pick(at.x, at.y)
      return ground !== undefined && Math.hypot(short(ground.x - x), short(ground.y - y)) < NEAR
    }
    function place({ screen }: Moment) {
      // Not by their numbers: when the match goes back they can have others
      const places = new Map<string, Place>()
      for (const { tribe: seat, x, y } of beacons(game)) {
        const key = `${seat} ${x} ${y}`
        places.set(key, { key, seat, x, y })
      }
      const now = [...places.values()]
      const keys = [...places.keys()].join()
      if (keys !== known) setAll(now)
      known = keys
      const unit = screen.scale / screen.ratio
      for (const one of now) {
        const label = labels.current.get(one.key)
        if (!label) continue
        const height = game.engine.call('calc_point_height', one.x, one.y)
        const at = picture.project(one.x, one.y, height)
        // Under the control panel nothing of the world is seen
        const isShown = at !== undefined && at.x > screen.panel && isSeen(at, one)
        label.hidden = !isShown
        if (isShown) label.style.translate = `${at.x * unit}px ${at.y * unit}px`
      }
    }
    drawn.add(place)
    return () => void drawn.delete(place)
  }, [drawn, game, picture])
  return all.map(({ key, seat }) => (
    <div
      key={key}
      hidden
      className={`pop-beacon ${tribeOf(seat)}`}
      ref={one => {
        if (one) labels.current.set(key, one)
        else labels.current.delete(key)
      }}
    >
      <b>{people.at(seat)?.name}</b>
    </div>
  ))
}
