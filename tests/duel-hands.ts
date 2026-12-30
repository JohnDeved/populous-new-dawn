/**
 * Players who do one thing again and again, to measure what it feels like over a line (duels.ts hands):
 * whether two quick clicks send the right one, and in which moment a click saves a Shaman from the fall.
 */
import type { Game } from '../bridge/game.ts'
import { MOUSE, type Pointed } from '../bridge/input.ts'
import type { Match } from '../bridge/match.ts'
import type { Records } from '../bridge/names.ts'
import type { Click, Eyes, Hand } from './duel-bot.ts'
import {
  apart,
  BLAST,
  CASTS,
  hitsOf,
  type Place,
  SCREEN,
  TURN,
  type View,
  wrap,
} from './duel-count.ts'
import { chances, type DuelPlan, MIDDLE, playDuels } from './duel-play.ts'

const [PERSON, FIREWARRIOR, SEND] = [1, 6, 0x57]
/** Milliseconds from one try to the next, and that the finger is down. */
const [EACH, DOWN] = [1500, 30]
/** Bit of `selection_flags`. */
const CHOSEN = 0x80

/** Chooses one Firewarrior after the other with the mouse, and sends him away `gap` milliseconds later. */
export class Chooser implements Hand {
  points?: Pointed
  readonly tries: { sent: boolean; went: boolean }[] = []
  private readonly game: Game
  private readonly gap: number
  private readonly army: () => number[]
  private who: Records['person'] | undefined
  private from: Place = { x: 0, y: 0 }
  private began = 0
  private step = 0
  private sent = 0

  constructor(match: Match, eyes: Eyes, gap: number) {
    this.game = match['game']
    this.gap = gap
    this.army = () => eyes.army()
    const tells = match['tells']
    const { send } = tells
    tells.send = bytes => {
      if (bytes.length === 15 && bytes[12] === SEND) this.sent++
      send(bytes)
    }
  }

  play(time: number): Click | undefined {
    const { gap, who } = this
    if (time > this.began + EACH) {
      // He walks in truth too, or his page would have put him back by now
      if (this.step === 4 && who!.life > 0 && who!.class === PERSON)
        this.tries.push({ sent: this.sent === 1, went: apart(who!, this.from) > 200 })
      this.start(time)
    }
    if (!this.who) return
    const due = [0, DOWN, gap, gap + DOWN][this.step]
    if (due === undefined || time < this.began + due) return
    const ground = { x: this.who.x, y: this.who.y }
    if (this.step === 0) this.points = { ...this.points!, ground, person: this.who.id }
    if (this.step === 2) {
      ground.x = (ground.x + (this.tries.length % 2 ? 1500 : -1500)) & 0xffff
      this.points = { screen: this.points!.screen, ground }
    }
    const isDown = this.step++ % 2 === 0
    return { time, deed: { does: () => this.game.mouse(MOUSE.left, isDown) } }
  }

  private start(time: number): void {
    const { game } = this
    const all = this.army().map(id => game.view('person', game.state.objects + 179 * id))
    const free = all.filter(one => one.model === FIREWARRIOR && !(one.selection_flags & CHOSEN))
    this.who = free[this.tries.length % (free.length || 1)]
    this.points = { screen: { x: 300, y: 200 } }
    this.began = time
    this.step = this.sent = 0
    if (this.who) this.from = { x: this.who.x, y: this.who.y }
  }
}

/** Blasts the other one each few seconds, when she stands or walks. */
class Attacker implements Hand {
  private readonly eyes: Eyes
  private cast = 0
  private walk = 0
  private flew = 0
  constructor(eyes: Eyes) {
    this.eyes = eyes
  }
  play(time: number): Click | undefined {
    const picture = this.eyes.at(time)
    const [me, foe] = picture?.men ?? []
    if (!me?.there || !foe?.there || picture!.over) return
    if (foe.air) this.flew = time
    const far = apart(me, foe)
    if (time > this.cast + 3600 && time > this.flew + 700 && far < 2500 && this.eyes.mayCast()) {
      this.cast = time
      return { time, deed: { spell: BLAST, at: foe, on: 1 } }
    }
    if (far < 2000 || time < this.walk + 400 || time < this.cast + 900) return
    this.walk = time
    return { time, deed: { walk: foe } }
  }
}

