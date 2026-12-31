/**
 * The original's rules for its voices: what is dropped, which voice makes room, when one ends,
 * and how loud and from which side each is heard. What plays them is an `Output`.
 */
import type { Game } from '../../bridge/game.ts'
import { angleOf } from '../../bridge/shared.ts'
import { GLOBE, GOOD_SOUND, OUTLIVES, PAUSED, STAR_MAP } from '../../bridge/situation.ts'

/** Flags of a request, and of the voice that comes of it. */
export const FLAG = {
  /** Has no place in the world. */
  everywhere: 1,
  loop: 2,
  /** A layer of the ambience, see desk.ts. */
  layer: 4,
  /** Belongs to a picture of its object: again with each round of the animation. */
  sprite: 0x10,
  /** When a sample ends, another one of the cue follows without a gap. */
  chain: 0x40,
  /** Also while the game is paused. */
  paused: 0x800,
  /** Is heard where its object was, if that is gone. */
  outlives: OUTLIVES,
}

export interface Voice {
  cue: number
  /** Id of the object, 0 for none, and its class and model. */
  object: number
  kind: number
  flags: number
  /** Number of the sample, from 1, in the file for effects or the one for fights. */
  sample: number
  fights: boolean
  priority: number
  /** Loudness of the cue, 0 to 127. */
  full: number
  /** Loudness now, 0 to 127. For a voice with a place it only says that it is not silent. */
  volume: number
  /** 0 left, 64 middle, 127 right. */
  side: number
  /** 127 at the listener, 0 where hearing ends. */
  near: number
  /** The object's picture when the sound was asked for. */
  picture: number
  started: number
  /** Starts with the next picture, or when the object's animation gets there. */
  waiting: boolean
  fading: boolean
  /** The sample that plays is the last one. */
  last: boolean
  /** Over, and free with the next picture. */
  over: boolean
  /** Circles around the listener: where it is, 2048 around, and its steps. */
  angle: number
  turning: number
  /** The same as the mixer gets it: how far to the right and ahead, -2 to 2 in whole numbers. */
  across: number
  ahead: number
}

/** Plays samples. It asks `next` and `done` of the voices about their ends. */
export interface Output {
  /** Milliseconds. */
  now: number
  /** False: nothing can be heard now, so nothing is started. */
  readonly ready: boolean
  /** False if the sample is not there. */
  start(voice: Voice): boolean
  /** Loudness or side have changed. */
  move(voice: Voice): void
  /** Quieter and quieter for a moment, then `done`. */
  fade(voice: Voice): void
  stop(voice: Voice): void
  /** This round of a loop is the last. */
  finish(voice: Voice): void
  /** All voices stand still. */
  pause(): void
  resume(): void
}

const LASTS = FLAG.loop | FLAG.chain
/** These end with their object, whatever a match says. */
const BOUND = LASTS | FLAG.sprite

/** Which sample a cue plays now, or none. A mod can answer something else. */
export type Choose = (cue: number, object: number, flags: number) => number | undefined

/** `sound_cues` has the samples of fights in a file of their own. */
const FIGHTS = 3
const [YES, GULL, SPACE] = [0x19, 0x50, 0x54]
/** Cues of trees, by landscape. They and the gull are silent in the world view. */
export const TREES = { normal: 0x1c, mission5: 0xc2, mission23: 0xc6 }
const OUTDOORS: number[] = [GULL, ...Object.values(TREES)]
/** Words of the Shaman. She says one at a time. */
const [FIRST_WORD, LAST_WORD] = [0x74, 0x86]
const BATTLE = 0x6c
const HIT = 0xb2
/** `object.class` of what a Firewarrior shoots. */
const SHOT = 8
export const WEAK = 0xcf
/** These circle around the listener: rewards, Reincarnation, Convert. */
const CIRCLING = new Set([0x71, 0x72, 0x9e, 0xb4, 0xcb, 0xcc, 0xcd, 0xce, 0xd0, 0xd1, 0xde])
/**
 * The engine asks for these only while the object has no voice. In the original a bit of the
 * object says so. Here it stays 0, so that a game is the same with and without sound. Then the
 * engine asks in every turn.
 */
