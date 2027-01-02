/**
 * How well a match runs on this computer, for the records of the server, see server/records.ts: the browser and the
 * system, pictures per second, how often the game fell behind, and errors. Nothing that could tell who the player is.
 */

/** What the page says of it. All since the match began. */
export interface Health {
  /** Such as 'Firefox 146, Windows'. */
  on: string
  /** Pictures in a usual second, and in one of the slowest: 95 of 100 had more. */
  fps?: number
  low?: number
  /** So often the picture stood still until the game had caught up. */
  behind: number
  errors: number
  /** The first one, without addresses. */
  error?: string
  /** How it ended here. Nothing: it goes on, or the player has gone before. */
  result?: 'won' | 'lost'
}

/** Longer than this between two pictures, and nobody looks: the page is hidden, or a file loads. */
const RESTS = 3000
/** So many seconds are remembered, the last ones. */
const SECONDS = 1800
/** Letters of an error. */
const LONGEST = 160

const BROWSERS = [
  ['Edge', /Edg\/(\d+)/],
  ['Opera', /OPR\/(\d+)/],
  ['Samsung', /SamsungBrowser\/(\d+)/],
  ['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
  ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
  ['Safari', /Version\/(\d+).*Safari\//],
] as const
const SYSTEMS = [
  ['Android', /Android/],
  ['iPhone', /iPhone|iPod/],
  ['iPad', /iPad/],
  ['Windows', /Windows/],
  ['ChromeOS', /CrOS/],
  ['Mac', /Macintosh/],
  ['Linux', /Linux/],
] as const

/** The browser and the system. `points`: fingers that the screen knows. An iPad says that it is a Mac. */
export function machineOf(agent: string, points = 0): string {
  const browser = BROWSERS.map(([name, mark]) => {
    const version = mark.exec(agent)?.[1]
    return version && `${name} ${version}`
  }).find(Boolean)
  const system = SYSTEMS.find(([, mark]) => mark.test(agent))?.[0]
  const isPad = system === 'Mac' && points > 1 && !/Chrom/.test(agent)
  return [browser ?? 'another browser', isPad ? 'iPad' : (system ?? 'another system')].join(', ')
}

/**
 * In the address of a room stands its code, and in that of the line the secret id of the player. Nobody else is to have
 * them. An address can also be cut already, so what looks like one of them goes wherever it stands.
 */
const withoutSecrets = (words: string, secrets: readonly string[]) =>
  secrets
    .filter(Boolean)
    .reduce((left, secret) => left.replaceAll(secret, '…'), words)
    .replace(/\b[a-z]+:\/\/\S+/gi, '…')
    .replace(/\b(?=[a-z]*\d)[a-z\d]{10,}\b/g, '…')
    .replace(/\s+/g, ' ')
    .slice(0, LONGEST)

export class Watched {
  private readonly on: string
  private readonly rates: number[] = []
  private last: number | undefined
  private second = { from: 0, pictures: 0 }
  /** Since the last minute: pictures in the slowest second, and the longest time between two. */
  private slow = Infinity
  private longest = 0
  private behind = 0
  /** A page that loads in the middle of a match first has to catch up. That does not count. */
  private isBehind = true
  private errors = 0
  private error: string | undefined
  result: 'won' | 'lost' | undefined

  constructor(on: string) {
    this.on = on
  }

  /** A picture of the match. `isBehind`: it waits for the game. */
  picture(now: number, isBehind: boolean): void {
    if (isBehind && !this.isBehind) this.behind++
    this.isBehind = isBehind
    const isFresh = this.last === undefined || now - this.last > RESTS
    if (!isFresh) this.longest = Math.max(this.longest, now - this.last!)
    this.last = now
    if (isFresh) return void (this.second = { from: now, pictures: 0 })
    this.second.pictures++
    const length = now - this.second.from
    if (length < 1000) return
    const rate = (1000 * this.second.pictures) / length
    this.slow = Math.min(this.slow, rate)
    this.rates.push(rate)
    if (this.rates.length > SECONDS) this.rates.shift()
    this.second = { from: now, pictures: 0 }
  }

  failed(words: string, ...secrets: string[]): void {
    this.errors++
    this.error ??= withoutSecrets(words, secrets)
  }

  /** See `PageMinute.fps`. The next minute begins. */
  minute(): number[] | undefined {
    const { slow, longest } = this
    ;[this.slow, this.longest] = [Infinity, 0]
    return slow === Infinity ? undefined : [Math.round(slow), Math.round(longest)]
  }

  get health(): Health {
    const rates = this.rates.toSorted((a, b) => a - b)
    const among = (part: number) => Math.round(rates[Math.floor((rates.length - 1) * part)]!)
    return {
      on: this.on,
      ...(rates.length > 0 && { fps: among(0.5), low: among(0.05) }),
      behind: this.behind,
      errors: this.errors,
      ...(this.error && { error: this.error }),
      ...(this.result && { result: this.result }),
    }
  }
}
