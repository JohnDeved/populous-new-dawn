/**
 * What went wrong in a duel, from the view of one player: the pictures that his page has shown, against the turns
 * as they became certain. It knows no engine and no line, so a test can write down the pictures by hand.
 */

/** Milliseconds of a turn, and from the memory to the eye: the next picture of the screen, and the screen itself. */
export const [TURN, SCREEN] = [1000 / 12, 20]
/** Nobody reacts faster than this many milliseconds. */
export const REACTION = 250
export const [BLAST, LIGHTNING] = [2, 3]
/** States of a person. Struck by Lightning, dying and drowning is what a player sees as dead. */
export const [CASTS, DROWNS, DIES, STRUCK] = [22, 2, 3, 44]
const CELL = 512
/** Cells that a wave reaches, and a bit more for the way of a turn. */
const REACH = 6
/** The same hit, if it comes so many turns earlier or later. And two hits of one Shaman are 12 turns apart. */
const [NEAR, AGAIN] = [3, 8]
/** Turns from a cast to its hit. */
const [SOONEST, LATEST] = [7, 17]
/** Milliseconds after a hole in the line in which a click can feel it. */
const AFTER_HOLE = 1000
/** Units that a Shaman walks in a turn. A picture that moves by less looks like walking. */
export const STEP = 64

export interface Place {
  x: number
  y: number
}
export interface Man extends Place {
  /** Tribe. 1 against 1 it is the place in the list too. */
  seat: number
  there: boolean
  height: number
  /** How she flies. */
  pushX: number
  pushY: number
  state: number
  life: number
  air: boolean
  /** Struck by Lightning, but the picture shows nothing of it yet: she only stands. */
  stands?: boolean
}
/** A spell between the order and its end: `at` is where the wave is, if there is one. */
export interface Spell {
  id: number
  seat: number
  spell: number
  /** Cast, on its way, or the wave where it has come down. */
  part: 'cast' | 'shot' | 'wave'
  at: Place
}
export interface Look {
  turn: number
  /** When it came on the screen, or when it became certain. */
  time: number
  /** The turn in which this duel has begun. */
  round: number
  over: boolean
  men: Man[]
  spells: Spell[]
}
/** An order of the player: when the finger did it, and in which turn he and the server had it. */
export interface Given {
  click: number
  spell: number
  shown: number
  got: number
}
/** The picture did not go on from where it was. */
export interface Jump {
  turn: number
  seat: number
  far: number
  during: 'foot' | 'cast' | 'air'
}
export interface View {
  seat: number
  teams: readonly number[]
  shown: Look[]
  /** By turn. The time is when this page knew it. */
  truth: Map<number, Look>
  given: Given[]
  jumps: Jump[]
  /** When the page heard that somebody casts, and in which turn. */
  heard: { seat: number; turn: number; time: number }[]
  /** When the line was good again after a hole. */
  holes: number[]
}
export interface Hit {
  victim: number
  by: number
  turn: number
  /** The picture before it. After a gap in the line that is more than one turn ago. */
  from: number
  /** Where it stands in the list of pictures. */
  at: number
  spell: number
}
/** Something for a story. The higher, the worse. */
export interface Bad {
  turn: number
  weight: number
  what: string
}

