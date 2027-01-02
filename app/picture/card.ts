/**
 * How long the graphics card takes for a picture. A browser only tells when the card is done with all that it has got so
 * far, and the page hears nothing of it while it works itself. So there is a least and a most.
 */

/** Every so many pictures it is asked. An odd number, because the work of two in a row differs. So many answers count together. */
const [EACH, ANSWERS] = [5, 11]
/** So many milliseconds after its work the page still hears what came meanwhile. */
const SOON = 4

export class CardTime {
  private readonly answers = [new Float64Array(ANSWERS), new Float64Array(ANSWERS)] as const
  private asked = 0
  private count = 0
  /** When the page began and ended its work for the newest picture. */
  private begun = -Infinity
  private ended = -Infinity
  /** When the last answer can have been there at first, and when the page has heard it. */
  private first = -Infinity
  private heard = -Infinity
  /** Where the picture of now was handed over, if one was drawn. */
  private queue: Pick<GPUQueue, 'onSubmittedWorkDone'> | undefined
  private readonly clock: () => number

  constructor(clock = () => performance.now()) {
    this.clock = clock
  }

  /** The page begins its work for a picture. */
  begin(): void {
    this.begun = this.clock()
  }

  /** A picture was drawn with this queue. */
  has(queue: CardTime['queue']): void {
    this.queue = queue
  }

  /** It is done. Without a picture the card has nothing to say. */
  end(): void {
    this.ended = this.clock()
    const { queue } = this
    this.queue = undefined
    if (!queue || this.asked++ % EACH) return
    const sent = this.ended
    void queue.onSubmittedWorkDone().then(
      () => this.hear(sent),
      // The card is gone
      () => {}
    )
  }

  private hear(sent: number): void {
    const now = this.clock()
    const wasDeaf = this.begun > sent && now - this.ended < SOON
    const first = wasDeaf ? this.begun : now
    const [least, most] = this.answers
    const at = this.count++ % ANSWERS
    // If pictures wait for each other, all that came since the last answer were done one after the other
    least[at] = Math.max(Math.min(first - sent, (first - this.heard) / EACH), 0)
    most[at] = Math.min(now - sent, (now - this.first) / EACH)
    this.first = first
    this.heard = now
  }

  /** Milliseconds, the middle of the last second. 0 while there are not enough answers, and where there are none. */
  get least(): number {
    return this.middle(0)
  }
  get most(): number {
    return this.middle(1)
  }
  private middle(which: 0 | 1): number {
    return this.count < ANSWERS ? 0 : this.answers[which].toSorted()[ANSWERS >> 1]!
  }

  /** What was said so far is about something else. */
  clear(): void {
    this.count = 0
  }
}
