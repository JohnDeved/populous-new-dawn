import { LOST } from '../game/situation.ts'
import { apart, type Place } from './eye.ts'
import { cell, near, type Quick, type Thing } from './quick.ts'

const [PERSON, BUILDING, VEHICLE, SCENERY] = [1, 2, 4, 5]
const [BOAT, HEAD] = [1, 9]
const [
  BLAST,
  LIGHTNING,
  TORNADO,
  SWARM,
  HYPNOTISE,
  FIRESTORM,
  ERODE,
  SWAMP,
  ANGEL,
  EARTHQUAKE,
  VOLCANO,
] = [2, 3, 4, 5, 7, 8, 10, 11, 13, 14, 16]
const [SWIMS, DYING, HOUSED] = [2, 3, 21]

/**
 * One order. x and y are cells.
 *
 * - walk, sail: go there. Only sail waits for her to arrive
 * - pray, board: at the nearest Stone Head, the nearest Boat
 * - ground, person, house: cast on this place, or on the nearest enemy or enemy building
 * - wait: x turns
 * - charge: spell x, on for y = 1
 */
type Step = [
  what: 'walk' | 'sail' | 'pray' | 'board' | 'ground' | 'person' | 'house' | 'wait' | 'charge',
  x: number,
  y?: number,
  spell?: number,
]

/** Past the Dakini to their Boat. The Angel stays behind and hunts them */
const DAKINI: Step[] = [
  ['walk', 5, 15],
  ['walk', 16.5, 12.5],
  ['board', 19.9, 11.9],
  ['wait', 16],
  ['house', 8.6, 7.5, LIGHTNING],
  ['ground', 5.4, 15.3, ANGEL],
  ['person', 2.4, 11.3, HYPNOTISE],
  ['wait', 16],
  ['person', 10.3, 10.9, HYPNOTISE],
  ['walk', 10, 13],
  ['person', 7.5, 2.5, LIGHTNING],
  ['board', 19.8, 11.8],
  ['wait', 72],
]
/** Fetch the 600,000 mana on the islet and sail on */
const ISLET: Step[] = [
  ['wait', 6],
  ['walk', 22.6, 20.8],
  ['wait', 17],
  ['walk', 8.8, 27.8],
  ['wait', 39],
  ['sail', 118.9, 20],
  ['pray', 119.5, 24.5],
  ['wait', 33],
  ['board', 119, 20.5],
  ['charge', ANGEL, 1],
  ['wait', 15],
  ['walk', 113.2, 32.9],
  ['wait', 2],
  ['sail', 101.7, 41.2],
]
/** Sink the Chumara village. The second Angel stays for the survivors */
const CHUMARA: Step[] = [
  ['walk', 106.9, 42.5],
  ['walk', 100.1, 45.6],
  ['person', 101.8, 49.4, HYPNOTISE],
  ['wait', 16],
  ['walk', 98.8, 47.9],
  ['walk', 104.2, 42.2],
  ['wait', 32],
  ['ground', 93.9, 50.5, EARTHQUAKE],
  ['ground', 94.1, 49.1, EARTHQUAKE],
  ['wait', 16],
  ['walk', 92.7, 46.9],
  ['walk', 94, 43.5],
  ['walk', 92, 47],
  ['walk', 91.7, 43.7],
  ['ground', 88.8, 46.2, VOLCANO],
  ['ground', 89.8, 45.1, ANGEL],
]
/** Sail to the Matak */
const CROSSING: Step[] = [
  ['board', 101, 42],
  ['wait', 62],
  ['board', 101, 42],
  ['walk', 109.2, 48.4],
  ['charge', LIGHTNING, 1],
  ['charge', ANGEL, 0],
  ['sail', 125.1, 66],
]
/** Burn the Matak coast from the Boat and land */
const MATAK: Step[] = [
  ['walk', 4, 66],
  ['house', 5.5, 62.6, LIGHTNING],
  ['ground', 5.1, 63.6, FIRESTORM],
  ['person', 3.1, 60.3, SWARM],
  ['wait', 16],
  ['walk', 5.7, 61.7],
  ['ground', 6.6, 59.8, FIRESTORM],
  ['person', 4, 58.4, LIGHTNING],
  ['ground', 8.1, 60.5, ERODE],
  ['person', 10.2, 59.9, SWARM],
  ['walk', 2.1, 69.5],
  ['house', 12.5, 57.6, SWARM],
  ['ground', 7.3, 58.5, SWAMP],
  ['walk', 9.2, 62.2],
  ['wait', 32],
  ['person', 11.9, 60.8, SWAMP],
  ['walk', 5.9, 69.5],
  ['wait', 16],
  ['walk', 2.5, 68.9],
  ['wait', 16],
  ['ground', 9.4, 58.3, ERODE],
  ['person', 8, 59, BLAST],
  ['wait', 32],
  ['house', 12.5, 57.6, TORNADO],
  ['walk', 10.8, 59.8],
  ['walk', 10.8, 59.7],
  ['walk', 3.2, 64.3],
  ['house', 18.5, 63.6, TORNADO],
  ['person', 11.4, 63.8, SWAMP],
  ['walk', 8.5, 59.1],
  ['walk', 8.7, 56.3],
  ['walk', 10.2, 55.6],
  ['house', 15.5, 53.6, TORNADO],
  ['walk', 10.8, 53],
  ['person', 15.5, 55.5, BLAST],
  ['wait', 16],
  ['person', 3.2, 55.5, BLAST],
  ['wait', 16],
  ['walk', 14.3, 53.5],
  ['walk', 14.6, 56.4],
  ['person', 15.8, 57.2, SWARM],
  ['walk', 14.6, 56.1],
  ['walk', 17.5, 58.9],
]