export interface Counts {
  /** Milliseconds of duel that he has seen. */
  time: number
  /** His own Blasts and Lightnings, and those at him, which were certain. */
  casts: number
  enemy: number
  /** Certain hits of him at others, and of others at him. */
  hits: number
  struck: number
  /** 1: a Shaman shown dead, and then alive. */
  revived: number
  revivedSelf: number
  /** 2: his hit shown and taken back, shown with another way of flight, and shown a turn or more too late. */
  takenBack: number
  otherWay: number
  hitLate: number
  /** 3: a hit at him in a turn that his screen had shown without it, and how far she was from the truth. */
  unseen: number
  unseenFar: number[]
  /** 4: he saw the cast shorter than anybody reacts, or never. And the time that he had. */
  sudden: number
  warned: number[]
  /** 5: how far the picture has jumped. */
  jumps: { self: boolean; far: number; during: Jump['during'] }[]
  /** 6: own casts that he saw and that never were, and those that were moved to a later turn. */
  cancelled: number
  moved: number
  /** 7: milliseconds from the click. */
  toCast: number[]
  toHit: number[]
  castSure: number[]
  hitSure: number[]
  /** Hard landings of his own after a hit: the answer has not come in time. */
  falls: number
  /** Hard landings of anybody, shown and taken back. */
  softened: number
  /** How far another Shaman is drawn from where she was in truth, by picture. */
  off: number[]
  /** Milliseconds from the picture of the turn in which another Shaman died to the first that shows it. */
  deadLate: number[]
  /** Turns of a cast of an enemy that were over when he saw it, and milliseconds from the news to the picture. */
  missed: number[]
  newsLate: number[]
  /** Milliseconds from any click to its picture, in the seconds after a hole in the line. */
  afterHole: number[]
}

export const nothing = (): Counts => ({
  time: 0,
  casts: 0,
  enemy: 0,
  hits: 0,
  struck: 0,
  revived: 0,
  revivedSelf: 0,
  takenBack: 0,
  otherWay: 0,
  hitLate: 0,
  unseen: 0,
  unseenFar: [],
  sudden: 0,
  warned: [],
  jumps: [],
  cancelled: 0,
  moved: 0,
  toCast: [],
  toHit: [],
  castSure: [],
  hitSure: [],
  falls: 0,
  softened: 0,
  off: [],
  deadLate: [],
  missed: [],
  newsLate: [],
  afterHole: [],
})
export function add(a: Counts, b: Counts): Counts {
  const all = Object.entries(a).map(([key, value]) => {
    const other = b[key as keyof Counts]
    return [key, Array.isArray(value) ? value.concat(other) : value + (other as number)]
  })
  return Object.fromEntries(all) as Counts
}

export const wrap = (way: number) => ((way + 0x8000) & 0xffff) - 0x8000
export const apart = (a: Place, b: Place) => Math.hypot(wrap(a.x - b.x), wrap(a.y - b.y))
export const isDead = ({ there, state }: Man) =>
  !there || state === DIES || state === DROWNS || state === STRUCK

/** What the picture says: Lightning changes nothing on her in its first turns. */
export const looksDead = (man: Man) =>
  isDead(man) && !(man.there && man.state === STRUCK && man.stands)

/** The first turn of each cast. A picture that was corrected can show the same one once more. */
export function castsOf(looks: readonly Look[]) {
  const casts: { seat: number; spell: number; turn: number; from: number; at: number }[] = []
  const known = new Set<string>()
  looks.forEach(({ turn, spells }, at) => {
    for (const { id, seat, spell, part: which } of spells) {
      if (which !== 'cast') continue
      const key = `${id} ${seat} ${spell}`
      const last = casts.findLast(one => one.seat === seat)
      if (!known.has(key) && (!last || turn - last.turn >= AGAIN))
        casts.push({ seat, spell, turn, from: looks[at - 1]?.turn ?? turn, at })
      known.add(key)
    }
    const now = new Set(spells.map(({ id, seat, spell }) => `${id} ${seat} ${spell}`))
    for (const key of known) if (!now.has(key)) known.delete(key)
  })
  return casts
}

