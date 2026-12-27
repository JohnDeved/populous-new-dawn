import { cell, near, type Quick } from './quick.ts'

const [BRAVE, SHAMAN] = [2, 7]
const [BLAST, SWARM] = [2, 5]
const [BUILDING, TOWER] = [2, 4]
const CHUMARA = 2

/** Crisis of Faith. Get to the Chumara Shaman before her first Convert. */
export function winThree(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(`${String(p.turn).padStart(6)} ${what}`)
  }
  const walk = (x: number, y: number, more = false) => {
    const to = cell(x, y)
    p.go(to, 2000)
    p.order(p.at(to, 450), 8, more)
  }

  // Queue the bend in the road. A direct order takes a detour along the bank.
  p.until(() => p.free && p.turn >= 20)
  p.kind(BRAVE)
  walk(17, 71, true)
  walk(14, 61)
  say(`${p.selected().length} Braves go south`)
  p.charge(SWARM, false)
  p.drop()
  p.until(() => p.turn >= 54)
  p.her()
  walk(15, 61, true)
  walk(120, 47)
  say('The Shaman follows')

  // Turn west just before the bend. The builders stand at the foot of the mountain.
  p.until(() => p.turn >= 165)
  p.kind(BRAVE)
  walk(116, 48)

  // Only three can fight her at once. The rest can reach the builders before the tower opens.
  p.until(() => p.turn >= 260)
  const pass = cell(126.5, 50.5)
  const [first, ...others] = near(p.braves(), pass).slice(0, 3)
  if (first) {
    p.go(first, 1100)
    p.pick(first)
    for (const one of others) p.add(one)
    p.go(pass, 2000)
    const enemy = p.people(CHUMARA, SHAMAN).find(one => p.visible(one))
    if (enemy) {
      p.order(p.on(enemy), 8)
      say(`${p.selected().length} intercept their Shaman`)
    }
  }

  // The builders come back to the same tower for each log. Blast it as they gather.
  p.go(cell(118, 47), 1200)
  // Share the mana again before Blast fills up.
  p.until(() => p.turn >= 350)
  p.charge(SWARM, true)
  for (const turn of [421, 436, 451]) {
    p.until(() => p.turn >= turn)
    const tower = p.things(BUILDING, TOWER, CHUMARA).find(one => p.visible(one))
    if (!tower) break
    p.go(tower, 1800)
    if (p.cast(BLAST, p.on(tower), 8)) say('Blast at the builders')
    else p.drop()
  }
  // A missed interception can leave her free to Convert a second army.
  p.until(() => p.won || p.turn >= 1200, 4000)
}
