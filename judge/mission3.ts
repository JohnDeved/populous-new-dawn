import { apart } from './eye.ts'
import { cell, near, type Quick } from './quick.ts'

const [BRAVE, SHAMAN] = [2, 7]
const [BLAST, SWARM] = [2, 5]
const [BUILDING, TOWER] = [2, 4]
const [SWIMS, DYING, HOUSED] = [2, 3, 21]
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

  // Put the mana into Blast while the Braves gather at the circle.
  p.until(() => p.free && p.turn >= 1)
  p.charge(SWARM, false)

  // Queue the bend in the road. A direct order takes a detour along the bank.
  p.until(() => p.free && p.turn >= 20)
  p.kind(BRAVE)
  walk(18, 72, true)
  walk(14, 61)
  say(`${p.selected().length} Braves go south`)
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

  // Resume Swarm just before the first shot. The fourth Blast will charge during the fight.
  p.go(cell(118, 47), 1200)
  p.until(() => p.turn >= 380)
  p.charge(SWARM, true)

  // Catch the first builders as they bring logs to the unfinished tower.
  p.until(() => p.turn >= 421)
  const tower = p.things(BUILDING, TOWER, CHUMARA).find(one => p.visible(one))
  if (tower) {
    p.go(tower, 1800)
    if (p.cast(BLAST, p.on(tower), 8)) say('Blast at the builders')
    else p.drop()
  }

  // Aim at the builders on the hill. Blast follows a person even as he falls.
  const builders = () =>
    p
      .people(CHUMARA, BRAVE)
      .filter(one => p.visible(one) && ![SWIMS, DYING, HOUSED].includes(one.state))
  for (const turn of [435, 448]) {
    p.until(() => p.turn >= turn)
    const id = builders().toSorted((a, b) => b.y - a.y)[0]?.id
    if (id === undefined) break
    const follow = () => {
      const current = builders().find(one => one.id === id)
      return current && p.on(current)()
    }
    if (p.cast(BLAST, follow, 8)) say('Blast the builder on the hill')
    else p.drop()
  }

  // The last one is out of range. Aim just south of his path so he crosses the wave.
  const edge = cell(116.8, 47.5)
  p.go(edge, 1800)
  p.until(() => p.turn >= 460)
  if (builders().some(one => apart(one, edge) < 3 * 512)) {
    if (p.cast(BLAST, p.at(edge, 300), 8)) say('Blast beside the path')
    else p.drop()
  }

  // A missed interception can leave her free to Convert a second army.
  p.until(() => p.won || p.turn >= 1200, 4000)
}
