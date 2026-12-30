/**
 * Who is in the room and what everybody has said. The room only knows their numbers, and people change
 * them with their places. Here a line stays with its player, and who is muted stays muted. That is only so on this
 * page: nobody else hears of it.
 */
import type { Room, Talk } from '../../parts.ts'

/** So many letters of a name fit into the engine, and of a line the server takes no more. */
export const [NAME, WORDS] = [15, 200]

export interface Person {
  name: string
  /** His last number: a seat, or from 4 on he watches. */
  seat: number
  muted: boolean
}
export interface Line {
  /** Another one for each line. */
  id: number
  text: string
  /** `performance.now()` */
  at: number
  /** Nobody: news of ours. */
  who?: Person | undefined
}

export type People = ReturnType<typeof createPeople>

export function createPeople(room: Pick<Room, 'seats' | 'watchers' | 'talk' | 'on'>) {
  /** Everybody who has been here. Who comes back is still muted. */
  const known: Person[] = []
  let here = new Map<number, Person>()
  let lines = new Map<Talk, Line>()
  let [count, ids] = [0, 0]
  const tellers = new Set<() => void>()
  const tell = () => {
    count++
    for (const one of tellers) one()
  }

  /** Several can have one name, two can change their places at once, and one can take another name. */
  function meet() {
    const names = new Map<number, string>()
    for (const [seat, one] of room.seats.entries()) if (one) names.set(seat, one.name)
    for (const { who, name } of room.watchers) names.set(who, name)
    const next = new Map<number, Person>()
    const isFree = (one: Person) => ![...next.values()].includes(one)
    const ways: ((who: number, name: string) => Person | undefined)[] = [
      (who, name) => known.find(one => one === here.get(who) && one.name === name),
      (_, name) => known.find(one => one.name === name && isFree(one)),
      who => here.get(who),
      (seat, name) => known[known.push({ name, seat, muted: false }) - 1],
    ]
    for (const way of ways)
      for (const [who, whole] of names) {
        if (next.has(who)) continue
        const name = whole.slice(0, NAME)
        const one = way(who, name)
        if (one && isFree(one)) next.set(who, Object.assign(one, { name, seat: who }))
      }
    here = next
  }
  function read() {
    meet()
    const whose = ({ from }: Talk) =>
      from === undefined ? undefined : (here.get(from) ?? known.findLast(one => one.seat === from))
    lines = new Map(
      room.talk.map(one => {
        const { text, at } = one
        return [one, lines.get(one) ?? { id: ids++, text, at, who: whose(one) }]
      })
    )
    tell()
  }
  read()
  room.on(read)

  return {
    /** Counts the changes, for `useSyncExternalStore`. */
    get count() {
      return count
    },
    /** Without those of who is muted. */
    get lines(): readonly Line[] {
      return [...lines.values()].filter(({ who }) => !who?.muted)
    },
    at: (who: number): Person | undefined => here.get(who),
    mute(person: Person, muted: boolean) {
      person.muted = muted
      tell()
    },
    /** After each change of the room too. */
    on(change: () => void): () => void {
      tellers.add(change)
      return () => void tellers.delete(change)
    },
  }
}