/** The first turn of each hit by an enemy's spell, and the hard landings. */
export function hitsOf(looks: readonly Look[], teams: readonly number[]) {
  const hits: Hit[] = []
  const falls: { victim: number; turn: number; from: number }[] = []
  for (let at = 1; at < looks.length; at++) {
    const [before, now] = [looks[at - 1]!, looks[at]!]
    if (before.round !== now.round) continue
    now.men.forEach((man, i) => {
      const old = before.men[i]!
      // Nobody cares for another hit at one who is falling dead
      if (isDead(old) || old.life <= 0) return
      const { seat: victim } = man
      const isEnemy = (one: { seat: number }) => teams[one.seat] !== teams[victim]
      const lost = old.life - (man.there ? man.life : 0)
      const isStruck = man.state === STRUCK || (!man.there && lost > 0 && old.state !== DIES)
      if (old.air && lost >= 400 && !isStruck)
        return void falls.push({ victim, turn: now.turn, from: before.turn })
      if (lost < 40 && !isStruck && !(man.air && !old.air)) return
      const waves = [...now.spells, ...before.spells].filter(
        one => one.part === 'wave' && isEnemy(one) && apart(one.at, old) < REACH * CELL
      )
      const near = waves.toSorted((a, b) => apart(a.at, old) - apart(b.at, old))[0]
      const last = hits.findLast(one => one.victim === victim && one.by === near?.seat)
      if (!near || (last && now.turn - last.turn < AGAIN)) return
      hits.push({ victim, by: near.seat, turn: now.turn, from: before.turn, at, spell: near.spell })
    })
  }
  return { hits, falls }
}

type Seen = { victim: number; turn: number; from: number }
/** What a picture shows can have happened in any turn since the one before. */
const isNear = (seen: Seen, real: { victim: number; turn: number }, turns: number) =>
  seen.victim === real.victim && real.turn > seen.from - turns && real.turn <= seen.turn + turns
const comesFrom = (hit: { turn: number }, cast: { turn: number }) =>
  hit.turn - cast.turn >= SOONEST && hit.turn - cast.turn <= LATEST

/** Degrees between two ways of flight, or 0 if one of them goes nowhere. */
function between(a: Man, b: Man): number {
  if (Math.hypot(a.pushX, a.pushY) < 40 || Math.hypot(b.pushX, b.pushY) < 40) return 0
  const way = Math.atan2(a.pushY, a.pushX) - Math.atan2(b.pushY, b.pushX)
  return Math.abs((((way * 180) / Math.PI + 900) % 360) - 180)
}

const lifeIn = (who: number, look?: Look) => look?.men.find(man => man.seat === who)?.life