const ONLY_ONE = new Set([
  3, 4, 6, 0x4e, 0x4f, 0x51, 0x52, 0x53, 0xa3, 0xa4, 0xa9, 0xaa, 0xad, 0xaf, 0xb5, 0xbe, 0xbf, 0xc0,
])
/** From here on a number is none of the original's, but one of a mod's cues. */
export const OWN_CUE = 0x100
/** Boats and balloons sound in one state only. */
const [BOAT, BALLOON] = [0x4f, 0x4e]
const [SAILS, FLIES] = [3, 4]

const VOICES = 10
/** The same cue does not start again before that, in milliseconds. */
const PAUSE = 250
/** What has waited so long, in milliseconds, is not to begin without its object: the page was hidden. */
const LONG_OVER = 1000
/** The listener stands behind the point the camera looks at. */
const BEHIND = -4096
/** Square of the distance where hearing ends, and the steps it is measured in. */
const [RANGE, STEP] = [0x9000000, 0x900]
/** For the own Shaman's "yes" from farther away. */
const FARTHEST_YES = 0x6c00000
/** Angles have 2048 parts. A circling voice makes this step with each picture of the original. */
const [TURN, HALF_TURN, QUARTER, CIRCLE_STEP] = [2048, 1024, 512, 60]
const MIDDLE = 64
/** `near` of a voice without a place. */
const CLOSE = 0x78
/** `sound_cue.start_frame` of a sound that does not wait for its object's animation. */
const AT_ONCE = -1
/** Bit of `object.flags2`. */
const GONE = 1

export class Voices {
  /** The newest first. */
  readonly all: Voice[] = []
  /** Loudness of a layer of the ambience. */
  layer = (_voice: Voice): number => 0
  readonly random: (below: number) => number
  private readonly game: Game
  private readonly output: Output
  private readonly choose: Choose
  /** Views that move from record to record, so that no picture makes new ones. */
  private readonly thing
  private readonly tribe
  private readonly entry
  private readonly table: number
  private readonly cueSize: number
  private readonly tribes: number
  private readonly tribeSize: number
  private readonly sine: number
  private readonly cosine: number
  /** The row of cues with other numbers, those of mods: at once, and as loud as most. */
  private own: number | undefined
  private fights = 0
  private noise = 0
  /** Where the listener stands. */
  private x = 0
  private y = 0

  constructor(game: Game, output: Output, choose: Choose, random: (below: number) => number) {
    this.game = game
    this.output = output
    this.choose = choose
    this.random = random
    this.thing = movable(game.view('object', 0))
    this.tribe = movable(game.view('tribe', 0))
    this.entry = movable(game.view('sound_cue', 0))
    this.table = game.engine.address('sound_cues')
    this.cueSize = game.sizeOf('sound_cue')
    this.tribes = game.state.tribes
    this.tribeSize = game.sizeOf('tribe')
    this.sine = game.engine.address('sine_table')
    this.cosine = game.engine.address('cosine_table')
  }

  /** So much weaker is all that comes from a place of the map, 0 to 1. */
  quiet = 0

  /** In the world view, or on the way to it. */
  get inGlobe(): boolean {
    if (this.quiet === 1) return true
    const { draw_mode, world_view_step } = this.game.globals
    return draw_mode === GLOBE || world_view_step !== 0
  }

  /** Has this object a voice, with a cue from `first` on? */
  sounds(id: number, first = 0): boolean {
    for (const voice of this.all) if (voice.object === id && voice.cue >= first) return true
    return false
  }

  /** How many voices this cue has. */
  playing(cue: number): number {
    let count = 0
    for (const voice of this.all) if (voice.cue === cue) count++
    return count
  }

