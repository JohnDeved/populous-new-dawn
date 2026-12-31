/** Where the camera of a player and that of somebody who watches him have been, and how far apart they were. */
import type { Look } from '../app/parts.ts'

/** Around the world and the compass, and a cell. */
export const [WORLD, CIRCLE, CELL] = [0x10000, 0x800, 512]
/** Nobody flies so far from one picture to the next. */
const FAR = 16 * CELL

/** A picture that was seen: when in the match, and where the camera was. */
export interface Seen extends Look {
  time: number
}

export const way = (from: number, to: number, around: number) =>
  to - from - around * Math.round((to - from) / around)
/** Where he was at this time, from his own pictures. */
function lookAt(seen: readonly Seen[], time: number): Look | undefined {
  const i = seen.findIndex(one => one.time >= time)
  const [a, b] = [seen[i - 1], seen[i]]
  if (!a || !b) return undefined
  const part = (time - a.time) / (b.time - a.time)
  return {
    x: a.x + way(a.x, b.x, WORLD) * part,
    y: a.y + way(a.y, b.y, WORLD) * part,
    angle: a.angle + way(a.angle, b.angle, CIRCLE) * part,
    zoom: a.zoom + (b.zoom - a.zoom) * part,
    tilt: a.tilt + (b.tilt - a.tilt) * part,
    view: a.view,
  }
}
/** The most that they were apart: cells, degrees of the compass, places of the zoom, degrees of the tilt. */
export function apart(player: readonly Seen[], watcher: readonly Seen[]) {
  const most = { place: 0, angle: 0, zoom: 0, tilt: 0 }
  let many = 0
  const jumps = player.flatMap(({ x, y, time }, i) => {
    const last = player[i - 1]
    return last && Math.hypot(way(last.x, x, WORLD), way(last.y, y, WORLD)) > FAR ? [time] : []
  })
  for (const one of watcher) {
    // A jump is told to half a turn
    if (jumps.some(time => Math.abs(one.time - time) < 1)) continue
    const his = lookAt(player, one.time)
    if (!his) continue
    many++
    const place = Math.hypot(way(his.x, one.x, WORLD), way(his.y, one.y, WORLD)) / CELL
    most.place = Math.max(most.place, place)
    most.angle = Math.max(most.angle, (Math.abs(way(his.angle, one.angle, CIRCLE)) * 360) / CIRCLE)
    most.zoom = Math.max(most.zoom, Math.abs(his.zoom - one.zoom))
    most.tilt = Math.max(most.tilt, Math.abs(his.tilt - one.tilt))
  }
  return { most, many }
}
/** The largest change of the speed from one picture to the next, in cells for each turn. */
export function jerk(seen: readonly Seen[]): number {
  const speeds = seen.slice(1).flatMap((one, i) => {
    const last = seen[i]!
    const time = one.time - last.time
    if (time <= 0) return []
    const [x, y] = [way(last.x, one.x, WORLD), way(last.y, one.y, WORLD)]
    return [[x / time / CELL, y / time / CELL] as const]
  })
  return Math.max(
    ...speeds.slice(1).map((one, i) => Math.hypot(one[0] - speeds[i]![0], one[1] - speeds[i]![1]))
  )
}
