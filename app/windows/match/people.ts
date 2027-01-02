/**
 * Who is in the room and what everybody has said. A line stays with its player, and who is muted stays muted, with
 * another place, colour or name. That is only so on this page: nobody else hears of it.
 */
import type { Room, Talk } from '../../parts.ts'

/** What the server writes down of a match, see server/records.ts. */
export const KEPT =
  'We keep names, countries, pings, browsers, graphics cards, cores, picture settings, speed, errors, the moves of a match and when your screen showed them for 30 days. Who has the link of a match can watch it.'
/** So many letters of a name fit into the engine, and of a line the server takes no more. */
export const [NAME, WORDS] = [15, 200]
/** Whoever has typed no name is called that. The server can give him his number. */
const NAMELESS = /^Guest( \d+)?$/

export interface Person {
  name: string
  /** His last place: a seat, or from 4 on he watches. */
  seat: number
  /** That of the server, which stays with him as long as he is in this room. A server of before gives none. */
  number?: number | undefined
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
  /** Only the own team has heard it. */
  team?: boolean
}

export type People = ReturnType<typeof createPeople>

export function createPeople(room: Pick<Room, 'link' | 'seats' | 'watchers' | 'talk' | 'on'>) {
  /** Everybody who has been here. Who comes back is still muted. */
  const known: Person[] = []
  let here = new Map<number, Person>()
  let { link } = room
  let lines = new Map<Talk, Line>()
  let [count, ids] = [0, 0]
  const tellers = new Set<() => void>()
  const tell = () => {
    count++
    for (const one of tellers) one()
  }

  /** Several can have one name, two can change their places at once, and one can take another name. */
  function meet() {
    // In the next room the numbers begin anew
    if (room.link && link !== room.link) {
      ;({ link } = room)
      for (const one of known) delete one.number
    }
    const seats = room.seats.flatMap((one, seat) =>
      one ? [{ name: one.name, seat, number: one.number }] : []
    )
    const isOld = seats.some(({ number }) => number === undefined)
    const watchers = room.watchers.map(({ who, name }) => ({
      name,
      seat: who,
      number: isOld ? undefined : who,
    }))
    // Who is out and watches still has his seat. He is one person, with the name that he has given last
    const own = (number?: number) => watchers.find(one => number && one.number === number)
    const outs = seats.filter(({ number }) => own(number))
    const now = [
      ...seats.map(one => ({ ...one, name: own(one.number)?.name ?? one.name })),
      ...watchers.filter(({ number }) => !outs.some(one => one.number === number)),
    ].map(one => ({ ...one, name: one.name.slice(0, NAME) }))
    const next = new Map<number, Person>()
    const isFree = (one: Person) => ![...next.values()].includes(one)
    const were = new Set(here.values())
    /** Who comes back can have a new number. But another one can have the same name. */
    function called(name: string) {
      if (NAMELESS.test(name) || now.filter(one => one.name === name).length > 1) return undefined
      const found = known.filter(one => one.name === name && isFree(one))
      return found.length === 1 ? found[0] : undefined
    }
    const ways: ((one: (typeof now)[0]) => Person | undefined)[] = [
      // Once somebody has gone, another one can get his number
      ({ name, number }) =>
        known.findLast(
          one => number && one.number === number && (were.has(one) || one.name === name)
        ),
      ({ seat, name }) => (isOld && here.get(seat)?.name === name ? here.get(seat) : undefined),
      ({ name }) => called(name),
      ({ seat }) => (isOld ? here.get(seat) : undefined),
      one => known[known.push({ ...one, muted: false }) - 1],
    ]
    for (const way of ways)
      for (const who of now) {
        if (next.has(who.seat)) continue
        const one = way(who)
        if (one && isFree(one)) next.set(who.seat, Object.assign(one, who))
      }
    for (const { seat, number } of outs) next.set(own(number)!.seat, next.get(seat)!)
    here = next
  }
  function read() {
    meet()
    const whose = ({ from }: Talk) =>
      from === undefined ? undefined : (here.get(from) ?? known.findLast(one => one.seat === from))
    lines = new Map(
      room.talk.map(one => {
        const { text, at, team = false } = one
        return [one, lines.get(one) ?? { id: ids++, text, at, team, who: whose(one) }]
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