export function count(view: View): { counts: Counts; bad: Bad[] } {
  const { seat, teams, given } = view
  const counts = nothing()
  const bad: Bad[] = []
  const truth = [...view.truth.values()].toSorted((a, b) => a.turn - b.turn)
  const last = truth.at(-1)?.turn ?? 0
  // What is not certain at the end cannot be compared
  const shown = view.shown.filter(({ turn }) => turn <= last)
  const isEnemy = (one: number) => teams[one] !== teams[seat]
  const whoIs = (one: number) => (one === seat ? 'he himself' : `player ${one}`)
  const real = { casts: castsOf(truth), ...hitsOf(truth, teams) }
  const seen = { casts: castsOf(shown), ...hitsOf(shown, teams) }
  /** The first picture of this turn, or of the next one that he saw. */
  const pictureOf = (turn: number) => shown.find(look => look.turn >= turn)
  const men = shown[0]?.men.length ?? 0

  counts.time = shown.filter(({ over }) => !over).length * TURN
  counts.casts = real.casts.filter(one => one.seat === seat).length
  counts.enemy = real.casts.filter(one => isEnemy(one.seat)).length
  counts.falls = real.falls.filter(({ victim }) => victim === seat).length

  /** After a gap in the line two hits can look like a landing, or a hit at a dead one like the first. */
  const isRight = (who: number, turn: number) =>
    lifeIn(who, pictureOf(turn)) === lifeIn(who, view.truth.get(turn))
  for (const one of seen.falls) {
    const { victim, turn } = one
    if (isRight(victim, turn) || real.falls.some(other => isNear(one, other, NEAR))) continue
    counts.softened++
    bad.push({ turn, weight: 600, what: `${whoIs(victim)} was shown landing hard, and did not` })
  }

  const isGone = ({ victim, turn }: Hit) => {
    const she = view.truth.get(turn)?.men.find(man => man.seat === victim)
    return !she || isDead(she) || she.life <= 0
  }

  // 1. Dead on the screen, alive in truth, and then alive on the screen
  for (let who = 0; who < men; who++)
    for (let i = 1; i < shown.length; i++) {
      const [from, before] = [shown[i]!, shown[i - 1]!]
      if (!looksDead(from.men[who]!) || looksDead(before.men[who]!)) continue
      const back = shown
        .slice(i)
        .find(look => !looksDead(look.men[who]!) || look.round !== from.round)
      if (!back || back.round !== from.round) continue
      // Dead a turn too early is no mistake, also if a Blast then throws her out of the water
      let dies = false
      for (let turn = from.turn; turn <= back.turn; turn++) {
        const she = view.truth.get(turn)?.men[who]
        if (she && isDead(she)) dies = true
      }
      if (dies) continue
      counts.revived++
      if (from.men[who]!.seat === seat) counts.revivedSelf++
      const turns = back.turn - from.turn
      const what = `${whoIs(from.men[who]!.seat)} was shown dead for ${turns} turns, and then alive`
      bad.push({ turn: from.turn, weight: 1000 + turns, what })
    }

  // How wrong the picture of the others is, and how late it tells of a death
  for (const look of shown) {
    const certain = view.truth.get(look.turn)
    if (!certain || look.over || look.round !== certain.round) continue
    look.men.forEach((man, who) => {
      const she = certain.men[who]!
      if (man.seat !== seat && !isDead(man) && !isDead(she))
        counts.off.push(Math.round(apart(man, she)))
    })
  }
  for (let who = 0; who < men; who++)
    for (let i = 1; i < truth.length; i++) {
      const [now, before] = [truth[i]!, truth[i - 1]!]
      if (now.men[who]!.seat === seat || now.round !== before.round) continue
      if (!looksDead(now.men[who]!) || looksDead(before.men[who]!)) continue
      const due = pictureOf(now.turn)
      const seenDead = shown.find(
        look => look.turn > now.turn - NEAR && look.round === now.round && looksDead(look.men[who]!)
      )
      if (due && seenDead) counts.deadLate.push(seenDead.time - due.time)
    }

  // 2. Hits of his own
  const mine = (one: Hit) => one.by === seat
  counts.hits = real.hits.filter(mine).length
  for (const one of seen.hits.filter(mine)) {
    const same = real.hits.find(other => other.by === seat && isNear(one, other, NEAR))
    if (!same && isRight(one.victim, one.turn)) continue
    // She is dead already, and he will see that
    if (!same && isGone(one)) continue
    if (!same) {
      counts.takenBack++
      const what = `his hit at player ${one.victim} was shown and taken back`
      bad.push({ turn: one.turn, weight: 800, what })
      continue
    }
    if (same.turn <= one.from) counts.hitLate++
    // The first two pictures of her flight. Later ones are nearer to the truth
    const index = shown[one.at]!.men.findIndex(man => man.seat === one.victim)
    const wrong = shown.slice(one.at, one.at + 2).map(({ turn, men: people }) => {
      const certain = view.truth.get(turn)?.men[index]
      return certain ? between(people[index]!, certain) : 0
    })
    const degrees = Math.max(...wrong)
    if (degrees <= 30) continue
    counts.otherWay++
    const what = `player ${one.victim} was shown flying ${Math.round(degrees)} degrees wrong`
    bad.push({ turn: one.turn, weight: 300 + degrees, what })
  }

  // 3 and 4. Hits at him
  for (const one of real.hits) {
    if (one.victim !== seat) continue
    counts.struck++
    const picture = pictureOf(one.turn)
    const known = seen.hits
      .filter(other => other.by === one.by && isNear(other, one, AGAIN))
      .toSorted((a, b) => Math.abs(a.turn - one.turn) - Math.abs(b.turn - one.turn))[0]
    if (!picture || (picture.round !== truth[one.at]!.round && !known)) continue
    const index = picture.men.findIndex(man => man.seat === seat)
    const [she, really] = [picture.men[index]!, view.truth.get(picture.turn)!.men[index]!]
    const far = apart(she, really)
    // After a gap the wave can be over, but not what it has done. A guess keeps a dying Shaman at a life of 1
    const isShown =
      (known && known.turn <= picture.turn) ||
      (!far && (she.life === really.life || (she.life === 1 && really.life <= 0)))
    if (!isShown) {
      counts.unseen++
      counts.unseenFar.push(far)
      const what = `he was hit in a turn that his screen had shown without it, ${Math.round(far)} units from there`
      bad.push({ turn: one.turn, weight: 900 + far / 100, what })
    }
    const cast = real.casts.findLast(other => other.seat === one.by && comesFrom(one, other))
    const felt = known ? shown[known.at]! : (shown.find(look => look.turn > one.turn) ?? picture)
    if (!cast) continue
    const first = shown.find(
      look =>
        look.turn >= cast.turn &&
        (look.men.some(man => man.seat === one.by && man.state === CASTS) ||
          look.spells.some(spell => spell.seat === one.by))
    )
    const time = first ? Math.max(0, felt.time - first.time) : 0
    counts.warned.push(time)
    if (time >= REACTION) continue
    counts.sudden++
    const what = `he saw the cast ${Math.round(time)} ms before it hit him`
    bad.push({ turn: one.turn, weight: 700 - time, what })
  }

  for (const cast of real.casts) {
    if (!isEnemy(cast.seat)) continue
    const first = shown.find(
      look =>
        look.turn >= cast.turn &&
        look.men.some(man => man.seat === cast.seat && man.state === CASTS)
    )
    const news = view.heard.find(one => one.seat === cast.seat && one.turn === cast.turn)
    if (!first || first.turn > cast.turn + SOONEST) continue
    counts.missed.push(first.turn - cast.turn)
    if (news) counts.newsLate.push(Math.max(0, first.time + SCREEN - news.time))
  }

  for (const { click, shown: turn } of given) {
    const picture = turn && shown.find(look => look.turn >= turn)
    if (picture && view.holes.some(end => click >= end && click < end + AFTER_HOLE))
      counts.afterHole.push(picture.time + SCREEN - click)
  }

  // 5
  for (const { turn, seat: who, far, during } of view.jumps) {
    counts.jumps.push({ self: who === seat, far, during })
    const what = `${whoIs(who)} jumped by ${Math.round(far)} units (${during})`
    bad.push({ turn, weight: Math.min(290, far / 10) + (who === seat ? 100 : 0), what })
  }

  // 6 and 7. His own casts
  for (const one of seen.casts) {
    if (one.seat !== seat) continue
    const isReal = real.casts.some(
      ({ seat: who, spell, turn }) =>
        who === seat && spell === one.spell && turn > one.from - AGAIN && turn < one.turn + AGAIN
    )
    if (isReal) continue
    counts.cancelled++
    bad.push({ turn: one.turn, weight: 850, what: 'his cast was shown and never was' })
  }
  for (const one of real.casts) {
    if (one.seat !== seat) continue
    const order = given.findLast(other => other.spell === one.spell && other.got === one.turn)
    const cast =
      order &&
      seen.casts.find(({ at, seat: who, turn }) => {
        if (who !== seat || Math.abs(turn - one.turn) >= AGAIN) return false
        return shown[at]!.time >= order.click
      })
    if (!cast) continue
    if (order.shown && order.shown !== order.got) counts.moved++
    const since = (time: number) => time + SCREEN - order.click
    counts.toCast.push(since(shown[cast.at]!.time))
    counts.castSure.push(since(view.truth.get(one.turn)!.time))
    const isMine = (hit: Hit) => hit.by === seat && comesFrom(hit, one)
    const [hit, sure] = [seen.hits.find(isMine), real.hits.find(isMine)]
    if (hit && sure) {
      counts.toHit.push(since(shown[hit.at]!.time))
      counts.hitSure.push(since(view.truth.get(sure.turn)!.time))
    }
  }
  return { counts, bad: bad.toSorted((a, b) => b.weight - a.weight) }
}

