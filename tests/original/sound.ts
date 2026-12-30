// The sounds of input.ts: our engine for them, with a pretend output that knows how long samples are
import { readFileSync } from 'node:fs'
import { Look } from '../../app/picture/heard.ts'
import { allCues } from '../../app/sound/cues.ts'
import { Desk } from '../../app/sound/desk.ts'
import { LEAVING, Music, type Player } from '../../app/sound/music.ts'
import { countOf, describe, fromBank, type Sample } from '../../app/sound/samples.ts'
import { FLAG, type Output, type Voice } from '../../app/sound/voices.ts'
import type { Game } from '../../bridge/game.ts'

/** Bytes of a fade when a sound is stopped, and of the crossing of two samples of the ambience. */
const [FADE, CROSSING] = [0x1400, 0x7800]
const [MUSIC_FADE, RATE] = [0x25800, 22050]

interface Play {
  sample: Sample
  start: number
  end: number
  loops: boolean
  /** The next sample begins so much before the end. */
  crossing: number
  chain: boolean
  fades?: number
  paused?: number
}

/** The music: a drone, and parts of drums one after the other. */
class Band implements Player {
  music!: Music
  /** When the last part ends, and all if it fades. */
  end: number | undefined
  private fades = Infinity
  private paused: number | undefined
  private drums = ''
  private bank: Uint8Array = new Uint8Array()
  private readonly folder: string
  private readonly listener: Listener

  constructor(folder: string, listener: Listener) {
    this.folder = folder
    this.listener = listener
  }

  start(drone: number, drums?: number): void {
    this.listener.log.push(['play', 'music', drone, 'popdrones22.sdt'])
    this.drums = `popdrum${drums}22.sdt`
    this.bank = readFileSync(`${this.folder}/sound/${this.drums}`)
    this.end = this.listener.now
    this.fades = Infinity
  }

  step(now: number): void {
    if (this.end === undefined || this.paused !== undefined) return
    if (this.fades <= now) {
      this.end = undefined
      this.music.done()
    } else if (this.end <= now) {
      const part = this.music.next(countOf(this.bank))
      const { length, rate } = describe(fromBank(this.bank, part)!)
      this.listener.log.push(['play', 'music', part, this.drums])
      this.end += (length * 1000) / rate
    }
  }

  fade(): void {
    if (this.end === undefined || this.fades < Infinity) return
    this.fades = this.listener.now + MUSIC_FADE / ((RATE * 4) / 1000)
    this.listener.log.push(['fade', 'music'])
  }
  pause(): void {
    if (this.end !== undefined) this.paused ??= this.listener.now
  }
  resume(): void {
    if (this.paused === undefined) return
    const waited = this.listener.now - this.paused
    this.paused = undefined
    this.end! += waited
    this.fades += waited
  }
}

/** The original's random numbers, so that both take the same samples. */
export class Lot {
  state = 1
  take = (below: number): number => {
    const next = (Math.imul(this.state, 0x24a1) + 0x24df) >>> 0
    this.state = ((next >>> 13) | (next << 19)) >>> 0
    return this.state % below
  }
}

/** The original draws the land only in some ticks here, to be quick. */
class Glance extends Look {
  now = false
  override look(): void {
    if (this.now) super.look()
    else this.weak.length = 0
  }
  override sees(id: number): boolean {
    return this.now && super.sees(id)
  }
}

export class Listener implements Output {
  now = 0
  readonly ready = true
  readonly log: unknown[] = []
  readonly lot = new Lot()
  readonly heard: Glance
  readonly desk: Desk
  private readonly music: Music
  private readonly band: Band
  private readonly plays = new Map<Voice, Play>()
  private readonly effects: Uint8Array
  private readonly fights: Uint8Array

  private readonly game: Game
  /** Cue, object and flags of what the engine wants to play in this tick, for messages. */
  private asked: number[][] = []
  private left = false

  constructor(game: Game, folder: string) {
    this.game = game
    game.events.on('play_sound', (object, cue, flags) => {
      this.asked.push([cue, object && game.view('object', object).id, flags])
    })
    this.effects = readFileSync(`${folder}/sound/soundd2.sdt`)
    this.fights = readFileSync(`${folder}/sound/popfightnew.sdt`)
    const water = readFileSync(`${folder}/data/watdisp.dat`)
    this.heard = new Glance(game, {
      read: () => water,
      set: () => () => {},
      load: async () => {},
      later: async () => {},
      keep: async () => {},
    })
    const cues = allCues(game, this.lot.take)
    this.desk = new Desk(
      game,
      this,
      this.heard,
      (cue, object, flags) => cues.get(String(cue))!(game, object, flags),
      this.lot.take
    )
    this.band = new Band(folder, this)
    this.band.music = this.music = new Music(game, this.band, this.lot.take)
  }

