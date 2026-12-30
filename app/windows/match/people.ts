/**
 * Who sits in the room and what everybody has said. The room only knows numbers of seats, and people
 * change them. Here a line stays with its player, and who is muted stays muted. That is only so on this
 * page: nobody else hears of it.
 */
import type { Room, Talk } from '../../parts.ts'

/** So many letters of a name fit into the engine, and of a line the server takes no more. */
export const [NAME, WORDS] = [15, 200]

export interface Person {
  name: string
  /** The last one that he had. */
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

export function createPeople(room: Pick<Room, 'seats' | 'talk' | 'on'>) {
  /** Everybody who has been here. Who comes back is still muted. */
  const known: Person[] = []
  let seats: readonly (Person | undefined)[] = []
  let lines = new Map<Talk, Line>()
  let [count, ids] = [0, 0]
  const tellers = new Set<() => void>()
  const tell = () => {
    count++
    for (const one of tellers) one()
  }

  /** `next`: who has a seat already. Several can have one name. */
  function sit(name: string, seat: number, next: readonly unknown[]): Person {
    const sits = (one: Person) =>
      next.includes(one) || (seats[one.seat] === one && room.seats[one.seat])
    let person = seats[seat] ?? known.find(one => one.name === name && !sits(one))
    if (!person) known.push((person = { name, seat, muted: false }))
    return Object.assign(person, { name, seat })
  }
  function read() {
    const next: (Person | undefined)[] = []
    for (const [seat, one] of room.seats.entries())
      next.push(one ? sit(one.name.slice(0, NAME), seat, next) : undefined)
    seats = next
    const whose = ({ from }: Talk) =>
      from === undefined ? undefined : (seats[from] ?? known.findLast(one => one.seat === from))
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
    at: (seat: number): Person | undefined => seats[seat],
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