  /** Ask for a sound (0048a050). `address` is its object in memory, 0 for none. */
  play(cue: number, address = 0, flags = 0): Voice | undefined {
    const { globals } = this.game
    const paused = globals.session_flags & PAUSED && globals.interface_state !== STAR_MAP
    if (!this.output.ready || !globals.sound_on || (paused && !(flags & FLAG.paused))) return
    if (this.inGlobe && (address || OUTDOORS.includes(cue))) return

    const entry = this.at(this.entry, this.rowOf(cue))
    const id = address ? this.at(this.thing, address).id : 0
    if (id && ONLY_ONE.has(cue) && this.sounds(id)) return
    let distance = -1
    if (!(flags & FLAG.everywhere)) {
      distance = address ? this.distance(cue) : 0
      if (distance < 0 || Math.floor((RANGE - distance) / STEP) * entry.volume < 0x10000) return
    }
    if (id && cue >= FIRST_WORD && cue <= LAST_WORD && this.sounds(id, FIRST_WORD)) return
    if (!this.makeRoom(cue, distance)) return

    const voice: Voice = {
      cue,
      object: id,
      kind: address ? this.kind : 0,
      flags,
      sample: 0,
      fights: entry.bank === FIGHTS,
      priority: entry.priority,
      full: entry.volume,
      volume: entry.volume,
      side: MIDDLE,
      near: CLOSE,
      picture: address ? this.thing.sprite : 0,
      started: this.output.now,
      waiting: true,
      fading: false,
      last: false,
      over: false,
      angle: 0,
      turning: 0,
      across: 0,
      ahead: 0,
    }
    if (flags & FLAG.layer) voice.volume = this.layer(voice)
    else if (!(flags & FLAG.everywhere)) this.place(voice)
    else if (cue === SPACE || OUTDOORS.includes(cue)) voice.volume = this.random(voice.full)
    // The engine lets go of the sound of a shot that hits, because the shot is gone now (004bbf30)
    if (cue === HIT && this.thing.class === SHOT) voice.object = 0
    if (CIRCLING.has(cue)) {
      voice.turning = this.random(2) ? CIRCLE_STEP : -CIRCLE_STEP
      this.turnTo(voice, voice.turning > 0 ? 0 : HALF_TURN)
    }
    this.all.unshift(voice)
    return voice
  }

  /** Stop a cue of an object, or of any object (0048a770). */
  stop(cue: number, address = 0): void {
    const id = address ? this.at(this.thing, address).id : 0
    const voice = this.all.find(one => one.cue === cue && (!address || one.object === id))
    if (voice) this.end(voice, true)
  }

  /** All voices (0048b450). */
  stopAll(fade: boolean): void {
    for (const voice of this.all) this.end(voice, fade)
  }

  /** All voices that play, without a fade (0048b480). */
  silence(): void {
    for (const voice of this.all) if (!voice.waiting) this.output.stop(voice)
  }

  /** Battle noise, from the seventh fight on (00489e50). 0 begins the count of a turn, 1 ends it. */
  fight(address: number): void {
    if (this.inGlobe || !this.game.globals.sound_on) return
    if (address === 0) {
      this.fights = this.noise = 0
    } else if (address !== 1) {
      if (++this.fights < 7) return
      this.at(this.thing, address)
      const distance = this.distance(BATTLE)
      if (distance >= 0) this.noise += nearness(distance) >> 2
    } else {
      let voice = this.all.find(one => one.cue === BATTLE)
      if (!this.noise) return voice && this.end(voice, true)
      voice ??= this.play(BATTLE, 0, FLAG.everywhere | FLAG.loop)
      if (!voice) return
      voice.volume = Math.min(this.noise, 127)
      if (!voice.waiting) this.output.move(voice)
    }
  }

