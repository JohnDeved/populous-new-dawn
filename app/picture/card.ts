/**
 * How long the graphics card takes for a picture. A browser only tells when the card is done with all that it has got so
 * far. That is a little more than its work.
 */

/** Every so many pictures it is asked, and so many answers count together. */
const [EACH, ANSWERS] = [4, 15]

export class CardTime {
  private readonly answers = new Float64Array(ANSWERS)
  private asked = 0
  private count = 0
  private last = -Infinity
  private readonly clock: () => number

  constructor(clock = () => performance.now()) {
    this.clock = clock
  }

  /** A picture has been handed over. */
  ask(queue: Pick<GPUQueue, 'onSubmittedWorkDone'> | undefined): void {
    if (!queue || this.asked++ % EACH) return
    const sent = this.clock()
    void queue.onSubmittedWorkDone().then(
      () => {
        const now = this.clock()
        // If pictures wait for each other, all that came since the last answer were done one after the other
        const own = Math.min(now - sent, (now - this.last) / EACH)
        this.answers[this.count++ % ANSWERS] = own
        this.last = now
      },
      // The card is gone
      () => {}
    )
  }

  /** Milliseconds, the middle of the last second. 0 while there are not enough answers, and where there are none. */
  get usual(): number {
    return this.count < ANSWERS ? 0 : this.answers.toSorted()[ANSWERS >> 1]!
  }

  /** What was said so far is about something else. */
  clear(): void {
    this.count = 0
  }
}
