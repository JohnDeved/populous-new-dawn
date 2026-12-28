/**
 * The frame limit: leaves out whole refreshes of the screen, always as many between two pictures. So the picture
 * is as steady as without it, and the card and the processor rest in between.
 */

/** Gaps between refreshes that are looked at together. */
const GAPS = 64
/** A slower rhythm has to last for so many times `GAPS`: perhaps only the card is slow, and gets less to do meanwhile. */
const [SLOWER, SURE] = [1.2, 8]
/** Milliseconds. Shorter gaps are not those of a screen, and after longer ones the page was not seen. */
const [LEAST, MOST] = [2, 60]

/** So many refreshes each picture stays, for the even rate that is nearest to `limit`. Both in pictures a second. */
export function refreshesFor(rate: number, limit: number): number {
  const fewer = Math.max(Math.floor(rate / limit), 1)
  // 144: 72 is nearer to 60 than 48
  return rate / fewer / limit <= (limit * (fewer + 1)) / rate ? fewer : fewer + 1
}

export class Pace {
  /** Pictures a second, or 0 for as many as the screen shows. */
  limit = 0
  private readonly gaps = new Float64Array(GAPS)
  private count = 0
  private last = 0
  /** When the last picture was drawn. */
  private drawn = 0
  /** Milliseconds between two refreshes, 0 until it is known. */
  private refresh = 0
  private slower = 0

  /** At each refresh: true if this one gets no picture. */
  rests(now: number): boolean {
    const gap = now - this.last
    this.last = now
    if (gap > LEAST && gap < MOST) this.hear(gap)
    if (this.limit && this.refresh) {
      const refreshes = Math.round((now - this.drawn) / this.refresh)
      if (refreshes < refreshesFor(1000 / this.refresh, this.limit)) return true
    }
    this.drawn = now
    return false
  }

  /** Milliseconds from one picture to the next if none is late, 0 until it is known. */
  get usual(): number {
    const { limit, refresh } = this
    return limit && refresh ? refresh * refreshesFor(1000 / refresh, limit) : refresh
  }

  /** What a limit comes to on this screen, in pictures a second. */
  rateFor(limit: number): number {
    if (!this.refresh) return limit
    const rate = 1000 / this.refresh
    return Math.round(rate / refreshesFor(rate, limit))
  }

  private hear(gap: number): void {
    this.gaps[this.count++ % GAPS] = gap
    if (this.count % GAPS) return
    // Browsers tell the time with an error, and leave some refreshes out. In all of them together both vanish
    const usual = this.gaps.toSorted()[GAPS / 2]!
    let [time, refreshes] = [0, 0]
    for (const one of this.gaps) {
      time += one
      refreshes += Math.max(Math.round(one / usual), 1)
    }
    const found = time / refreshes
    const isSlower = this.refresh > 0 && found > SLOWER * this.refresh
    this.slower = isSlower ? this.slower + 1 : 0
    if (isSlower && this.slower < SURE) return
    this.refresh = found
    this.slower = 0
  }
}
