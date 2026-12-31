/**
 * Converts the Wildmen, builds huts, and trains Warriors and Preachers from early on. The first battle he fights at
 * home, if he can choose. Then the army goes, and the Shaman follows it. Whoever comes to his home stops everything
 * else.
 */
import { apart, CELL, nearest } from '../mind.ts'
import type { Deed, Dot, House, Known, Me, Mind, Numbers, Place, Values } from '../mind.ts'

export const numbers = {
  /** Converting ends with so many people, or after so many seconds. */
  enough: [90, 20, 150],
  convertsFor: [360, 120, 900],
  /** So many whole huts come before the Warrior Hut, and before the Temple. */
  school: [1, 0, 6],
  temple: [2, 0, 6],
  /** Seconds from one class of five to the next in the same school, and how many soldiers there may be. */
  trains: [30, 5, 60],
  army: [30, 15, 80],
  /** Braves who are never trained. */
  braves: [14, 6, 40],
  /** Plans at the same time, and Braves for each. A school gets five. */
  plans: [10, 1, 20],
  crew: [2, 1, 5],
  /** The first attack waits for so many, and until this second if nobody has come to his home before. */
  wave: [12, 6, 40],
  patience: [480, 0, 900],
  /** Milliseconds from one order of the army to the next, at home and away. */
  defends: [15_000, 3000, 30_000],
  attacks: [9000, 3000, 30_000],
} as const satisfies Numbers

/** What belongs to his home, and an enemy who is not on his way to it. */
const [HOME, AWAY] = [6500, 5000]
/** One Convert reaches all who are so near to its goal. */
const TOGETHER = 1100
/** She goes so far for a Blast at home. In a battle away she stays so near to the front, and casts so far. */
const [REACH, FOLLOWS, CASTS] = [8000, 9 * CELL, 10 * CELL]
const SCHOOLS: readonly (House | undefined)[] = ['warriorHut', 'temple']
const SOLDIERS: readonly string[] = ['warrior', 'preacher', 'spy', 'firewarrior']