/** The value below which this part of all lies. */
export function part(all: number[], share: number): number {
  const sorted = all.toSorted((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0
}
const NAMES: Record<number, string> = { [BLAST]: 'Blast', [LIGHTNING]: 'Lightning', 0: 'walk' }
const nameOf = (spell: number) => NAMES[spell] ?? `spell ${spell}`
const without = (all: string[], others: string[]) => all.filter(one => !others.includes(one))

/** Turn by turn around something bad: what was true, and where the picture of a player was another one. */
export function story(views: readonly View[], { turn, what }: Bad, teller: number): string {
  const truth = views[0]!.truth
  const lines = [`Turn ${turn}, from the view of player ${teller}: ${what}.`]
  const origin = truth.get(truth.get(turn)!.round)?.men[0] ?? { x: 0, y: 0 }
  const tellMan = (man: Man) => {
    if (!man.there) return `P${man.seat} is gone`
    const { seat, state, air, pushX, pushY, life } = man
    const place = `${wrap(man.x - origin.x)},${wrap(man.y - origin.y)}`
    const dead = { [DIES]: 'DIES', [DROWNS]: 'DROWNS', [STRUCK]: 'STRUCK' }[state]
    const doing = dead ?? (air ? `flies ${pushX},${pushY}` : state === CASTS ? 'casts' : 'walks')
    return `P${seat} at ${place} ${doing}, life ${life}`
  }
  const spellsOf = ({ spells }: Look) =>
    spells.map(({ seat, spell, part: which }) => `P${seat}'s ${nameOf(spell)} (${which})`)
  let quiet = 0
  for (let now = turn - 13; now <= turn + 8; now++) {
    const certain = truth.get(now)
    if (!certain) continue
    const [men, spells] = [certain.men.map(tellMan), spellsOf(certain)]
    const orders = views.flatMap(({ seat, given }) =>
      given
        .filter(one => one.got === now)
        .map(({ spell, shown }) => {
          const moved = shown && shown !== now ? ` (he saw it in turn ${shown - turn})` : ''
          return `P${seat} ${nameOf(spell)}${moved}`
        })
    )
    const wrong = views.flatMap(view => {
      const picture = view.shown.find(look => look.turn === now)
      if (!picture) return [`    P${view.seat} saw no picture of this turn`]
      const seen = spellsOf(picture)
      const differs = [
        ...without(picture.men.map(tellMan), men),
        ...without(seen, spells).map(one => `${one} that is not there`),
        ...without(spells, seen).map(one => `not ${one}`),
      ]
      const early = Math.round(view.truth.get(now)!.time - picture.time)
      if (!differs.length) return []
      return [`    P${view.seat} saw ${differs.join('; ')}. ${early} ms later it was certain`]
    })
    if (!orders.length && !wrong.length && now !== turn) {
      quiet++
      continue
    }
    if (quiet) lines.push(`  (${quiet} turns in which all saw the truth)`)
    quiet = 0
    lines.push(
      `${now > turn ? '+' : ''}${now - turn}: ${[...men, ...spells].join('; ')}`,
      ...(orders.length ? [`    orders: ${[...new Set(orders)].join(', ')}`] : []),
      ...wrong
    )
  }
  return lines.join('\n')
}