  /** Before a tick: which samples are over? Both sides may round their times differently. */
  step(time: number, look = false): void {
    this.now = time
    const now = time + 0.01
    this.heard.now = look
    this.log.length = 0
    this.asked = []
    this.band.step(now)
    for (const [voice, play] of this.plays) {
      if (play.paused !== undefined) continue
      if ((play.fades ?? now + 1) > now) {
        if (play.loops || play.end - play.crossing > now) continue
        if (play.chain) {
          if (this.desk.voices.next(voice)) {
            this.begin(voice, play.end - play.crossing)
            continue
          }
          play.chain = false
        }
        play.crossing = 0
        if (play.end > now) continue
      }
      this.plays.delete(voice)
      this.desk.voices.done(voice)
    }
    this.music.step()
  }

  /** After the engine. The original fades all with the picture after the one in which a mission is left. */
  tick(): void {
    if (this.left) {
      this.desk.voices.stopAll(true)
      this.band.fade()
    } else this.desk.tick()
    this.left = LEAVING.includes(this.game.read('interface_state_3'))
  }

  start(voice: Voice): boolean {
    this.begin(voice, this.now)
    return true
  }

  private begin(voice: Voice, start: number) {
    const file = fromBank(voice.fights ? this.fights : this.effects, voice.sample)!
    const sample = describe(file)
    const layer = voice.flags & FLAG.layer
    this.plays.set(voice, {
      sample,
      start,
      end: start + this.time(sample, sample.loopEnd),
      loops: (voice.flags & FLAG.loop) !== 0,
      crossing: layer ? CROSSING / ((sample.rate * 2 * sample.channels) / 1000) : 0,
      chain: (voice.flags & (FLAG.layer | FLAG.chain)) !== 0,
      // The next sample of a chain goes on with a fade
      fades: this.plays.get(voice)?.fades,
    })
    this.note('play', voice)
  }

  private time = ({ rate }: Sample, samples: number) => (samples * 1000) / rate

  private note(what: string, voice: Voice) {
    const more = what === 'play' ? [voice.sample, this.desk.voices.level(voice)] : []
    this.log.push([what, voice.cue, ...more])
  }

  /** The original tells its mixer the place of a circling voice with each picture. */
  move(voice: Voice): void {
    if (voice.turning) this.log.push(['turn', voice.cue, voice.across, voice.ahead])
  }

  fade(voice: Voice): void {
    const play = this.plays.get(voice)
    if (!play) return
    const { rate, channels } = play.sample
    play.fades = this.now + (FADE * 1000) / (rate * 2 * channels)
    this.note('fade', voice)
  }

  stop(voice: Voice): void {
    const play = this.plays.get(voice)
    if (!play) return
    play.fades = this.now
    this.note('stop', voice)
  }

  finish(voice: Voice): void {
    const play = this.plays.get(voice)
    if (!play?.loops) return
    play.loops = false
    const { sample } = play
    while (play.end < this.now) play.end += this.time(sample, sample.loopEnd - sample.loopStart)
    this.note('finish', voice)
  }

  pause(): void {
    for (const play of this.plays.values()) play.paused ??= this.now
  }

  resume(): void {
    for (const play of this.plays.values()) {
      if (play.paused === undefined) continue
      const waited = this.now - play.paused
      play.paused = undefined
      play.start += waited
      play.end += waited
      if (play.fades !== undefined) play.fades += waited
    }
  }

  private frame(id: number): number {
    return this.game.object(id)!.frame
  }

  /** After a tick: what the original has in its records. */
  answer(): string {
    const { all, sea, low, high, trees, shield } = this.heard
    const { draw_mode, world_view_step, interface_state } = this.game.globals
    return JSON.stringify({
      voices: this.desk.voices.all.map(voice => ({
        cue: voice.cue,
        object: voice.object,
        sample: voice.waiting ? 0 : voice.sample,
        waits: voice.waiting,
        over: voice.over,
        fades: voice.fading,
        full: voice.full,
        volume: voice.volume,
        side: placed(voice) ? voice.side : null,
        near: placed(voice) ? voice.near : null,
        angle: voice.turning ? voice.angle : 0,
        started: voice.started,
        frame: placed(voice) ? this.frame(voice.object) : 0,
      })),
      log: this.log,
      heard: [all, low, sea, high, trees, shield],
      random: this.lot.state,
      asked: this.asked,
      screen: [draw_mode, world_view_step, interface_state],
    })
  }
}

const placed = (voice: Voice) => voice.object && !(voice.flags & (FLAG.everywhere | FLAG.layer))