/** Walks, and answers each Blast with one cast, somewhere around the moment of the push. */
class Victim implements Hand {
  readonly clicks: number[] = []
  private readonly eyes: Eyes
  private readonly chance: () => number
  private readonly saw = new Set<number>()
  private due = 0
  private walk = 0
  constructor(eyes: Eyes, chance: () => number) {
    this.eyes = eyes
    this.chance = chance
  }
  play(time: number): Click | undefined {
    const { chance, clicks, saw } = this
    const picture = this.eyes.at(time)
    const [foe, me] = picture?.men ?? []
    if (!me?.there || !foe?.there || picture!.over) return
    for (const { at, id, seat } of picture!.shots) {
      if (seat || saw.has(id)) continue
      saw.add(id)
      this.due = time + (3 + Math.floor(apart(at, me) / 1000)) * TURN - 320 + chance() * 520
    }
    if (this.due && time >= this.due) {
      this.due = 0
      clicks.push(time)
      return { time, deed: { spell: BLAST, at: { x: (me.x + 1200) & 0xffff, y: me.y } } }
    }
    const isBusy = me.air || this.due || foe.state === CASTS || picture!.shots.length
    if (isBusy || time < this.walk + 3200) return
    this.walk = time
    // Back to the middle if she is far away
    const [dx, dy] = [wrap(MIDDLE.x - me.x), wrap(MIDDLE.y - me.y)]
    const way = Math.hypot(dx, dy) > 3500 ? Math.atan2(dy, dx) : chance() * 2 * Math.PI
    const walk = {
      x: Math.round(me.x + 4500 * Math.cos(way)) & 0xffff,
      y: Math.round(me.y + 4500 * Math.sin(way)) & 0xffff,
    }
    return { time, deed: { walk } }
  }
}

export type HandTask = Pick<DuelPlan, 'mode' | 'seconds' | 'seed'> &
  ({ what: 'choose'; ping: number; gap: number } | { what: 'answer'; ping: number })
/** What came out: for each try whether it was good, and for an answer the click, seen from the picture of the push. */
export type HandResult = { good: boolean; at: number }[]

export async function playHands(task: HandTask): Promise<HandResult> {
  const { mode, seconds, seed } = task
  const both = { name: 'hands', mode, seconds, seed, skills: ['top'] } satisfies Partial<DuelPlan>
  if (task.what === 'choose') {
    const hands: Chooser[] = []
    await playDuels(
      { ...both, scene: 'army', pings: [task.ping, task.ping] },
      ({ match, eyes }) => {
        const hand = new Chooser(match, eyes, task.gap)
        hands.push(hand)
        return hand
      }
    )
    return hands.flatMap(({ tries }) => tries.map(one => ({ good: one.sent && one.went, at: 0 })))
  }
  let clicks: number[] = []
  let view: View | undefined
  await playDuels(
    { ...both, scene: 'field', pings: [30, task.ping] },
    ({ seat, match, eyes }) => {
      heals(match['game'])
      if (!seat) return new Attacker(eyes)
      const hand = new Victim(eyes, chances(seed))
      ;({ clicks } = hand)
      return hand
    },
    views => (view = views[1])
  )
  const truth = [...view!.truth.values()]
  const { hits, falls } = hitsOf(truth, [0, 1])
  return hits.flatMap(({ turn, victim }) => {
    const picture = view!.shown.find(look => look.turn >= turn)
    const flies = truth.some(look => look.turn >= turn && look.turn < turn + 3 && look.men[1]!.air)
    if (victim !== 1 || !picture || !flies || !view!.truth.has(turn + 32)) return []
    const seen = picture.time + SCREEN
    const click = clicks.find(one => one > seen - 700 && one < seen + 500)
    if (click === undefined) return []
    const fell = falls.some(one => one.victim === 1 && one.turn > turn && one.turn < turn + 32)
    return [{ good: !fell, at: Math.round(click - seen) }]
  })
}
/** Nobody dies, and there are always Blasts. */
function heals(game: Game): void {
  game.mod('duels').hook('process_tribes', {
    before() {
      for (const seat of [0, 1]) {
        const { shaman } = game.tribe(seat)
        const she = shaman ? game.view('person', shaman) : undefined
        if (she && she.life > 0 && she.state !== 3) she.life = 1900
        game.engine.call('set_spell_stock', seat, BLAST, 4)
      }
    },
  })
}
