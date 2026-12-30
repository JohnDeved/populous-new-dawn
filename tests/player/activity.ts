/** Where a speedrun leaves followers idle. One sample per follower when the tribe earns mana. */
import type { Game } from '../../bridge/game.ts'
import { LOCKED } from '../../bridge/situation.ts'

const BRAVE = 2
const MODELS = ['Brave', 'Warrior', 'Preacher', 'Spy', 'Firewarrior']
/** About 42 seconds of play. */
const WINDOW = 500

type Wait = { from: number; to: number; x: number; y: number; payouts: number }

export class Activity {
  /** Where to look in Watch for one Brave left without work. */
  longest?: Wait
  readonly rows = MODELS.map(name => ({
    name,
    payouts: 0,
    idle: 0,
    missed: 0,
    byWindow: new Map<number, number>(),
  }))
  automatic = 0

  /** Use the amount returned by the engine. Even a Preacher on duty can have no listeners. */
  watch(game: Game): () => void {
    const { globals, state, engine } = game
    const waiting = new Map<number, Wait>()
    // A newborn can inherit another Brave's number by the very next payout.
    const forget = game.hooks.add('free_object', {
      before: ({ object }) => {
        waiting.delete(object.id)
      },
    })
    const stop = game.hooks.add('person_mana', {
      after: ({ person, mana_out }) => {
        if (person.tribe !== 0) return
        const row = this.rows[person.model - BRAVE]
        if (!row) return
        const busy = person.model === BRAVE ? globals.mana_busy_braves : globals.mana_busy_specials
        const missing = busy - engine.data.getInt32(mana_out, true)
        if (state.armageddon || globals.level_flags_1 & LOCKED || globals.message_box_state) {
          this.automatic += Math.max(0, missing)
          return
        }
        row.payouts++
        if (missing <= 0) return
        if (person.model === BRAVE) {
          const { turn } = state
          let wait = waiting.get(person.id)
          // A busy payout, a lock or time away from the tribe breaks the run.
          if (!wait || turn - wait.to !== globals.mana_turn_mask + 1) {
            wait = { from: turn, to: turn, x: person.x >> 9, y: person.y >> 9, payouts: 0 }
            waiting.set(person.id, wait)
          }
          wait.to = turn
          wait.payouts++
          if (!this.longest || wait.payouts > this.longest.payouts) this.longest = wait
        }
        row.idle++
        row.missed += missing
        const from = Math.floor(state.turn / WINDOW) * WINDOW
        row.byWindow.set(from, (row.byWindow.get(from) ?? 0) + 1)
      },
    })
    return () => {
      stop()
      forget()
    }
  }

  /** Lines for people. */
  tell(until: number): string[] {
    const lines: string[] = []
    lines.push('    Idle payouts while in control, by follower type')
    for (const { name, payouts, idle, missed, byWindow } of this.rows) {
      if (!payouts) continue
      const peak = [...byWindow].toSorted((a, b) => b[1] - a[1])[0]
      const when = peak
        ? `, most in turns ${peak[0]}–${Math.min(peak[0] + WINDOW - 1, until)} (${peak[1]})`
        : ''
      lines.push(`      ${name}  ${idle}/${payouts}, ${missed} base mana missed${when}`)
    }
    if (this.longest) {
      const { from, to, x, y, payouts } = this.longest
      lines.push(
        `    Longest Brave wait began at (${x},${y}), turns ${from}–${to} (${payouts} idle payouts)`
      )
    }
    lines.push(`    During locks, messages and Armageddon, ${this.automatic} base mana missed`)
    return lines
  }
}
