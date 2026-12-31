/**
 * Converts the Wildmen, builds huts around his home and one school for Warriors, and then sends waves of Warriors.
 * Whoever comes to his home stops everything else.
 */
import { apart, CELL, nearest } from '../mind.ts'
import type { Deed, Dot, Known, Me, Mind, Numbers, Place, Values } from '../mind.ts'

export const numbers = {
  /** Converting ends with so many people, or after so many seconds. */
  enough: [40, 20, 80],
  convertsFor: [215, 120, 400],
  /** Seconds from one class of five Warriors to the next, and how many there may be. */
  trains: [15, 5, 40],
  army: [30, 15, 80],
  /** The first attack waits for so many, and Braves who are never trained. */
  wave: [12, 6, 40],
  braves: [14, 6, 40],
  /** Braves for each plan. */
  crew: [2, 1, 5],
} as const satisfies Numbers

/** What belongs to his home, and an enemy who is not on his way to it. */
const [HOME, AWAY] = [6500, 5000]
/** One Convert reaches all who are so near to its goal. */
const TOGETHER = 1100
const SOLDIERS: readonly string[] = ['warrior', 'preacher', 'spy', 'firewarrior']

export const mind = (me: Me, set: Values<typeof numbers>): Mind => {
  const { seen, world } = me
  const { home } = world
  let converts = true
  let isWaving = false
  /** When the Shaman is free again, an attack may follow, and he has last trained, sent a crew and looked home. */
  let [busyUntil, attackAt, trained, crewed, looked] = [0, 0, 0, 0, 0]
  /** The last foe at home. */
  let foeAt = -1e9
  /** Braves without work who have got some since he has counted them. */
  let taken = { at: 0, braves: 0 }
  /** The last place where he looked for an enemy, and found nobody. */
  let isLost = false
  const crews = new Map<number, number>()
  const tried: (Place & { until: number })[] = []

  const isFoe = (tribe: number) =>
    tribe >= 0 && tribe !== world.me && !world.others.some(one => one.tribe === tribe && one.friend)
  const foesAtHome = () =>
    seen.dots.filter(
      ({ what, tribe, ...at }) =>
        (what === 'people' || what === 'shaman') && isFoe(tribe) && apart(at, home) < HOME
    )
  const mine = (what: 'house' | 'plan') =>
    [...seen.things.values()].filter(one => one.what === what && one.tribe === world.me)
  const soldiers = () =>
    Object.entries(seen.panel.kinds).reduce(
      (sum, [kind, n]) => sum + (SOLDIERS.includes(kind) ? n : 0),
      0
    )
  const idle = () => {
    const { at, braves } = seen.panel.idle
    return Math.max(0, braves - (taken.at === at ? taken.braves : 0))
  }

  /** Whom he sees at a dot, once the camera is there. */
  function* meet(dot: Dot): Deed<Known | Dot> {
    yield* me.look(dot)
    const here = [...seen.people.values()].filter(
      one => apart(one, dot) < TOGETHER && (dot.tribe < 0 ? one.tribe < 0 : isFoe(one.tribe))
    )
    return nearest(here, dot)[0] ?? dot
  }

  function* defend(foes: Dot[], her: Dot | undefined): Deed {
    const { now, panel } = seen
    if (soldiers() && now > attackAt + 7000) {
      attackAt = now
      me.says = 'defends'
      yield* me.send('army', yield* meet(foes[0]!))
      return true
    }
    if (!her || apart(her, foes[0]!) > 5000 || now < busyUntil) return false
    const spell = (['lightning', 'swarm', 'blast'] as const).find(one => panel.shots[one])
    if (!spell) return false
    me.says = `casts ${spell} at home`
    busyUntil = now + 1400
    yield* me.cast(spell, yield* meet(foes[0]!))
    return true
  }

  function* convert(her: Dot): Deed {
    const { now, panel, dots } = seen
    const wild = dots.filter(({ what, tribe }) => what === 'people' && tribe < 0)
    const isNew = (one: Dot) =>
      !tried.some(place => place.until > now && apart(place, one) < TOGETHER)
    let best: Dot | undefined
    let most = 0
    for (const one of wild) {
      const way = apart(one, her)
      if (way > 40 * CELL || !isNew(one)) continue
      const worth = wild.filter(other => apart(other, one) < TOGETHER).length / (way / CELL + 10)
      if (worth > most) [best, most] = [one, worth]
    }
    if (!best || panel.people >= set.enough || now > 1000 * set.convertsFor) converts = false
    if (!best || !converts || !panel.shots.convert) return false
    me.says = 'converts'
    const way = apart(best, her)
    tried.push({ x: best.x, y: best.y, until: now + 9000 + 2 * way })
    const works = yield* me.cast('convert', yield* meet(best))
    // She walks there first
    busyUntil = seen.now + (works ? Math.max(1300, (way - 2500) * 1.05 + 1300) : 300)
    return true
  }

  function* mans(): Deed {
    const { now, panel } = seen
    if ((panel.kinds.brave ?? 0) < 3 || (!idle() && now < crewed + 9000)) return false
    const waits = mine('plan').filter(({ id }) => (crews.get(id) ?? -1e9) < now - 45_000)
    const [plan] = nearest(waits, home)
    if (!plan) return false
    me.says = 'sends a crew'
    crews.set(plan.id, now)
    crewed = now
    const { at } = panel.idle
    taken = { at, braves: (taken.at === at ? taken.braves : 0) + set.crew }
    const count = set.crew >= 5 ? 5 : set.crew >= 2 ? 2 : 1
    yield* me.send({ kind: 'brave', count }, plan)
    return true
  }

  function* train(): Deed {
    const { now, panel } = seen
    const school = mine('house').find(one => one.house === 'warriorHut' && one.state === 'whole')
    if (!school || now < trained + 1000 * set.trains) return false
    if ((panel.kinds.brave ?? 0) <= set.braves || soldiers() >= set.army) return false
    me.says = 'trains Warriors'
    trained = now
    yield* me.send({ kind: 'brave', count: 5 }, school)
    return true
  }

  function* build(): Deed {
    const [houses, plans] = [mine('house'), mine('plan')]
    if (plans.length >= Math.min(5, 1 + Math.ceil(idle() / 2))) return false
    if (houses.length + plans.length >= 45 || (seen.panel.kinds.brave ?? 0) < 3) return false
    const hasSchool = [...houses, ...plans].some(one => one.house === 'warriorHut')
    const isLarge = houses.filter(one => one.state === 'whole').length >= 3
    me.says = 'builds'
    return yield* me.build(isLarge && !hasSchool ? 'warriorHut' : 'hut', home)
  }

  function* attack(): Deed {
    const { now, people, things } = seen
    if (converts || soldiers() < (isWaving ? 4 : set.wave) || now < attackAt + 9000) return false
    attackAt = now
    isWaving = true
    const army = [...people.values()].filter(
      one => one.tribe === world.me && SOLDIERS.includes(one.model)
    )
    const from = army[army.length >> 1] ?? home
    const known = goals([...things.values()], [...people.values()], from)
    if (known) {
      me.says = `attacks a ${'what' in known ? 'house' : known.model}`
      yield* me.send('army', known)
      return true
    }
    me.says = 'looks for the enemy'
    const enemies = world.others.filter(one => !one.friend)
    const { home: theirs } = enemies[Math.floor(world.chance() * enemies.length)]!
    const aside = () => (isLost ? (world.chance() - 0.5) * 16_000 : 0)
    const place = { x: (theirs.x + aside()) & 0xffff, y: (theirs.y + aside()) & 0xffff }
    yield* me.look(place)
    isLost = !goals([...things.values()], [...people.values()], from)
    if (isLost) yield* me.send('army', place)
    else attackAt = -1e9
    return true
  }
  /** Of all enemies that he knows. A house is worth a longer way. */
  function goals<T extends Known & { what: string }, P extends Known & { model: string }>(
    things: T[],
    people: P[],
    from: Place
  ): T | P | undefined {
    const cost = (one: T | P) => apart(one, from) + ('what' in one ? 0 : 3000)
    return [
      ...things.filter(one => one.what === 'house' && isFoe(one.tribe)),
      ...people.filter(
        one =>
          isFoe(one.tribe) &&
          seen.now - one.at < 30_000 &&
          (one.model === 'shaman' || apart(one, home) > AWAY)
      ),
    ].toSorted((a, b) => cost(a) - cost(b))[0]
  }

  return {
    alarm() {
      const isNew = seen.now - foeAt > 15_000
      if (!foesAtHome().length) return undefined
      foeAt = seen.now
      if (!isNew) return undefined
      attackAt = -1e9
      return 'enemies at home'
    },
    *live() {
      do {
        yield* me.wait(30)
        const her = seen.dots.find(one => one.what === 'shaman' && one.tribe === world.me)
        if (seen.now > seen.panel.idle.at + 4000) yield* me.look('idle')
        const foes = foesAtHome()
        if (foes.length && (yield* defend(foes, her))) continue
        if (converts && her && seen.now > busyUntil && (yield* convert(her))) continue
        if (yield* mans()) continue
        if (yield* train()) continue
        if (yield* build()) continue
        if (yield* attack()) continue
        if (soldiers() < 4) isWaving = false
        if (seen.now > looked + 4000) {
          looked = seen.now
          yield* me.look(home)
        }
      } while (seen.panel.people)
    },
  }
}
