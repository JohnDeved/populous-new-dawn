/**
 * Firewarriors guard the home, and Preachers attack. The Shaman converts the Wildmen, and the Braves build huts, a
 * Firewarrior Hut and a Temple. About twelve Firewarriors stay at home for the whole match, each in a place of his own.
 * They stand and shoot, and she comes back to them when somebody attacks. The first three Preachers set off at once, and
 * all others follow them: an enemy who has to fight at home does not grow. When he knows of few enemies, ten of them or
 * more go in fives. A tribe of 45 people or more builds Towers between its houses, as many as it can, each for one more
 * Firewarrior.
 */
import { apart, CELL, heightAt, nearest, short } from '../mind.ts'
import type {
  Deed,
  Dot,
  House,
  Known,
  Me,
  Mind,
  Numbers,
  Place,
  Someone,
  Thing,
  Values,
  Who,
} from '../mind.ts'

export const numbers = {
  /** After so many seconds she goes after the army. */
  convertsFor: [360, 120, 900],
  /** One shot costs her as much time as such a way, as long as shots are few, and later. */
  shot: [7000, 1000, 20_000],
  spare: [2500, 1000, 10_000],
  /** With a shot ready he casts at a group so much too far away, and she walks there by herself. */
  walks: [8000, 0, 20_000],
  /** So many whole huts come before the Firewarrior Hut, and before the Temple. */
  school: [1, 0, 6],
  temple: [2, 0, 6],
  /** So many Firewarriors are enough, and one more for each Tower. */
  guards: [12, 0, 60],
  /** With so many people he builds Towers. A smaller tribe needs the wood and the Braves for huts, and loses by them. */
  rich: [45, 0, 200],
  /** So many plans of Towers at the same time. */
  rising: [4, 1, 10],
  /** Seconds from one class of five to the next in the same school. */
  trains: [45, 5, 60],
  /**
   * So many soldiers there may be, and such a part of all people. They take room in the houses too, and no child is born
   * when the houses are full.
   */
  army: [50, 15, 80],
  share: [0.6, 0.3, 1],
  /** Braves who are never trained. */
  braves: [14, 6, 40],
  /** Plans at the same time. Each gets two Braves, and a school gets five. */
  plans: [10, 1, 20],
  /** So many soldiers are enough for an attack. */
  wave: [3, 1, 40],
  /** Milliseconds from one order of the army to the next, at home and away. */
  defends: [15_000, 3000, 30_000],
  attacks: [20_000, 3000, 30_000],
  /** They go in fives when there are ten, and more than so many for each soldier of the enemy whom he knows. */
  hunts: [4, 1, 10],
  /** Milliseconds from one call for all soldiers to come to the enemy's village to the next, when fives hunt there. */
  gathers: [45_000, 15_000, 200_000],
} as const satisfies Numbers

/** What belongs to his home, and an enemy who is not on his way to it. */
const [HOME, AWAY] = [6500, 5000]
/** One Convert reaches all who are so near to its goal. */
const TOGETHER = 1100
/** In cells from the middle: 5 x 5 of them. */
const REACHES = 2.5
/** From so far she can throw it on low land. She walks so far while his hand does it. */
const [THROWS, SHOT] = [6500, 2000]
const cell = (at: number) => (at & 0xfe00) + CELL / 2
/** She goes so far for a Blast at home. In a battle away she stays so near to the front, and casts so far. */
const [REACH, FOLLOWS, CASTS] = [8000, 9 * CELL, 10 * CELL]
const SCHOOLS: readonly (House | undefined)[] = ['firewarriorHut', 'temple']
const isTower = (one: Thing) => one.house === 'tower'
const SOLDIERS: readonly string[] = ['warrior', 'preacher', 'spy', 'firewarrior']