export const mind = (me: Me, set: Values<typeof numbers>): Mind => {
  const { seen, world } = me
  const { home } = world
  const enemies = world.others.filter(one => !one.friend)
  let converts = true
  let isWaving = false
  /** Whether Blast charges. */
  let blasts = true
  /** When the Shaman is free again. When she and the army got an order, somebody a crew, and he has looked home. */
  let [busyUntil, calledAt, attackAt, crewed, looked] = [0, -1e9, 0, 0, 0]
  /** The last foe at home. */
  let foeAt = 0
  /** Braves without work who have got some since he has counted them. */
  let taken = { at: 0, braves: 0 }
  /** The last place where he looked for an enemy, and found nobody. */
  let isLost = false
  /** When he has last sent somebody to each school and to each plan. */
  const taught = new Map<number, number>()
  const crews = new Map<number, number>()
  const tried: (Place & { until: number })[] = []

  const isFoe = (tribe: number) => enemies.some(one => one.tribe === tribe)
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

  // The home

  /** Whom he sees at a dot, once the camera is there. A Preacher first: a Blast ends his sermon. */
  function* meet(dot: Dot): Deed<Known | Dot> {
    yield* me.look(dot)
    const here = [...seen.people.values()].filter(
      one => apart(one, dot) < TOGETHER && (dot.tribe < 0 ? one.tribe < 0 : isFoe(one.tribe))
    )
    return here.find(one => one.model === 'preacher') ?? nearest(here, dot)[0] ?? dot
  }
  function* defend(foe: Dot, her: Dot | undefined): Deed {
    const { now, panel } = seen
    if (her && now >= busyUntil && apart(her, foe) < REACH && panel.shots.blast) {
      me.says = 'casts blast at home'
      busyUntil = now + 1400
      yield* me.cast('blast', yield* meet(foe))
      return true
    }
    if (!soldiers() || now <= attackAt + set.defends) return false
    attackAt = now
    me.says = 'defends'
    yield* me.send('army', yield* meet(foe))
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
    const crew = SCHOOLS.includes(plan.house) ? 5 : set.crew
    yield* me.send({ kind: 'brave', count: crew >= 5 ? 5 : crew >= 2 ? 2 : 1 }, plan)
    return true
  }

  function* train(): Deed {
    const { now, panel } = seen
    const school = mine('house').find(
      one =>
        SCHOOLS.includes(one.house) &&
        one.state === 'whole' &&
        now >= (taught.get(one.id) ?? 0) + 1000 * set.trains
    )
    if (!school) return false
    if ((panel.kinds.brave ?? 0) <= set.braves || soldiers() >= set.army) return false
    me.says = `trains at a ${school.house}`
    taught.set(school.id, now)
    yield* me.send({ kind: 'brave', count: 5 }, school)
    return true
  }

  /** One plan after the other, for those who have no work. */
  function* build(): Deed {
    const [houses, plans] = [mine('house'), mine('plan')]
    if (plans.some(({ id }) => !crews.has(id)) || plans.length >= set.plans) return false
    if ((plans.length && idle() < 2) || (seen.panel.kinds.brave ?? 0) < 3) return false
    if (houses.length + plans.length >= 45) return false
    const has = (what: House) => [...houses, ...plans].some(one => one.house === what)
    const huts = houses.filter(one => one.state === 'whole' && one.house === 'hut').length
    const school = (
      [
        ['warriorHut', set.school],
        ['temple', set.temple],
      ] as const
    ).find(([what, from]) => huts >= from && !has(what))
    me.says = 'builds'
    return yield* me.build(school?.[0] ?? 'hut', home)
  }

  // Away

  /** She follows the army, and casts at whom he sees there. */
  function* aids(her: Dot): Deed {
    const { now, panel, dots, people } = seen
    if (!isWaving || now < busyUntil || !enemies[0]) return false
    const own = dots.filter(({ what, tribe }) => what === 'people' && tribe === world.me)
    const [front] = nearest(
      own.filter(one => apart(one, home) > 1.5 * HOME),
      enemies[0].home
    )
    if (!front) return false
    if (apart(her, front) > FOLLOWS) {
      if (now < calledAt + 6000) return false
      calledAt = now
      me.says = 'sends her after the army'
      yield* me.send('shaman', front)
      return true
    }
    if (!panel.shots.blast) return false
    yield* me.look(front)
    const near = [...people.values()].filter(
      one => isFoe(one.tribe) && seen.now - one.at < 500 && apart(one, her) < CASTS
    )
    const [foe] = nearest(near, her)
    if (!foe) return false
    busyUntil = now + 1400
    me.says = 'casts blast in the battle'
    const known = (model: string) => near.find(one => one.model === model)
    yield* me.cast('blast', known('preacher') ?? known('shaman') ?? foe)
    return true
  }

  function* attack(): Deed {
    const { now, people } = seen
    if (soldiers() < (isWaving ? 4 : set.wave) || now < attackAt + set.attacks) return false
    // Who meets the enemy on his way, or in his village, loses more
    const isEarly = now < 1000 * set.patience && (!foeAt || now < foeAt + 5000)
    if (!enemies.length || (!isWaving && isEarly)) return false
    attackAt = now
    isWaving = true
    const army = [...people.values()].filter(
      one => one.tribe === world.me && SOLDIERS.includes(one.model)
    )
    const from = army[army.length >> 1] ?? home
    const known = goal(from)
    if (known) {
      me.says = `attacks a ${'what' in known ? 'house' : known.model}`
      yield* me.send('army', known)
      return true
    }
    me.says = 'looks for the enemy'
    const { home: theirs } = enemies[Math.floor(world.chance() * enemies.length)]!
    const aside = () => (isLost ? (world.chance() - 0.5) * 16_000 : 0)
    const place = { x: (theirs.x + aside()) & 0xffff, y: (theirs.y + aside()) & 0xffff }
    yield* me.look(place)
    isLost = !goal(from)
    if (isLost) yield* me.send('army', place)
    else attackAt = -1e9
    return true
  }
  /** Of all enemies that he knows. A house is worth a longer way. */
  function goal(from: Place) {
    const houses = [...seen.things.values()].filter(one => one.what === 'house' && isFoe(one.tribe))
    const people = [...seen.people.values()].filter(
      one =>
        isFoe(one.tribe) &&
        seen.now - one.at < 30_000 &&
        (one.model === 'shaman' || apart(one, home) > AWAY)
    )
    const cost = (one: Known) => apart(one, from) + ('what' in one ? 0 : 3000)
    return [...houses, ...people].toSorted((a, b) => cost(a) - cost(b))[0]
  }

  return {
    alarm() {
      const isNew = !foeAt || seen.now - foeAt > 15_000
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
        const [foe] = foesAtHome()
        // As long as she converts, all mana is for Convert
        if (blasts === (converts && !foe && !foeAt)) {
          blasts = !blasts
          yield* me.pause('blast', !blasts)
          continue
        }
        const isIdle = her && !converts && !isWaving && !foe && seen.now > busyUntil
        if (isIdle && seen.now > calledAt + 20_000 && apart(her, home) > 4000) {
          calledAt = seen.now
          me.says = 'calls her home'
          yield* me.send('shaman', home)
          continue
        }
        if (foe && (yield* defend(foe, her))) continue
        if (converts && her && seen.now > busyUntil && (yield* convert(her))) continue
        if (her && !converts && !foe && (yield* aids(her))) continue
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
