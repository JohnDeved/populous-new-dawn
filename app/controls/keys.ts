import type { Game } from '../../game/game.ts'
import { BACK, FAST, FORWARD, LEFT, merge, RIGHT, TURN_LEFT, TURN_RIGHT } from './hands.ts'

/** Keys that move the camera by their place on the keyboard, with the original's numbers. */
const KEYS: Record<string, number> = {
  ArrowUp: 0xc8,
  ArrowDown: 0xd0,
  ArrowLeft: 0xcb,
  ArrowRight: 0xcd,
  Delete: 0xd3,
  PageDown: 0xd1,
  Numpad2: 0x50,
  Numpad4: 0x4b,
  Numpad6: 0x4d,
  Numpad7: 0x47,
  Numpad8: 0x48,
  Numpad9: 0x49,
}

/** Actions of the original's key table. Ctrl and an option swap sideways and turning. */
const [UP, DOWN, SIDE_LEFT, SIDE_RIGHT, ROUND_LEFT, ROUND_RIGHT] = [1, 2, 3, 4, 5, 6]
const SWAPPED = [0, UP, DOWN, ROUND_LEFT, ROUND_RIGHT, SIDE_LEFT, SIDE_RIGHT]
/** The same for the keypad, never swapped. */
const [PAD_LEFT, PAD_RIGHT, PAD_ROUND_LEFT, PAD_ROUND_RIGHT] = [199, 200, 201, 202]

/** Keys that the original does not have. */
const EXTRA: Record<string, number> = { KeyQ: PAD_ROUND_LEFT, KeyE: PAD_ROUND_RIGHT }
const WASD: Record<string, number> = { KeyW: UP, KeyS: DOWN, KeyA: PAD_LEFT, KeyD: PAD_RIGHT }

/** Bits of `level_flags`. */
const [FLIP_ROTATION, ROTATION] = [0x80000, 0x200000]
/** `pointer_tool` while a text is typed. */
const TYPES = 4
/** Bits of `held_input_flags` that keep the camera still. */
const KEEPS_STILL = 0x29
/** `draw_mode` in the world view. */
const GLOBE = 2

/** The keys that are down, and what they ask of the camera. */
export class Keys {
  /** The player's option: W, A, S and D move the camera instead of what they do else. */
  wasd = false
  private readonly game: Game
  private readonly down = new Set<string>()
  /** Action by key, from the original's table. */
  private readonly actions = new Map<string, number>()

  constructor(game: Game) {
    this.game = game
  }

  /** The table lies in memory once a mission does. */
  mission(): void {
    const { rules } = this.game
    const moves = rules.address('move_camera_by_key')
    const table = this.game.list('default_key_bindings', 'key_binding')
    for (const [key, number] of Object.entries(KEYS)) {
      const row = table.find(({ key: other, condition }) => other === number && condition === moves)
      if (row) this.actions.set(key, row.action)
    }
    this.release()
  }

  /** A key goes down or up. True if it moves the camera. */
  press(key: string, down: boolean): boolean {
    if (down) this.down.add(key)
    else this.down.delete(key)
    return this.action(key) > 0
  }

  /** All keys up: the window lost them, or the rules lock the input. */
  release(): void {
    this.down.clear()
  }

  /** What the keys ask of the camera now, as the original finds it (004ae200). */
  movement(): number {
    const { pointer_tool, held_input_flags, level_flags, draw_mode } = this.game.globals
    if (!this.down.size || pointer_tool === TYPES || held_input_flags & KEEPS_STILL) return 0
    const swaps = this.either('ControlLeft', 'ControlRight') !== Boolean(level_flags & ROTATION)
    const fast = this.either('ShiftLeft', 'ShiftRight') ? FAST : 0
    let bits = 0
    for (const key of this.down) {
      const action = this.action(key)
      switch (swaps ? (SWAPPED[action] ?? action) : action) {
        case UP:
          bits = merge(bits, FORWARD) | fast
          break
        case DOWN:
          bits = merge(bits, BACK) | fast
          break
        case SIDE_LEFT:
        case PAD_LEFT:
          bits = merge(bits, LEFT) | fast
          break
        case SIDE_RIGHT:
        case PAD_RIGHT:
          bits = merge(bits, RIGHT) | fast
          break
        case ROUND_LEFT:
        case PAD_ROUND_LEFT:
          bits = merge(bits, round(LEFT, draw_mode, level_flags))
          break
        case ROUND_RIGHT:
        case PAD_ROUND_RIGHT:
          bits = merge(bits, round(RIGHT, draw_mode, level_flags))
      }
    }
    return bits
  }

  private action(key: string): number {
    return this.actions.get(key) ?? EXTRA[key] ?? (this.wasd ? WASD[key] : undefined) ?? 0
  }

  private either(left: string, right: string): boolean {
    return this.down.has(left) || this.down.has(right)
  }
}

/** Turning. The world view only moves sideways instead. */
function round(way: number, drawMode: number, flags: number): number {
  if (drawMode === GLOBE) return way
  return (way === LEFT) === !(flags & FLIP_ROTATION) ? TURN_LEFT : TURN_RIGHT
}