/** Who goes to the enemy. Warriors are only those whom he has converted. The Firewarriors stay at home. */
const ARMY = [
  { kind: 'warrior', count: 'all' },
  { kind: 'preacher', count: 'all' },
] as const satisfies Who
/** A Firewarrior on the ground reaches so far. */
const SHOOTS = 4.5 * CELL
/** So often he looks whether they shoot, and gives one of them a place of his own. */
const [VOLLEY, SPREAD] = [7000, 3000]
/** In cells: how near a Tower covers a house, the least way from one to the next, and how far from home they stand. */
const [COVERS, BETWEEN, NEAR, FAR] = [5.5, 3, 5, 16]
/** If nobody has come into a Tower after so long, he sends another one. */
const CLIMBS = 25_000

/** In a hunt a five has so long for a person and for a house, and then others or the same ones may go there. */
const [FOR_PERSON, FOR_HOUSE] = [10_000, 25_000]
/** So near to an enemy Preacher no Warriors go. */
const SERMON = 9 * CELL

/** He looks at the land in squares of so many cells, and at the same one not again for so long. */
const [SQUARE, AGAIN] = [8, 60_000]
const squareOf = ({ x, y }: Place) => [x, y].map(at => Math.floor(at / CELL / SQUARE)).join()

/** If a spell had no shot, he looks at the panel again after this. */
const CHARGES = 2000

/** What a Blast on him is worth. */
const worth = ({ model }: Someone) => (model === 'preacher' || model === 'shaman' ? 6 : 1)

