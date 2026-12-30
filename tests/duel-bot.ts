/**
 * A player of Shaman duels. He knows only what his own screen has shown him (`Eyes`), later by the time that eyes
 * and hands need, and his finger is not exact. He walks, keeps his distance, blasts, answers a Blast with a cast,
 * leaves the place where he has cast, and pushes the other one into the water or down a hill.
 *
 * The answer: a cast that begins in the turn of the push stops the flight, and there is no hard landing. From the
 * push until she has landed the engine takes no click for a cast. So he has to click just before the push, and he
 * knows that moment from the shot that comes at him.
 */
import type { Pointed } from '../bridge/input.ts'
import {
  apart,
  BLAST,
  CASTS,
  isDead,
  LIGHTNING,
  type Man,
  type Place,
  type Spell,
  TURN,
  wrap,
} from './duel-count.ts'

/** All in milliseconds, or in units of the map. Two numbers are the middle and the spread. */
export interface Skill {
  /** From one click to the next. */
  pause: [number, number]
  /** From a picture to the click that answers it. */
  reacts: [number, number]
  /** When he answers a Blast, after the picture in which she would begin to fly. */
  answers: [number, number]
  /** From one click to the next while a cast is not possible yet. */
  repeats: [number, number]
  /** How far the pointer is off, on somebody and on the ground. */
  onHer: number
  onGround: number
  /** From a cast to the click that walks on, and how often he forgets it. */
  leaves: [number, number]
  forgets: number
  /** How often he plans: keeps the last Blast for an answer, looks for water and edges, turns before a hit. */
  plans: number
}
/**
 * Reaction and answers are guesses from what players write. The spread of a trained answer is 35 and 100 ms. Its
 * middle is that of the last turn before the push, as he sees it: whoever trains finds the moment that works.
 */
export const SKILLS = {
  middling: {
    pause: [400, 120],
    reacts: [270, 40],
    answers: [-70, 100],
    repeats: [250, 60],
    onHer: 130,
    onGround: 250,
    leaves: [350, 100],
    forgets: 0.3,
    plans: 0.4,
  },
  top: {
    pause: [170, 50],
    reacts: [205, 20],
    answers: [-70, 35],
    repeats: [100, 20],
    onHer: 90,
    onGround: 90,
    leaves: [120, 25],
    forgets: 0.03,
    plans: 0.9,
  },
} satisfies Record<string, Skill>
export type SkillName = keyof typeof SKILLS

/** What the screen has shown at a time. Her own Shaman is `men[me]`. */
export interface Picture {
  round: number
  over: boolean
  men: Man[]
  /** What flies through the air, and who has cast it. */
  shots: Spell[]
}
export interface Eyes {
  readonly me: number
  readonly teams: readonly number[]
  at(time: number): Picture | undefined
  /** What the control panel and the ring around her say now. */
  shots(spell: number): number
  /** Whether the game takes a click for a cast now. If not, nothing happens, and he sees that. */
  mayCast(): boolean
  range(spell: number): number
  /** The ground, as everybody sees it: how high, and 0 is water. */
  height(place: Place): number
  /** Own people beside her. */
  army(): number[]
}
/** What a click means. `on` is somebody under the pointer. `does`: the mouse itself, where the engine reads it. */
export type Deed =
  | { spell: number; at: Place; on?: number }
  | { walk: Place }
  | { army: number[]; attack: number }
  | { does: () => void }
export interface Click {
  time: number
  deed: Deed
}
/** Whoever plays: asked in each picture of the screen. */
export interface Hand {
  /** Where the pointer is, if not somewhere on the screen. */
  points?: Pointed
  play(now: number): Click | undefined
}

/** Milliseconds that the eye needs to follow somebody who moves. The hand counts that in. */
const FOLLOWS = 100
/** So near is under the pointer. */
const BODY = 250
/** Units of a flight after a Blast on somebody who walks. */
const FLIGHT = 3700
/** The shortest time from one cast to the next. */
const COOLDOWN = 1000
/** Units that a Blast flies in a turn, and turns from its first picture to the push, if it is nearer than that. */
const [SPEED, LEAST] = [1000, 3]
/** Farther from the ground than this, she flies. */
const HIGH = 16