function hands(p: Quick) {
  const over = () => p.won || !p.shaman() || !!(p.game.globals.session_flags & LOST)
  const pause = (turns: number, ready: () => unknown = () => false) => {
    const end = p.turn + turns
    p.until(() => p.turn >= end || over() || ready(), 4 * turns + 40)
  }
  // The portrait selects her wherever she is. Deselect only after the order has arrived.
  const send = (to: Place, find: ReturnType<Quick['at']>) => {
    p.drop()
    p.her()
    if (!p.selected().length) p.her()
    p.go(to, 1200)
    p.order(find, 5)
    p.until(() => p.shaman()?.order_state, 5)
    p.wait(4)
    p.drop()
    pause(8)
  }
  const cast = (what: string, to: Place, spell: number) => {
    if (!p.shots(spell)) return
    let find = p.at(to, 400)
    if (what === 'ground') p.go(to, 1300)
    else {
      const all: Thing[] =
        what === 'house'
          ? p.things(BUILDING).filter(o => o.tribe > 0)
          : p.things(PERSON).filter(o => o.tribe > 0 && ![SWIMS, DYING, HOUSED].includes(o.state))
      const [target] = near(all, to)
      if (!target || apart(target, to) > 4 * 512) return
      // Covered or gone: aim at the ground there, never at whatever lies under the pointer.
      const { id } = target
      const seen = p.on(target)
      const ground = p.at(to, 400)
      find = () => (target.id === id ? (seen() ?? p.at(target, 400)()) : undefined) ?? ground()
      p.go({ x: target.x, y: target.y }, 1300)
    }
    p.cast(spell, find, 4)
    p.drop()
    pause(10)
  }
  const step = ([what, x, y = 0, spell = 0]: Step) => {
    if (over()) return
    const to = cell(x, y)
    if (what === 'wait') pause(x)
    else if (what === 'charge') p.charge(x, y === 1)
    else if (what === 'walk') send(to, p.at(to, 400))
    else if (what === 'sail') {
      send(to, p.at(to, 400))
      pause(300, () => {
        const she = p.shaman()
        return !she?.order_state || apart(she, to) < 1500
      })
    } else if (what === 'pray' || what === 'board') {
      const all = what === 'pray' ? p.things(SCENERY, HEAD) : p.things(VEHICLE, BOAT)
      const [target] = near(all, to)
      if (target) send(target, p.on(target))
    } else cast(what, to, spell)
  }
  return { over, pause, step }
}

/** Solo. The near Stone Head gives her every spell. She sails to both far villages with them. */
export function winTwentyTwo(p: Quick, show = false): void {
  const { over, pause, step } = hands(p)
  const play = (what: string, steps: Step[]) => {
    if (show) console.log(String(p.turn).padStart(5), what)
    steps.forEach(step)
  }

  // Leave after 20 turns of prayer. The gift still comes on turn 157.
  const selected = () => {
    p.her()
    return p.selected().length
  }
  if (!p.until(selected, 300)) return
  const first = cell(124.5, 15.5)
  p.go(first, 1300)
  const [head] = near(p.things(SCENERY, HEAD), first)
  if (!head) return
  p.order(p.on(head), 20)
  p.wait(6)
  p.drop()
  p.charge(BLAST, false)
  pause(100 - p.turn)
  play('Past the Dakini to their Boat', DAKINI)
  play('Fetch the 600,000 mana on the islet and sail on', ISLET)
  play('Sink the Chumara village', CHUMARA)
  play('Sail to the Matak', CROSSING)
  play('Burn the Matak coast from the Boat and land', MATAK)
  // The Angels catch the last ones.
  while (!over() && p.turn < 4000) pause(16)
}