  /** Once per picture of the original (0048a900). */
  update(): void {
    const { all, thing } = this
    for (let i = 0; i < all.length; i++) {
      const voice = all[i]!
      let here = voice.object !== 0 && this.find(voice.object)
      // The match can have gone back to a turn in which this number belongs to something else, or to nothing
      const isFree = voice.flags & FLAG.outlives && !(voice.flags & BOUND)
      if (isFree && !(here && this.kind === voice.kind)) {
        if (voice.waiting && this.output.now - voice.started > LONG_OVER) {
          all.splice(i--, 1)
          continue
        }
        voice.object = 0
        here = false
      }
      const { cue } = voice
      if (here && cue === BOAT && thing.state !== SAILS) this.end(voice, true)
      if (here && cue === BALLOON && thing.state !== FLIES) this.end(voice, true)
      if (voice.waiting) {
        const frame = this.at(this.entry, this.rowOf(voice.cue)).start_frame
        if (here && frame !== AT_ONCE && thing.frame !== frame) continue
        const shown = !(voice.flags & FLAG.sprite) || thing.sprite === voice.picture
        const begins = voice.object ? here && shown : true
        if (begins && this.begin(voice)) continue
        all.splice(i--, 1)
      } else if (voice.over) {
        if (voice.flags & FLAG.sprite && here && thing.sprite === voice.picture) {
          voice.over = false
          voice.waiting = true
        } else all.splice(i--, 1)
      } else {
        this.follow(voice, here)
      }
    }
  }

  /** The next sample of a chain, also its first (0048c150, 0048c440). False: it ends. */
  next(voice: Voice): boolean {
    return !voice.last && voice.volume > 0 && this.pick(voice)
  }

  done(voice: Voice): void {
    voice.over = true
  }

  /** The level of a voice for the mixer, 0 to 127. Distance comes on top, see `near`. */
  level(voice: Voice): number {
    const own = voice.flags & (FLAG.everywhere | FLAG.layer) ? voice.volume : voice.full
    return Math.floor((own * this.game.globals.sound_volume) / 127)
  }

  private begin(voice: Voice): boolean {
    voice.waiting = false
    const chain = voice.flags & (FLAG.chain | FLAG.layer)
    const picked = chain ? this.next(voice) : this.pick(voice)
    if (!picked || !this.output.start(voice)) return false
    if (voice.turning) this.circle(voice)
    return true
  }

  /** The original finds no sample while the game is paused. */
  private pick(voice: Voice): boolean {
    if (this.game.globals.session_flags & PAUSED) return false
    voice.sample = this.choose(voice.cue, voice.object, voice.flags) ?? 0
    return voice.sample > 0
  }

  private follow(voice: Voice, here: boolean): void {
    const { output } = this
    if (voice.flags & FLAG.layer) {
      voice.volume = this.layer(voice)
      return output.move(voice)
    }
    if (!(voice.flags & FLAG.everywhere) && voice.object) {
      if (!here) {
        if (voice.flags & LASTS) this.end(voice, true)
      } else if (!this.place(voice)) return this.end(voice, false)
      else if (!voice.turning) output.move(voice)
    }
    if (voice.turning) this.circle(voice)
  }

  private circle(voice: Voice): void {
    this.output.move(voice)
    this.turnTo(voice, (voice.angle + voice.turning) & (TURN - 1))
  }

  /** 0047fed0 */
  private turnTo(voice: Voice, angle: number): void {
    const { data } = this.game.engine
    voice.angle = angle
    voice.across = data.getInt32(this.cosine + 4 * angle, true) >> 15
    voice.ahead = data.getInt32(this.sine + 4 * angle, true) >> 15
  }

  /** Stop a voice (0048b010). At once, loops and chains still play their sample to its end. */
  private end(voice: Voice, fade: boolean): void {
    if (voice.waiting) {
      voice.waiting = false
      voice.over = true
    } else if (fade && this.game.globals.level_flags & GOOD_SOUND) {
      if (!voice.fading) this.output.fade(voice)
      voice.fading = true
    } else if (voice.flags & FLAG.loop) this.output.finish(voice)
    else if (voice.flags & FLAG.chain) voice.last = true
    else this.output.stop(voice)
  }