export class DuelBot implements Hand {
  private readonly eyes: Eyes
  private readonly skill: Skill
  private readonly chance: () => number
  private readonly middle: Place
  private readonly wars: 'blast' | 'light' | 'army'
  private next = 0
  private round = -1
  /** A cast that he has just clicked. */
  private cast = -COOLDOWN
  private leaves = 0
  private answer = 0
  private turnsAway = 0
  /** Between these times he does not cast, because he wants to answer. */
  private holds: [from: number, to: number] = [0, 0]
  /** He lets her begin, once in each round of casts. */
  private isPatient = false
  private flew = false
  /** Shots that he has seen. */
  private readonly saw = new Set<number>()
  /** To which side he walks around the other one. */
  private side = 1
  private readonly before = new Map<number, Man>()

  constructor(
    eyes: Eyes,
    skill: Skill,
    middle: Place,
    wars: DuelBot['wars'],
    chance: () => number
  ) {
    this.eyes = eyes
    this.skill = skill
    this.middle = middle
    this.wars = wars
    this.chance = chance
  }

  /** Around the middle, as errors are. */
  private about([middle, spread]: readonly [number, number]): number {
    const { chance } = this
    const wide = Math.sqrt(-2 * Math.log(1 - chance())) * Math.cos(2 * Math.PI * chance())
    return middle + spread * wide
  }

  /** What he does until `now`. The page asks him in each picture. */
  play(now: number): Click | undefined {
    this.look(now)
    const picture = this.eyes.at(now)
    if (!picture || picture.over) return
    // He is asked in each picture, so a click is never older than the last one
    const since = (due: number) => Math.max(due, now - 1000 / 60)
    const me = this.own(picture)
    if (!me || isDead(me)) return
    if (this.answer && now >= this.answer) {
      const time = since(this.answer)
      this.answer = 0
      return this.click(time, this.answers(time))
    }
    // He waits until she has landed. While she rolls on, clicks work again
    if (this.flies(me)) return
    if (this.turnsAway && now >= this.turnsAway) {
      const time = since(this.turnsAway)
      this.turnsAway = 0
      return this.click(time, this.dodges(time))
    }
    if (this.leaves && now >= this.leaves) {
      const time = since(this.leaves)
      this.leaves = 0
      return this.click(time, this.walks(time))
    }
    // He keeps his cast for the answer
    if (now < this.next || this.answer) return
    const time = since(this.next)
    // While she casts, a click for a walk only ends the pose. He leaves with the click that he has planned
    if (now - this.cast < 700) return void (this.next = now + 50)
    return this.click(time, this.fights(time))
  }

  private click(time: number, deed: Deed | undefined): Click | undefined {
    this.next = time + Math.max(70, this.about(this.skill.pause))
    if (!deed) return
    if ('spell' in deed) {
      // Nothing happens, and he sees that
      if (!this.eyes.mayCast()) {
        this.next = time + Math.max(50, this.about(this.skill.repeats))
        return { time, deed }
      }
      this.cast = time
      const forgets = this.chance() < this.skill.forgets
      this.isPatient = this.chance() < this.skill.plans / 2
      this.leaves = forgets ? 0 : time + Math.max(60, this.about(this.skill.leaves))
    }
    return { time, deed }
  }

  private own(picture: Picture): Man | undefined {
    return picture.men.find(({ seat }) => seat === this.eyes.me)
  }
  private flies(me: Man): boolean {
    return me.air && me.height > this.eyes.height(me) + HIGH
  }

  /** What has just come into view, and what he will do about it. */
  private look(now: number): void {
    const { eyes, skill } = this
    const picture = eyes.at(now)
    if (!picture) return
    if (picture.round !== this.round) {
      this.round = picture.round
      this.next = now + Math.max(120, this.about(skill.reacts))
      this.cast = now - COOLDOWN
      this.leaves = this.answer = this.turnsAway = 0
      this.holds = [0, 0]
      this.isPatient = this.chance() < skill.plans / 2
      this.saw.clear()
      this.before.clear()
      this.flew = false
      this.side = this.chance() < 0.5 ? 1 : -1
      return
    }
    const me = this.own(picture)
    if (!me) return
    for (const foe of this.foes(picture)) {
      const old = this.before.get(foe.seat)
      this.before.set(foe.seat, foe)
      if (foe.state !== CASTS || old?.state === CASTS) continue
      if (this.wars !== 'light' && this.chance() < skill.plans)
        this.holds = [now + Math.max(150, this.about(skill.reacts)), now + 1000]
      if (apart(foe, me) < 6000 && this.chance() < skill.plans)
        this.turnsAway = now + Math.max(150, this.about(skill.reacts))
    }
    for (const { id, seat, spell, at } of picture.shots) {
      if (spell !== BLAST || this.saw.has(id) || eyes.teams[seat] === eyes.teams[eyes.me]) continue
      this.saw.add(id)
      const mates = picture.men.filter(man => eyes.teams[man.seat] === eyes.teams[eyes.me])
      const far = apart(at, me)
      if (this.flies(me) || mates.some(man => apart(at, man) < far)) continue
      const push = now + (LEAST + Math.floor(far / SPEED)) * TURN
      this.answer = Math.max(
        push + this.about(skill.answers),
        now + Math.max(150, this.about(skill.reacts))
      )
    }
    const flies = this.flies(me)
    // He has seen the ground come nearer
    if (this.flew && !flies) this.next = now + Math.max(30, this.about([60, skill.answers[1]]))
    this.flew = flies
  }

