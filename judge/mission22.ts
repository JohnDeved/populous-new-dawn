import { LOST } from '../game/situation.ts'
import { apart, type Place } from './eye.ts'
import { cell, near, type Quick, type Thing } from './quick.ts'

const [PERSON, BUILDING, VEHICLE, SCENERY] = [1, 2, 4, 5]
const [BOAT, HEAD] = [1, 9]
const [BLAST, LIGHTNING, SWARM, HYPNOTISE, FIRESTORM, ERODE, SWAMP, ANGEL, EARTHQUAKE, VOLCANO] = [
  2, 3, 5, 7, 8, 10, 11, 13, 14, 16,
]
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
  ['wait', 16],
  ['wait', 16],
  ['wait', 16],
  ['person', 10.9, 10.7, BLAST],
  ['person', 11.4, 10.3, BLAST],
  ['wait', 16],
]
/** Fetch the 600,000 mana on the islet and sail on */
const ISLET: Step[] = [
  ['wait', 18],
  ['sail', 119, 20.5],
  ['pray', 119.5, 24.5],
  ['wait', 38],
  ['board', 119, 20.5],
  ['charge', ANGEL, 1],
  ['wait', 18],
  ['sail', 113, 33],
  ['sail', 99, 36],
]
/** Sink the Chumara village. The second Angel stays for the survivors */
const CHUMARA: Step[] = [
  ['walk', 105.2, 38.6],
  ['walk', 97.1, 37.5],
  ['walk', 101.4, 43.2],
  ['ground', 102.2, 46.8, EARTHQUAKE],
  ['walk', 101.2, 45.7],
  ['walk', 98.1, 44.4],
  ['walk', 96.6, 44.9],
  ['ground', 99.5, 44.3, ANGEL],
  ['walk', 94.5, 38],
  ['ground', 91.1, 46.8, EARTHQUAKE],
  ['walk', 93, 45.6],
  ['ground', 87.3, 43, ERODE],
  ['walk', 91.5, 43.3],
  ['ground', 87.7, 45, VOLCANO],
  ['walk', 97.9, 45.1],
  ['wait', 16],
  ['walk', 96.6, 47.6],
  ['walk', 97.1, 42],
  ['walk', 100.2, 42.2],
  ['wait', 16],
  ['walk', 99.6, 39.3],
  ['walk', 96.2, 38.1],
  ['walk', 102.2, 36.6],
  ['walk', 93.2, 39.1],
  ['walk', 95.8, 34.7],
  ['wait', 16],
  ['wait', 16],
  ['person', 96, 45.8, SWARM],
]
/** Sail to the Matak */
const CROSSING: Step[] = [
  ['board', 101, 42],
  ['wait', 60],
  ['board', 101, 42],
  ['charge', LIGHTNING, 1],
  ['charge', BLAST, 1],
  ['charge', ANGEL, 0],
  ['sail', 120, 51],
]
/** Burn the Matak coast from the Boat and land */
const MATAK: Step[] = [
  ['wait', 16],
  ['walk', 120, 55.5],
  ['walk', 123.8, 52.6],
  ['wait', 16],
  ['walk', 121.2, 56],
  ['walk', 121.3, 59.4],
  ['house', 5.5, 62.6, LIGHTNING],
  ['ground', 4.1, 63, FIRESTORM],
  ['person', 127.9, 63.1, HYPNOTISE],
  ['house', 2.5, 58.4, SWARM],
  ['walk', 122, 64.2],
  ['ground', 3.2, 60.2, FIRESTORM],
  ['wait', 16],
  ['walk', 10, 64],
  ['walk', 3, 67],
  ['walk', 6, 62],
  ['walk', 10, 64],
  ['walk', 7.9, 63.1],
  ['person', 10.8, 66.1, SWAMP],
  ['person', 15.6, 68.2, LIGHTNING],
  ['walk', 10, 64],
  ['wait', 16],
  ['walk', 5.9, 61.7],
  ['walk', 9.4, 69.1],
  ['walk', 10.7, 70.4],
  ['walk', 5, 65.8],
  ['walk', 3.1, 70.4],
  ['walk', 0.7, 63.3],
  ['walk', 9.7, 65.7],
  ['ground', 13, 61.4, ERODE],
  ['walk', 10.3, 62.1],
  ['wait', 16],
  ['person', 6.5, 56.5, SWAMP],
  ['walk', 11.3, 61.4],
  ['person', 14.4, 58.9, BLAST],
  ['wait', 16],
  ['house', 15.5, 53.6, SWARM],
  ['walk', 7.7, 65],
  ['walk', 4.4, 59.9],
  ['walk', 12.7, 59.7],
  ['walk', 4.4, 59.9],
  ['wait', 16],
  ['person', 9.5, 54.5, SWAMP],
  ['person', 9.3, 54, BLAST],
  ['wait', 16],
  ['wait', 16],
  ['walk', 8.4, 59.4],
  ['walk', 4.8, 56.4],
  ['walk', 8.8, 63.3],
  ['wait', 16],
  ['walk', 6.3, 65.9],
  ['walk', 6.3, 61.6],
  ['walk', 7, 62.1],
  ['wait', 16],
  ['walk', 7.9, 62.2],
  ['wait', 16],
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
      find = p.on(target)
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
