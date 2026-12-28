/** Where a speedrun leaves followers idle. One sample per follower when the tribe earns mana. */
import type { Game } from '../game/game.ts'
import { LOCKED } from '../game/situation.ts'

const BRAVE = 2
const MODELS = ['Brave', 'Warrior', 'Preacher', 'Spy', 'Firewarrior']
/** About 42 seconds of play. */
const WINDOW = 500

export class Activity {
  readonly rows = MODELS.map(name => ({
    name,
    payouts: 0,
    idle: 0,
    missed: 0,
    byWindow: new Map<number, number>(),
  }))
  automatic = 0

  /** Use the amount returned by the rules. Even a Preacher on duty can have no listeners. */
  watch(game: Game): () => void {
    const { globals, state, rules } = game
    return game.hooks.add('person_mana', {
      after: ({ person, mana_out }) => {
        if (person.tribe !== 0) return
        const row = this.rows[person.model - BRAVE]
        if (!row) return
        const busy = person.model === BRAVE ? globals.mana_busy_braves : globals.mana_busy_specials
        const missing = busy - rules.data.getInt32(mana_out, true)
        if (state.armageddon || globals.level_flags_1 & LOCKED || globals.message_box_state) {
          this.automatic += Math.max(0, missing)
          return
        }
        row.payouts++
        if (missing <= 0) return
        row.idle++
        row.missed += missing
        const from = Math.floor(state.turn / WINDOW) * WINDOW
        row.byWindow.set(from, (row.byWindow.get(from) ?? 0) + 1)
      },
    })
  }

  show(until: number): void {
    console.log('    Idle payouts while in control, by follower type')
    for (const { name, payouts, idle, missed, byWindow } of this.rows) {
      if (!payouts) continue
      const peak = [...byWindow].toSorted((a, b) => b[1] - a[1])[0]
      const when = peak
        ? `, most in turns ${peak[0]}–${Math.min(peak[0] + WINDOW - 1, until)} (${peak[1]})`
        : ''
      console.log(`      ${name}  ${idle}/${payouts}, ${missed} base mana missed${when}`)
    }
    console.log(`    During locks, messages and Armageddon, ${this.automatic} base mana missed`)
  }
}