  private foes({ men }: Picture): Man[] {
    const { me, teams } = this.eyes
    return men.filter(man => teams[man.seat] !== teams[me] && !isDead(man))
  }

  /** The nearest enemy: where the hand expects him, `ahead` ms later, and how he moves in a second. */
  private foe(time: number, ahead = 0) {
    const { eyes } = this
    const [late, later] = [eyes.at(time - FOLLOWS), eyes.at(time - FOLLOWS - 120)]
    const me = late && this.own(late)
    if (!me) return
    const man = this.foes(late).toSorted((a, b) => apart(a, me) - apart(b, me))[0]
    if (!man) return
    const old = later?.round === late.round && later.men.find(({ seat }) => seat === man.seat)
    const way = old
      ? { x: wrap(man.x - old.x) / 0.12, y: wrap(man.y - old.y) / 0.12 }
      : { x: 0, y: 0 }
    const seconds = (FOLLOWS + ahead) / 1000
    const at = { x: man.x + way.x * seconds, y: man.y + way.y * seconds }
    return { man, way, at, me, far: apart(at, me) }
  }

  /** The pointer goes there, and hits somebody or the ground. */
  private aim(time: number, spell: number, at: Place, onSomebody: boolean): Deed {
    const { chance, eyes, skill } = this
    const error = onSomebody ? skill.onHer : skill.onGround
    const angle = 2 * Math.PI * chance()
    const off = error * Math.sqrt(-2 * Math.log(1 - chance()))
    const point = round({ x: at.x + off * Math.cos(angle), y: at.y + off * Math.sin(angle) })
    const now = eyes.at(time)
    const under = now && this.foes(now).find(man => apart(man, point) < BODY)
    return { spell, at: under ?? point, ...(under && { on: under.seat }) }
  }

  private answers(time: number): Deed | undefined {
    const { eyes } = this
    if (!eyes.shots(BLAST)) return
    const foe = this.foe(time)
    if (foe && foe.far < eyes.range(BLAST) * 0.97) return this.aim(time, BLAST, foe.at, true)
    // Any cast stops the flight
    const me = this.own(eyes.at(time)!)!
    const way = foe ? { x: wrap(foe.at.x - me.x), y: wrap(foe.at.y - me.y) } : { x: 1, y: 0 }
    return this.aim(time, BLAST, along(me, way, 1500), false)
  }

  /** A cast is on its way. A Blast throws her on where she walks, and Lightning strikes the cell where she is. */
  private dodges(time: number): Deed | undefined {
    const foe = this.foe(time)
    if (!foe) return
    const { me, at } = foe
    const away = { x: wrap(me.x - at.x), y: wrap(me.y - at.y) }
    const across = { x: -away.y * this.side, y: away.x * this.side }
    const home = { x: wrap(this.middle.x - me.x), y: wrap(this.middle.y - me.y) }
    const ways = [across, { x: -across.x, y: -across.y }, home, away]
    return { walk: this.safest(me, ways, this.wars === 'light' ? 900 : FLIGHT) }
  }

  /** The first of these ways where a flight does not end in the water or far below. */
  private safest(from: Place, ways: Place[], far: number): Place {
    const risk = (way: Place) => {
      const goal = along(from, way, far)
      return this.drop(from, goal) + (apart(goal, this.middle) > 6500 ? 0.5 : 0)
    }
    const way = ways.map(one => ({ one, risk: risk(one) })).toSorted((a, b) => a.risk - b.risk)[0]!
    const [near, step] = [along(from, way.one, 1300), along(from, way.one, 600)]
    return this.eyes.height(near) ? near : this.eyes.height(step) ? step : round(this.middle)
  }

