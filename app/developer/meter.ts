import { alike } from './rhythm.ts'

/** Pictures that are remembered. At 240 per second these are 17 seconds. */
export const PICTURES = 4096
/** Sections of the work, and how deep they can lie in each other. */
const [SECTIONS, DEPTH] = [48, 16]
/** Passes of the card with a name of their own. More of them count as the last one. */
const PASSES = 64
/** Seconds after which an even rhythm counts as steady. */
const STEADY = 5

/** What was due in a picture. */
export const [NOTHING, TICK, TURN] = [0, 1, 2]

/** Milliseconds of a section, over several pictures. */
export interface Share {
  name: string
  average: number
  worst: number
}

/** Something that the card draws at once. All per picture, also over those that do without it. */
export interface Pass {
  name: string
  /** In this part of the pictures it is drawn. */
  share: number
  /** Milliseconds of the card, if they are known, and of the processor to hand it over. */
  card?: number
  processor: number
}

export interface Summary {
  pictures: number
  perSecond: number
  /** Milliseconds between pictures. Only one in a hundred is longer than `hundredth`. */
  middle: number
  hundredth: number
  worst: number
  /** The middle, if most pictures took as long for some seconds, otherwise 0. */
  steady: number
  /** Pictures that the screen could have shown besides. */
  missed: number
  /** Work of the processor: all of it, and by section. The rest comes last. */
  work: Share
  sections: Share[]
  /** Time of the graphics card, if it is known. */
  card?: Share
}

/**
 * Notes how long pictures take, and what in them. Fixed tables, so that it leaves no garbage.
 *
 * Browsers cut their clocks, some to whole milliseconds. Sections are cut at both ends alike, so
 * averages over many pictures are right. A single value is only as good as the clock.
 */
export class Meter {
  /** Pictures since the start. The table keeps the newest, number n at n % PICTURES. */
  count = 0
  readonly time = new Float64Array(PICTURES)
  /** Time from this picture to the next, 0 if it is unknown. */
  readonly gap = new Float32Array(PICTURES)
  readonly due = new Uint8Array(PICTURES)
  /** Time of the card, below 0 as long as it is unknown. */
  readonly card = new Float32Array(PICTURES)
  /** Milliseconds between two changes of the screen, 0 as long as it is unknown. See `Rhythm`. */
  screen = 0
  readonly names: string[] = []
  /** Bytes that went to the card, as far as the browser lets us count. */
  readonly sent = new Float64Array(PICTURES)
  readonly passNames: string[] = []
  readonly work = new Float32Array(PICTURES)
  private readonly parts = new Float32Array(PICTURES * SECTIONS)
  /** Of each pass. The second is below 0 where it was not drawn. */
  private readonly drawn = new Float32Array(PICTURES * PASSES)
  private readonly handed = new Float32Array(PICTURES * PASSES)
  private readonly open = new Uint8Array(DEPTH)
  private depth = 0
  private begun = 0
  private since = 0
  private broken = true
  private readonly sorted = new Float32Array(PICTURES)
  readonly clock: () => number

  constructor(clock = () => performance.now()) {
    this.clock = clock
  }

  /** The number of a section by its name. */
  section(name: string): number {
    const known = this.names.indexOf(name)
    return known < 0 ? this.names.push(name) - 1 : known
  }

  /** The number of a pass by its name. */
  pass(name: string): number {
    const known = this.passNames.indexOf(name)
    if (known >= 0) return known
    if (this.passNames.length === PASSES) return PASSES - 1
    return this.passNames.push(this.passNames.length === PASSES - 1 ? 'all others' : name) - 1
  }

  /** A picture begins. `now` is the time that the browser gives for it. */
  begin(now: number): void {
    if (this.count) {
      const last = (this.count - 1) % PICTURES
      this.gap[last] = this.broken ? 0 : now - this.time[last]!
    }
    this.broken = false
    const at = this.count++ % PICTURES
    this.time[at] = now
    this.gap[at] = this.work[at] = this.sent[at] = 0
    this.due[at] = NOTHING
    this.card[at] = -1
    this.parts.fill(0, at * SECTIONS, (at + 1) * SECTIONS)
    this.drawn.fill(0, at * PASSES, (at + 1) * PASSES)
    this.handed.fill(-1, at * PASSES, (at + 1) * PASSES)
    this.depth = 0
    this.begun = this.clock()
  }

  /** The time until the next picture says nothing, for example because the page was hidden. */
  skip(): void {
    this.broken = true
  }

  /** What follows belongs to this section, until `leave`. */
  enter(section: number): void {
    const now = this.clock()
    if (this.depth) this.note(now)
    this.open[this.depth++] = section
    this.since = now
  }

  leave(): void {
    const now = this.clock()
    this.note(now)
    this.depth--
    this.since = now
  }

  private note(now: number): void {
    const at = ((this.count - 1) % PICTURES) * SECTIONS + this.open[this.depth - 1]!
    this.parts[at]! += now - this.since
  }

  /** A tick has run, perhaps with a turn. */
  tick(turn: boolean): void {
    const at = (this.count - 1) % PICTURES
    this.due[at] = Math.max(this.due[at]!, turn ? TURN : TICK)
  }

