/** Pictures that are remembered. At 240 per second these are 17 seconds. */
export const PICTURES = 4096
/** Sections of the work, and how deep they can lie in each other. */
const [SECTIONS, DEPTH] = [32, 16]
/** So many pictures tell how often the screen changes. */
const ENOUGH = 30
/** A gap this much longer than the screen's is still the same rhythm. */
const SAME = 1.15

/** What was due in a picture. */
export const [NOTHING, TICK, TURN] = [0, 1, 2]

/** Milliseconds of a section, over several pictures. */
export interface Share {
  name: string
  average: number
  worst: number
}

export interface Summary {
  pictures: number
  perSecond: number
  /** Milliseconds between pictures. Only one in a hundred is longer than `hundredth`. */
  middle: number
  hundredth: number
  worst: number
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
  /** Milliseconds between two changes of the screen, 0 as long as it is unknown. */
  screen = 0
  private readonly names: string[] = []
  private readonly work = new Float32Array(PICTURES)
  private readonly parts = new Float32Array(PICTURES * SECTIONS)
  private readonly open = new Uint8Array(DEPTH)
  private depth = 0
  private begun = 0
  private since = 0
  private broken = true
  private readonly sorted = new Float32Array(PICTURES)
  private readonly clock: () => number

  constructor(clock = () => performance.now()) {
    this.clock = clock
  }

  /** The number of a section by its name. */
  section(name: string): number {
    const known = this.names.indexOf(name)
    return known < 0 ? this.names.push(name) - 1 : known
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
    this.gap[at] = this.work[at] = 0
    this.due[at] = NOTHING
    this.card[at] = -1
    this.parts.fill(0, at * SECTIONS, (at + 1) * SECTIONS)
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

  /** The card says how long a part of picture `number` took, some pictures later. */
  addCard(number: number, milliseconds: number): void {
    const at = number % PICTURES
    if (this.count - number > PICTURES) return
    this.card[at] = Math.max(this.card[at]!, 0) + milliseconds
  }

  /** Number of the first picture of the last seconds. */
  recent(milliseconds: number): number {
    const end = this.time[(this.count - 1) % PICTURES]! - milliseconds
    let first = this.count - 1
    while (this.has(first - 1) && this.time[(first - 1) % PICTURES]! >= end) first--
    return first
  }

  /** Whether the table still holds this picture. */
  has(number: number): boolean {
    return number >= 0 && number > this.count - PICTURES && number < this.count
  }

  perSecond(from: number, to: number): number {
    let [gaps, total] = [0, 0]
    for (let number = from; number < to; number++) {
      const gap = this.gap[number % PICTURES]!
      if (gap > 0) gaps++
      total += gap
    }
    return total ? (gaps * 1000) / total : 0
  }

  /** The pictures from one number up to another, without the last. Of too many only the newest. */
  summary(from: number, to: number): Summary {
    from = Math.max(from, this.count - PICTURES + 1)
    const { gap, work, parts, card, sorted, names } = this
    let [gaps, all, most, cards, cardTotal, cardMost] = [0, 0, 0, 0, 0, 0]
    for (let number = from; number < to; number++) {
      const at = number % PICTURES
      if (gap[at]! > 0) sorted[gaps++] = gap[at]!
      all += work[at]!
      most = Math.max(most, work[at]!)
      if (card[at]! < 0) continue
      cards++
      cardTotal += card[at]!
      cardMost = Math.max(cardMost, card[at]!)
    }
    sorted.subarray(0, gaps).sort()
    this.findScreen(gaps)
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
    return {
      pictures,
      perSecond: this.perSecond(from, to),
      middle: sorted[gaps >> 1]!,
      hundredth: sorted[Math.floor(gaps * 0.99)]!,
      worst: sorted[gaps - 1]!,
      missed,
      work: { name: 'all', average, worst: most },
      sections,
      ...(cards ? { card: { name: 'card', average: cardTotal / cards, worst: cardMost } } : {}),
    }
  }

  /** The shortest time between pictures that comes again and again is the rhythm of the screen. */
  private findScreen(gaps: number): void {
    if (gaps < ENOUGH) return
    const short = this.sorted[Math.floor(gaps / 20)]!
    let [sum, count] = [0, 0]
    // One more, because a clock in whole milliseconds turns 6.9 into 6 and 7
    for (let i = 0; i < gaps && this.sorted[i]! <= short * SAME + 1; i++) {
      if (this.sorted[i]! < short / SAME - 1) continue
      sum += this.sorted[i]!
      count++
    }
    const found = sum / count
    if (!this.screen || found < this.screen) this.screen = found
  }
}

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