  /** 2 for the water, 1 for a deep fall. */
  private drop(from: Place, to: Place): number {
    const [high, low] = [this.eyes.height(from), this.eyes.height(to)]
    return !low ? 2 : high - low > 250 ? 1 : 0
  }

  private fights(time: number): Deed | undefined {
    const { chance, eyes, skill, wars } = this
    const foe = this.foe(time)
    if (!foe) return
    const { me, man, way, far, at } = foe
    const now = this.own(eyes.at(time)!)!
    // She rolls to the water, and any cast stops her
    if (now.air && this.drop(now, along(now, { x: now.pushX, y: now.pushY }, 500)) === 2)
      return this.answers(time)
    const isHolding = time > this.holds[0] && time < this.holds[1]
    const isReady =
      !isHolding && time - this.cast > COOLDOWN + this.about([20, skill.answers[1] / 3])
    if (wars === 'army' && chance() < 0.25) {
      const army = eyes.army()
      if (army.length) return { army: army.slice(0, 4), attack: man.seat }
    }
    if (isReady) {
      const [blasts, bolts] = [eyes.shots(BLAST), eyes.shots(LIGHTNING)]
      const moves = Math.hypot(way.x, way.y) > 200
      if (bolts && far < eyes.range(LIGHTNING) * 0.97 && !man.air && far > 1200) {
        // On her, or where she will be when it strikes, 8 to 10 turns later
        const leads = moves && chance() < skill.plans * 0.6
        const later = leads ? this.foe(time, 670 + far / 17) : foe
        if (later) return this.aim(time, LIGHTNING, later.at, !leads)
      }
      // The last one is for an answer, if he thinks of it
      const keeps = blasts === 1 && !man.air && chance() < skill.plans
      if (blasts && !keeps && far < eyes.range(BLAST) * 0.97) {
        if (this.isPatient && !man.air) {
          // He walks on and waits for her cast, but not for long
          this.isPatient = false
          this.holds = [0, time + this.about([500, 150])]
          return this.walks(time)
        }
        const push = chance() < skill.plans ? this.worst(foe.at) : undefined
        const walks = moves && this.drop(at, along(at, way, FLIGHT))
        // She flies on where she walks. If that harms her less, he hits the ground on the other side of her
        if (push && (!moves || !walks)) return this.aim(time, BLAST, along(at, push, -300), false)
        return this.aim(time, BLAST, at, true)
      }
    }
    // Nearer when he can cast, and out of her range when he cannot
    const range = eyes.range(wars === 'light' && eyes.shots(LIGHTNING) ? LIGHTNING : BLAST)
    const wish = isReady && eyes.shots(wars === 'light' ? LIGHTNING : BLAST) ? 0.8 : 1.15
    if (chance() < 0.25) this.side = -this.side
    const toHer = { x: wrap(at.x - me.x), y: wrap(at.y - me.y) }
    const across = { x: -toHer.y * this.side, y: toHer.x * this.side }
    const share = Math.min(1, Math.max(-1, (far - wish * range) / 700))
    const mix = (side: number) => ({
      x: toHer.x * share + across.x * side,
      y: toHer.y * share + across.y * side,
    })
    return { walk: this.safest(me, [mix(0.8), mix(-0.8), mix(0), toHer], 1300) }
  }

  /** The way to the nearest water or edge behind her. */
  private worst(from: Place): Place | undefined {
    let best: { way: Place; far: number } | undefined
    for (let angle = 0; angle < 2 * Math.PI; angle += Math.PI / 4) {
      const way = { x: Math.cos(angle), y: Math.sin(angle) }
      for (const far of [800, 1600, 2600, 3500])
        if (this.drop(from, along(from, way, far)) && (!best || far < best.far)) best = { way, far }
    }
    return best?.way
  }

  /** On, away from where he has cast. */
  private walks(time: number): Deed | undefined {
    const foe = this.foe(time)
    if (!foe) return
    const { me, at } = foe
    const away = { x: wrap(me.x - at.x), y: wrap(me.y - at.y) }
    const across = { x: -away.y * this.side, y: away.x * this.side }
    return { walk: this.safest(me, [across, { x: -across.x, y: -across.y }, away], 1300) }
  }
}

const round = ({ x, y }: Place): Place => ({ x: Math.round(x) & 0xffff, y: Math.round(y) & 0xffff })
/** So many units from here in this direction. */
function along(from: Place, way: Place, far: number): Place {
  const length = Math.hypot(way.x, way.y) || 1
  return round({ x: from.x + (way.x / length) * far, y: from.y + (way.y / length) * far })
}
