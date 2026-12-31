import type { Game } from '../../bridge/game.ts'
import { GLOBE } from '../../bridge/situation.ts'
import type { CameraMan } from './camera.ts'
import { HIGHER, NEARER } from './keys.ts'

/**
 * Numbers of the views: near, normal, high. For flights of scripts the original also shows what lies
 * between them, by a number from -1 to 1 in parts of WHOLE.
 */
const VIEWS = [3, 0, 2]
const WHOLE = 0x4000
/** `change_display_setting`: one of the views. With 1 as the last argument at once. */
const VIEW = 12
/** What of `change_display_setting` leads to another view: one by its number, or the next one. */
const SETS_VIEW = [VIEW, 15]
/** Part by which the way between two fingers changes before it counts. */
const STARTS = 0.08
/** So far beyond the highest view the world view opens, and with so much of a pinch it closes. */
const [BEYOND, CLOSES] = [0.35, 1.25]
/** Ticks until the nearest view is reached after the fingers have let go. */
const SETTLES = 8

/** Two fingers, nearer to each other or farther apart, change the view without steps. */
export class Pinch {
  private readonly game: Game
  private readonly camera: CameraMan
  /** Carries something out in the next tick, `always` even while the input is locked. */
  private readonly later: (act: () => void, always?: boolean) => void
  /** The way between the fingers when it began, 0 without a pinch, and the place of the view then. */
  private from = 0
  private start = 0
  private counts = false
  /** The place that the fingers want, and the one that is shown, if it is none of the views. */
  private wanted = 0
  private shown: number | undefined
  /** Ticks that are left on the way to a view without fingers, and an action after that. */
  private left = 0
  private after = 0

  constructor(game: Game, camera: CameraMan, later: Pinch['later']) {
    this.game = game
    this.camera = camera
    this.later = later
    // The engine has a view of its own now, for example for the Armageddon
    game.mod().hook('change_display_setting', {
      before: ({ args }) => {
        if (SETS_VIEW.includes(args[0]!)) this.forget()
      },
    })
  }

  begin(way: number): void {
    this.from = way
    this.counts = false
    if (this.camera.isFree) this.start = this.camera.zoom.z
  }

  /** The fingers are so far apart now. */
  move(way: number): void {
    const { globals } = this.game
    if (!this.from || this.camera.isGuided) return
    const share = way / this.from
    if (globals.draw_mode === GLOBE) {
      if (share < CLOSES) return
      this.from = 0
      return this.later(() => this.game.action(NEARER))
    }
    if (this.camera.isFree) return this.camera.pinch(this.start - Math.log2(share))
    if (!this.counts) {
      const now = this.shown ?? VIEWS.indexOf(globals.vconfig_index_start) - 1
      if (Math.abs(share - 1) < STARTS || globals.view_change_left || now < -1) return
      this.counts = true
      this.from *= share > 1 ? 1 + STARTS : 1 - STARTS
      this.start = this.wanted = now
      this.left = 0
    }
    // Twice as far apart is twice as large: that is the way from one view to the next
    const place = this.start - Math.log2(way / this.from)
    this.wanted = Math.min(Math.max(place, -1), 1)
    if (place < 1 + BEYOND) return
    this.end()
    this.left = 1
    this.after = HIGHER
  }

  /** The fingers let go: on to the nearest view. */
  end(): void {
    this.from = 0
    if (!this.counts) return
    this.counts = false
    this.wanted = Math.round(this.wanted)
    this.left = SETTLES
  }

  forget(): void {
    this.from = this.left = this.after = 0
    this.counts = false
    this.shown = undefined
  }

  /** Before each tick. */
  tick(): void {
    const { engine, globals } = this.game
    const { wanted, counts, left, after, shown = wanted } = this
    if (!counts && !left) return
    if (globals.view_change_left || globals.draw_mode === GLOBE) return this.forget()
    if (left === 1) {
      this.forget()
      // Always, or the view would stay between two for good
      this.later(() => engine.call('change_display_setting', VIEW, VIEWS[wanted + 1]!, 1), true)
      if (after) this.later(() => this.game.action(after))
      return
    }
    const place = counts ? wanted : wanted + (shown - wanted) * (1 - 1 / left)
    if (!counts) this.left--
    if (place === this.shown) return
    this.shown = place
    const share = Math.round(place * WHOLE)
    this.later(() => {
      // This is the normal view, and the others start from it
      engine.call('camera_config', 0, WHOLE)
      if (share) engine.call('camera_config', share, WHOLE)
    }, true)
  }
}