export const mind = (me: Me, set: Values<typeof numbers>): Mind => {
  const { seen, world } = me
  const { home } = world
  const enemies = world.others.filter(one => !one.friend)
  let converts = true
  /** To which Wildmen she walks, where she was, and since when. */
  let led: { to: Place; at: Place; since: number } | undefined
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
  /** When he has looked at each square of the land. */
  const squares = new Map<string, number>()
  /** Until when a five goes to somebody or to a house, and until when a soldier belongs to one. */
  const hunted = new Map<number, number>()
  const hunters = new Map<number, number>()
  /** When all soldiers were called to the village. */
  let gathered = 0
  /** Where she has cast Convert, or finds no way, and until when he does not try it again. */
  const tried: (Place & { until: number })[] = []

  const isFoe = (tribe: number) => enemies.some(one => one.tribe === tribe)
  /** Near the start, or near a house of his that is not too far out. */
  const isHome = (at: Place) =>
    apart(at, home) < HOME ||
    (apart(at, home) < 1.8 * HOME && mine('house').some(one => apart(one, at) < 6 * CELL))
  const foesAtHome = () =>
    seen.dots.filter(
      ({ what, tribe, ...at }) =>
        (what === 'people' || what === 'shaman') && isFoe(tribe) && isHome(at)
    )
  const mine = (what: 'house' | 'plan') =>
    [...seen.things.values()].filter(one => one.what === what && one.tribe === world.me)
  const soldiers = () =>
    Object.entries(seen.panel.kinds).reduce(
      (sum, [kind, n]) => sum + (SOLDIERS.includes(kind) ? n : 0),
      0
    )
  /** They guard the home and never leave it. */
  const shooters = () => seen.panel.kinds.firewarrior ?? 0
  /** All others, and whether they are enough for an attack. They go at once. */
  const attackers = () => soldiers() - shooters()
  const isAway = () => attackers() >= set.wave
  /** Whom he has seen in the last so many ms, or all whom he remembers. */
  const foes = (since = Infinity) =>
    [...seen.people.values()].filter(one => isFoe(one.tribe) && seen.now - one.at < since)
  const idle = () => {
    const { at, braves } = seen.panel.idle
    return Math.max(0, braves - (taken.at === at ? taken.braves : 0))
  }

  /** So many Braves for a plan. Who has no work goes first, so nobody is called away from another one. */
  function some(count: 2 | 5): Who {
    const { at } = seen.panel.idle
    const from = idle() >= count ? 'idle' : undefined
    taken = { at, braves: (taken.at === at ? taken.braves : 0) + count }
    return { kind: 'brave', count, ...(from && { from }) }
  }

  /** She keeps her shots, so the last look is enough if there was one. */
  function* hasShot(spell: 'blast' | 'convert'): Deed {
    const { shots, shotsAt } = seen.panel
    if (!shots[spell] && seen.now > shotsAt + CHARGES) yield* me.look('spells')
    return !!seen.panel.shots[spell]
  }

  // The home

  /** Whom he sees there, once the camera is there. */
  function* meet(dot: Dot): Deed<Known | Dot> {
    yield* me.look(dot)
    const here = foes().filter(one => apart(one, dot) < 2 * TOGETHER)
    return here.length ? crowd(here) : dot
  }
  /** Where a Blast reaches most of them. A Preacher first: it ends his sermon. */
  function crowd(all: Someone[]): Someone {
    const reached = (at: Someone) =>
      worth(at) +
      all.reduce((sum, one) => sum + (apart(one, at) < TOGETHER / 2 ? worth(one) : 0), 0)
    return all.reduce((best, one) => (reached(one) > reached(best) ? one : best))
  }
  function* defend(foe: Dot, her: Dot | undefined): Deed {
    const { now } = seen
    if (her && now >= busyUntil && apart(her, foe) < REACH && (yield* hasShot('blast'))) {
      me.says = 'casts blast at home'
      busyUntil = now + 1400
      yield* me.cast('blast', yield* meet(foe))
      return true
    }
    if (shooters() > 2 && (yield* shoot(foe))) return true
    // With enough Firewarriors at home the others stay with the enemy
    if (shooters() >= 6 || !attackers() || now <= attackAt + set.defends) return false
    attackAt = now
    me.says = 'defends'
    yield* me.send(ARMY, yield* meet(foe))
    return true
  }

  // The Firewarriors

  /** When he has last looked whether they shoot, and given one his place. */
  let [shotAt, placedAt] = [0, 0]
  /** They wait two cells from home toward the enemy. */
  const camp = (): Place => {
    const to = enemies[0]!.home
    const [x, y] = [short(to.x - home.x), short(to.y - home.y)]
    const part = (2 * CELL) / Math.hypot(x, y)
    return { x: (home.x + x * part) & 0xffff, y: (home.y + y * part) & 0xffff }
  }
  const towers = () => mine('house').filter(isTower)
  /** Those whom he has seen in the last so many ms, but not in a Tower. */
  const guards = (since: number) =>
    [...seen.people.values()].filter(
      one =>
        one.tribe === world.me &&
        one.model === 'firewarrior' &&
        seen.now - one.at < since &&
        !towers().some(({ guard }) => guard?.id === one.id)
    )
  /** Places around the camp, more than a cell apart. */
  const spots = (): Place[] => {
    const at = camp()
    return Array.from({ length: 20 }, (_, i) => {
      const [way, turn] = [Math.sqrt(i + 0.5) * 1.1 * CELL, i * 2.4]
      return {
        x: (at.x + way * Math.cos(turn)) & 0xffff,
        y: (at.y + way * Math.sin(turn)) & 0xffff,
      }
    }).filter(one => heightAt(world, one) > 0)
  }
  /** Where nobody could be sent. */
  const noPlace: Place[] = []
  /** Each stands alone: a sermon takes all in a cell, and Firewarriors in one cell shoot less. */
  function* spread(): Deed {
    const { now } = seen
    if (now < placedAt + SPREAD || shooters() < 2) return false
    placedAt = now
    const own = guards(20_000).filter(one => one.does === 'stands' && apart(one, home) < HOME)
    const one =
      own.find((a, i) => own.some((b, k) => k < i && apart(a, b) < 0.8 * CELL)) ??
      own.find(a => apart(a, camp()) > 6 * CELL)
    const free = spots().find(at => ![...own, ...noPlace].some(b => apart(at, b) < CELL))
    if (!one || !free) return false
    me.says = 'gives a Firewarrior his place'
    const works = yield* me.send({ ids: [one.id] }, free)
    if (!works) noPlace.push(free)
    return works
  }
  /**
   * Firewarriors win where they stand, and lose where they walk. So he leaves them alone as long as somebody is in their
   * reach. If nobody is, they go for a Preacher, for he would sit there and preach.
   */
  function* shoot(foe: Place): Deed {
    const { now } = seen
    if (now < shotAt + VOLLEY) return false
    shotAt = now
    yield* me.look(foe)
    const here = foes(1500)
    const own = guards(8000).filter(one => one.does !== 'listens')
    const [near] = nearest(here, own.length ? nearest(own, foe)[0]! : foe)
    const [lead] = nearest(own, near ?? foe)
    if (near && lead && apart(near, lead) < SHOOTS) return false
    const armed = here.filter(one => one.model !== 'warrior' && SOLDIERS.includes(one.model))
    const [mark] = nearest(armed, lead ?? foe)
    const to = mark && lead && apart(mark, lead) < 10 * CELL ? mark : (near ?? foe)
    me.says = `shoots a ${'model' in to ? to.model : 'dot'}`
    // Without work are those who stand about, and not those in Towers
    const from = towers().some(one => one.guard) ? 'idle' : undefined
    return yield* me.send({ kind: 'firewarrior', count: 'all', ...(from && { from }) }, to)
  }
  /** When somebody was sent into each Tower, and where none fits. */
  const manned = new Map<number, number>()
  const noTower: Place[] = []
  /** Where a Tower covers most houses that few others cover. Of two alike the one nearer to the enemy. */
  function post(): Place | undefined {
    const all = [...mine('house'), ...mine('plan')]
    const covered = (one: Place) =>
      all.filter(near => isTower(near) && apart(near, one) < COVERS * CELL).length
    const houses = all
      .filter(one => !isTower(one))
      .map(({ x, y }) => ({ x, y, worth: 0.6 ** covered({ x, y }) }))
    let [best, most]: [Place | undefined, number] = [undefined, 0]
    for (let dy = -FAR; dy <= FAR; dy++)
      for (let dx = -FAR; dx <= FAR; dx++) {
        const at = { x: cell(home.x + dx * CELL) & 0xffff, y: cell(home.y + dy * CELL) & 0xffff }
        // Nobody may build near to his start
        if (Math.hypot(dx, dy) < NEAR || Math.hypot(dx, dy) > FAR || !heightAt(world, at)) continue
        if (noTower.some(one => apart(one, at) < 2 * CELL)) continue
        if (all.some(one => apart(one, at) < (isTower(one) ? BETWEEN : 2) * CELL)) continue
        let value = -apart(at, enemies[0]!.home) / CELL / 100
        for (const one of houses) if (apart(one, at) < COVERS * CELL) value += one.worth
        if (value > most) [best, most] = [at, value]
      }
    return best
  }
  /** Each Firewarrior without work goes into an empty Tower. A rich tribe builds one after the other. */
  function* tower(): Deed {
    const { now, panel } = seen
    const own = towers()
    const empty = own.find(
      one => one.state === 'whole' && !one.guard && now > (manned.get(one.id) ?? -1e9) + CLIMBS
    )
    if (empty && panel.idle.soldiers.firewarrior) {
      manned.set(empty.id, now)
      me.says = 'sends one into a Tower'
      yield* me.send({ kind: 'firewarrior', count: 1, from: 'idle' }, empty)
      yield* me.look('idle')
      return true
    }
    if (panel.people < set.rich || shooters() < own.length || idle() < 2) return false
    const rises = [...own.filter(one => one.state !== 'whole'), ...mine('plan').filter(isTower)]
    if (rises.length >= set.rising) return false
    const place = post()
    if (!place) return false
    me.says = 'builds a Tower'
    if (!(yield* lay('tower', place, 2))) noTower.push(place)
    return true
  }

  // The Wildmen and the work

  /** The cell from which a Convert reaches most of them for the way there. */
  function middle(wild: readonly Place[], cost: (from: Place) => number): Place | undefined {
    let [best, most]: [Place | undefined, number] = [undefined, 0]
    const near = (a: number, b: number) => Math.abs(short(a - b)) < REACHES * CELL
    for (const one of wild) {
      const around = wild.filter(other => near(other.x, one.x) && near(other.y, one.y))
      const costs = cost(one)
      for (let i = 0; i < 9; i++) {
        const [x, y] = [
          cell(one.x + ((i % 3) - 1) * CELL),
          cell(one.y + (Math.floor(i / 3) - 1) * CELL),
        ]
        const reached = around.filter(other => near(other.x, x) && near(other.y, y)).length
        // Rather onto somebody than beside him
        const value = (reached + (i === 4 ? 0.1 : 0)) / costs
        if (value > most) [best, most] = [{ x, y }, value]
      }
    }
    return best
  }
  const isFresh = (one: Place) =>
    !tried.some(place => place.until > seen.now && apart(place, one) < TOGETHER)
  /** She casts at the group that she can have soonest, and walks to it while the shot charges. */
  function* convert(her: Dot): Deed {
    const { now, panel, dots } = seen
    if (now > 1000 * set.convertsFor) {
      converts = false
      return false
    }
    if (led && apart(led.at, her) > CELL) led = { ...led, at: her, since: now }
    // She stands, so there is no way
    if (led && now > led.since + 4000 && apart(led.to, her) > THROWS) {
      tried.push({ ...led.to, until: now + 90_000 })
      led = undefined
    }
    const wild = dots.filter(
      one =>
        one.what === 'people' &&
        one.tribe < 0 &&
        apart(one, her) < 40 * CELL &&
        world.leadsHome(one) &&
        isFresh(one)
    )
    // With many shots only the way counts
    const costs = (panel.shots.convert ?? 0) > 1 ? set.spare : set.shot
    const best = middle(wild, one => Math.max(costs, apart(one, her) - THROWS + SHOT))
    if (!best) {
      converts = false
      return false
    }
    const more = apart(best, her) - THROWS
    if (more > ((panel.shots.convert ?? 0) ? set.walks : 0)) {
      if (led && apart(best, led.to) < 4 * CELL) return false
      led = { at: her, since: now + 2000, to: best }
      me.says = 'leads her to Wildmen'
      yield* me.send('shaman', best)
      return true
    }
    if (!(yield* hasShot('convert'))) return false
    me.says = 'converts'
    yield* me.look(best)
    const here = [...seen.people.values()].filter(
      one =>
        one.tribe < 0 && seen.now - one.at < 500 && apart(one, best) < 3 * TOGETHER && isFresh(one)
    )
    const place = middle(here, () => 1) ?? best
    tried.push({ ...place, until: seen.now + 6000 + Math.max(0, more) * 1.5 })
    yield* me.cast('convert', place)
    led = undefined
    if (more > 0) busyUntil = seen.now + 1000 + more * 1.5
    else if (!seen.panel.shots.convert) busyUntil = seen.now + 700
    return true
  }
  function* sendCrew(): Deed {
    const { now, panel } = seen
    if ((panel.kinds.brave ?? 0) < 3 || (!idle() && now < crewed + 9000)) return false
    const waits = mine('plan').filter(({ id }) => (crews.get(id) ?? -1e9) < now - 45_000)
    const [plan] = nearest(waits, home)
    if (!plan) return false
    me.says = 'sends a crew'
    crews.set(plan.id, now)
    crewed = now
    yield* me.send(some(SCHOOLS.includes(plan.house) ? 5 : 2), plan)
    return true
  }

  function* train(): Deed {
    const { now, panel } = seen
    const school = mine('house').find(
      one =>
        SCHOOLS.includes(one.house) &&
        (one.house !== 'firewarriorHut' || shooters() < set.guards + towers().length) &&
        one.state === 'whole' &&
        now >= (taught.get(one.id) ?? 0) + 1000 * set.trains
    )
    if (!school) return false
    if (
      (panel.kinds.brave ?? 0) <= set.braves ||
      soldiers() >= Math.min(set.army, set.share * panel.people)
    )
      return false
    me.says = `trains at a ${school.house}`
    taught.set(school.id, now)
    const from = idle() >= 4 ? 'idle' : panel.idle.housed >= 4 ? 'housed' : undefined
    yield* me.send(
      { kind: 'brave', count: 5, ...(from && { from }) },
      school.house === 'firewarriorHut' ? [school, camp()] : school
    )
    return true
  }

  /** One deed: the crew is chosen before the plan is there. */
  function* lay(what: House, near: Place, crew: 2 | 5): Deed {
    const known = new Set(mine('plan').map(({ id }) => id))
    if (!(yield* me.build(what, near, some(crew)))) return false
    for (const { id } of mine('plan')) if (!known.has(id)) crews.set(id, seen.now)
    crewed = seen.now
    return true
  }
  /** One plan after the other, for those who have no work. */
  function* build(): Deed {
    const [houses, plans] = [mine('house'), mine('plan')]
    if (plans.some(({ id }) => !crews.has(id)) || plans.length >= set.plans) return false
    if ((plans.length && idle() < 2) || (seen.panel.kinds.brave ?? 0) < 3) return false
    const has = (what: House) => [...houses, ...plans].some(one => one.house === what)
    const huts = houses.filter(one => one.state === 'whole' && one.house === 'hut').length
    const school = (
      [
        ['firewarriorHut', set.school],
        ['temple', set.temple],
      ] as const
    ).find(([what, from]) => huts >= from && !has(what))
    me.says = 'builds'
    return yield* lay(school?.[0] ?? 'hut', home, school ? 5 : 2)
  }

  // Away

  /** The one of ours who is nearest to the enemy, when the army is away. */
  function foremost(): Dot | undefined {
    if (!isAway()) return undefined
    const own = seen.dots.filter(({ what, tribe }) => what === 'people' && tribe === world.me)
    const away = own.filter(one => apart(one, home) > 1.5 * HOME)
    return nearest(away, enemies[0]!.home)[0]
  }
  /** She follows the army, and casts at whom he sees there. */
  function* aids(her: Dot, front: Dot): Deed {
    const { now } = seen
    if (now < busyUntil) return false
    if (apart(her, front) > FOLLOWS) {
      if (now < calledAt + 6000) return false
      calledAt = now
      me.says = 'sends her after the army'
      yield* me.send('shaman', front)
      return true
    }
    if (!(yield* hasShot('blast'))) return false
    yield* me.look(front)
    const near = foes(500).filter(one => apart(one, her) < CASTS)
    if (!near.length) return false
    busyUntil = now + 1400
    me.says = 'casts blast in the battle'
    yield* me.cast('blast', crowd(near))
    return true
  }

  function* attack(): Deed {
    const { now } = seen
    if (!isAway() || now < attackAt + set.attacks) return false
    attackAt = now
    const from = foremost() ?? home
    const known = goal(from)
    // Once a five has gone there it is a goal for fives. To let the army go again later won no more
    if (known && isHunt() && hunted.has(known.id)) return false
    if (known) {
      me.says = `attacks a ${'what' in known ? 'house' : known.model}`
      yield* me.send(ARMY, known)
      return true
    }
    me.says = 'looks for the enemy'
    const { home: theirs } = enemies[Math.floor(world.chance() * enemies.length)]!
    let place: Place | undefined = theirs
    for (let i = 0; i < 6 && place && !goal(from); i++) {
      yield* me.look(place)
      squares.set(squareOf(place), seen.now)
      place = unseen(theirs)
    }
    if (goal(from)) attackAt = -1e9
    // Where his Shaman comes back, or from there to somewhere else
    else yield* me.send(ARMY, isLost && place ? place : theirs)
    isLost = !goal(from)
    return true
  }
  /**
   * Whether fives go to many goals at once, and not one crowd to one after the other. No house takes more than a few
   * attackers, and a crowd is what a Blast wants. Against a whole army fives lose, so he counts all whom he remembers,
   * and those without weapons once. To wait until he has met somebody won no more.
   */
  function isHunt(): boolean {
    const all = foes()
    const armed = all.filter(one => SOLDIERS.includes(one.model)).length
    return attackers() >= 10 && attackers() > set.hunts * armed + all.length
  }
  function* hunt(): Deed {
    const { now, people, things } = seen
    const own = [...people.values()].filter(
      one =>
        one.tribe === world.me &&
        (one.model === 'warrior' || one.model === 'preacher') &&
        now - one.at < 40_000 &&
        (hunters.get(one.id) ?? 0) < now
    )
    // A house without its first stage has no children, and everybody has come out
    const goals = [
      ...[...things.values()].filter(
        one => one.what === 'house' && one.state !== 'broken' && isFoe(one.tribe)
      ),
      ...foes(20_000),
    ].filter(one => (hunted.get(one.id) ?? 0) < now)
    const armed = foes().filter(one => SOLDIERS.includes(one.model))
    const preachers = armed.filter(one => one.model === 'preacher')
    let best: { from: Someone; to: Known; cost: number } | undefined
    for (const to of goals)
      for (const from of own) {
        if (from.model === 'warrior' && preachers.some(one => apart(one, to) < SERMON)) continue
        const cost = apart(from, to) + ('model' in to ? 0 : 1500)
        if (!best || cost < best.cost) best = { from, to, cost }
      }
    // Many are new, or stand where the last battle was
    if (!armed.length && now > gathered + set.gathers) {
      gathered = now
      const { home: theirs } = enemies.find(one => one.tribe === best?.to.tribe) ?? enemies[0]!
      me.says = 'calls all to their village'
      return yield* me.send(ARMY, theirs)
    }
    if (!best) return false
    const { from, to } = best
    hunted.set(to.id, now + ('what' in to ? FOR_HOUSE : FOR_PERSON))
    const near = nearest(own, to).filter(one => one.model === from.model)
    for (const one of near.slice(0, 5)) hunters.set(one.id, now + FOR_PERSON)
    me.says = `sends five to a ${'model' in to ? (to as Someone).model : 'house'}`
    return yield* me.send({ kind: from.model, count: 5 }, to)
  }
  /** The nearest land there at which he has not looked for a while. */
  function unseen(to: Place): Place | undefined {
    const places: Place[] = []
    for (let y = SQUARE / 2; y < 128; y += SQUARE)
      for (let x = SQUARE / 2; x < 128; x += SQUARE) {
        const place = { x: x * CELL, y: y * CELL }
        const at = squares.get(squareOf(place)) ?? -1e9
        if (world.heights[y * 128 + x]! > 0 && at < seen.now - AGAIN) places.push(place)
      }
    return nearest(places, to)[0]
  }
  /** Of all enemies that he knows. People come first. */
  function goal(from: Place) {
    const houses = [...seen.things.values()].filter(one => one.what === 'house' && isFoe(one.tribe))
    const people = foes(10_000).filter(one => one.model === 'shaman' || apart(one, home) > AWAY)
    const cost = (one: Known) => apart(one, from) + ('what' in one ? 3000 : 0)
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
        const [foe] = nearest(foesAtHome(), camp())
        // All mana is for Convert, until she has converted all or the first enemy comes to his home
        if (blasts === (converts && !foe && !foeAt)) {
          blasts = !blasts
          yield* me.pause('blast', !blasts)
          continue
        }
        const front = foremost()
        const isIdle = her && !converts && !front && !foe && seen.now > busyUntil
        if (isIdle && seen.now > calledAt + 20_000 && apart(her, home) > 4000) {
          calledAt = seen.now
          me.says = 'calls her home'
          yield* me.send('shaman', home)
          continue
        }
        // She is half of the defence, so the last Wildmen can wait
        if (foe && her && apart(her, home) > REACH && seen.now > calledAt + 8000) {
          converts = false
          calledAt = seen.now
          me.says = 'calls her to the enemies at home'
          yield* me.send('shaman', camp())
          continue
        }
        if (foe && (yield* defend(foe, her))) continue
        if (converts && her && seen.now > busyUntil && (yield* convert(her))) continue
        if (her && front && !converts && !foe && (yield* aids(her, front))) continue
        if (!foe && (yield* spread())) continue
        if (!foe && isHunt() && (yield* hunt())) continue
        // The work at home never ends, and an army without orders stands
        if (yield* attack()) continue
        if (yield* sendCrew()) continue
        if (yield* train()) continue
        if (yield* tower()) continue
        if (yield* build()) continue
        if (seen.now > looked + 4000) {
          looked = seen.now
          yield* me.look(home)
        }
      } while (seen.panel.people)
    },
  }
}