  /** The work for the picture is done. */
  end(): void {
    this.work[(this.count - 1) % PICTURES] = this.clock() - this.begun
  }

  /** The processor has handed a pass of this picture to the card. */
  hand(pass: number, milliseconds: number): void {
    const at = ((this.count - 1) % PICTURES) * PASSES + pass
    this.handed[at] = Math.max(this.handed[at]!, 0) + milliseconds
  }

  /** The card says how long a pass of picture `number` took, some pictures later. */
  addCard(number: number, pass: number, milliseconds: number): void {
    const at = number % PICTURES
    if (this.count - number > PICTURES) return
    this.card[at] = Math.max(this.card[at]!, 0) + milliseconds
    this.drawn[at * PASSES + pass]! += milliseconds
  }

  /** Milliseconds of a section in one picture. */
  part(number: number, section: number): number {
    return this.parts[(number % PICTURES) * SECTIONS + section]!
  }

  /** What was drawn in these pictures, the dearest first. */
  passes(numbers: readonly number[]): Pass[] {
    const answered = numbers.filter(number => this.card[number % PICTURES]! >= 0)
    const found = this.passNames.map((name, pass): Pass => {
      let [times, card, processor] = [0, 0, 0]
      for (const number of numbers) {
        const handed = this.handed[(number % PICTURES) * PASSES + pass]!
        if (handed < 0) continue
        times++
        processor += handed
      }
      for (const number of answered) card += this.drawn[(number % PICTURES) * PASSES + pass]!
      return {
        name,
        share: times / numbers.length,
        processor: processor / numbers.length,
        ...(answered.length && { card: card / answered.length }),
      }
    })
    return found.filter(({ share }) => share).toSorted((a, b) => cost(b) - cost(a))
  }

  /** Number of the first picture of the last seconds. */
  recent(milliseconds: number): number {
    const end = this.clock() - milliseconds
    let first = this.count - 1
    while (this.has(first - 1) && this.time[(first - 1) % PICTURES]! >= end) first--
    return first
  }

  /** Whether the table still holds this picture. */
  has(number: number): boolean {
    return number >= 0 && number > this.count - PICTURES && number < this.count
  }

  /** Pictures per second just now. A picture that takes long counts before it is over. */
  now(milliseconds: number): number {
    const newest = this.count - 1
    let [gaps, total] = [0, 0]
    // One more, because its time reaches into this one
    for (let number = Math.max(this.recent(milliseconds) - 1, 0); number < newest; number++) {
      const gap = this.gap[number % PICTURES]!
      if (gap > 0) gaps++
      total += gap
    }
    const since = this.broken ? 0 : this.clock() - this.time[newest % PICTURES]!
    return 1000 * Math.min(gaps / total, (gaps + 1) / (total + since))
  }

  /** The pictures from one number up to another, without the last. Of too many only the newest. */
  summary(from: number, to: number): Summary {
    from = Math.max(from, this.count - PICTURES + 1)
    const { gap, work, parts, card, sorted, names } = this
    let [gaps, time, all, most, cards, cardTotal, cardMost] = [0, 0, 0, 0, 0, 0, 0]
    for (let number = from; number < to; number++) {
      const at = number % PICTURES
      if (gap[at]! > 0) sorted[gaps++] = gap[at]!
      time += gap[at]!
      all += work[at]!
      most = Math.max(most, work[at]!)
      if (card[at]! < 0) continue
      cards++
      cardTotal += card[at]!
      cardMost = Math.max(cardMost, card[at]!)
    }
    sorted.subarray(0, gaps).sort()
    const pictures = to - from
    const sections = names.map((name, section) => {
      let [sum, worst] = [0, 0]
      for (let number = from; number < to; number++) {
        const value = parts[(number % PICTURES) * SECTIONS + section]!
        sum += value
        worst = Math.max(worst, value)
      }
      return { name, average: sum / pictures || 0, worst }
    })
    const known = sections.reduce((sum, { average }) => sum + average, 0)
    const average = all / pictures || 0
    sections.push({ name: 'the rest', average: Math.max(average - known, 0), worst: NaN })
    let missed = 0
    for (let i = 0; i < gaps && this.screen; i++) {
      missed += Math.max(Math.round(sorted[i]! / this.screen) - 1, 0)
    }
    const middle = sorted[gaps >> 1]!
    const even = alike(sorted[Math.floor(gaps * 0.1)]!, sorted[Math.floor(gaps * 0.9)]!)
    return {
      pictures,
      perSecond: (gaps * 1000) / time || 0,
      middle,
      steady: even && time > STEADY * 1000 ? middle : 0,
      hundredth: sorted[Math.floor(gaps * 0.99)]!,
      worst: sorted[gaps - 1]!,
      missed,
      work: { name: 'all', average, worst: most },
      sections,
      ...(cards ? { card: { name: 'card', average: cardTotal / cards, worst: cardMost } } : {}),
    }
  }
}

const cost = ({ card, processor }: Pass) => card ?? processor

/** The smallest step of the browser's clock in milliseconds. */
export function clockStep(): number {
  let step = Infinity
  for (let i = 0, last = performance.now(); i < 4;) {
    const now = performance.now()
    if (now === last) continue
    step = Math.min(step, now - last)
    last = now
    i++
  }
  return step
}