  /** May a new voice start? With ten in use the least important one goes (0048abb0). */
  private makeRoom(cue: number, distance: number): boolean {
    let least = Infinity
    let weakest: Voice | undefined
    for (const voice of this.all) {
      if (voice.cue === cue && this.output.now - voice.started < PAUSE) return false
      const far = voice.flags & FLAG.everywhere || !voice.object ? 0 : (127 - voice.near) >> 4
      const lasting = voice.flags & LASTS ? 2 : 1
      const weight = this.weight(voice.priority, far, this.playing(voice.cue) * lasting)
      if (weight <= least) {
        least = weight
        weakest = voice
      }
    }
    if (this.all.length < VOICES) return true
    const far = distance < 0 ? 0 : (127 - nearness(distance)) >> 4
    if (this.weight(this.entry.priority, far, this.playing(cue)) < least) return false
    this.end(weakest!, false)
    return true
  }

  private weight(priority: number, far: number, copies: number): number {
    return ((((priority << 8) >> far) << 10) >>> 0) >>> copies
  }

  /** Where the object is heard from (0048b100). False: too far away. */
  private place(voice: Voice): boolean {
    const { thing, tribe } = this
    if (!voice.object) {
      voice.volume = 0
      return false
    }
    const distance = this.distance(voice.cue)
    if (distance < 0) {
      voice.volume = 0
      voice.side = MIDDLE
      return false
    }
    const own = (voice.full * Math.floor((RANGE - distance) / STEP)) >> 16
    voice.volume = Math.round(own * (1 - this.quiet))
    voice.near = nearness(distance)
    const [x, y] = [short(this.x - thing.x), short(thing.y - this.y)]
    const angle = (angleOf(x, y) - tribe.camera_angle - QUARTER) & (TURN - 1)
    voice.side = (angle < HALF_TURN ? angle : TURN - 1 - angle) >> 3
    return true
  }

  /** Square of the way from the listener to `thing`, -1 if it is out of range (0048b2c0). */
  private distance(cue: number): number {
    const { game, tribe, thing } = this
    const { engine, globals } = game
    this.at(tribe, this.tribes + globals.player_tribe * this.tribeSize)
    const turn = 4 * (tribe.camera_angle & 2047)
    const step = (table: number) => (engine.data.getInt32(table + turn, true) * BEHIND) >> 16
    this.x = tribe.camera_x + step(this.sine)
    this.y = tribe.camera_y + step(this.cosine)
    const [dx, dy] = [short(thing.x - this.x), short(thing.y - this.y)]
    const distance = dx * dx + dy * dy
    if (distance <= RANGE) return distance
    return cue === YES && thing.address === tribe.shaman ? FARTHEST_YES : -1
  }

  private get kind(): number {
    return (this.thing.class << 8) | this.thing.model
  }

  /** Puts `thing` on a living object. */
  private find(id: number): boolean {
    const { engine, globals } = this.game
    const address = engine.data.getUint32(globals.object_by_id + 4 * id, true)
    if (!address) return false
    const { flags2, class: kind } = this.at(this.thing, address)
    return !(flags2 & GONE) && kind !== 0
  }

  private rowOf(cue: number): number {
    if (cue < OWN_CUE) return this.table + cue * this.cueSize
    if (this.own === undefined) {
      this.own = this.game.engine.allocate(this.cueSize)
      this.at(this.entry, this.own)
      Object.assign(this.entry, { start_frame: AT_ONCE, count: 1, priority: 64, volume: 100 })
    }
    return this.own
  }

  private at<View extends { address: number }>(view: View, address: number): View {
    view.address = address
    return view
  }
}

/** 127 at the listener, 0 where hearing ends. */
const nearness = (distance: number) => (Math.floor((RANGE - distance) / STEP) * 127) >> 16

/** The short way around the map. */
const short = (way: number) => (way << 16) >> 16

/** A view whose address can change. */
function movable<View extends object>(view: View): Writable<View> {
  return Object.create(view, { address: { value: 0, writable: true } })
}
type Writable<View> = { -readonly [Field in keyof View]: View[Field] }
