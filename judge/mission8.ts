import type { Records } from '../game/names.ts'
import { LOST } from '../game/situation.ts'
import { apart, type Place } from './eye.ts'
import { cell, near, type Quick } from './quick.ts'

const [BLUE, DAKINI] = [0, 1]
const [BLAST, SWARM, CONVERT] = [2, 5, 17]
const [BRAVE, WARRIOR, PREACHER, SHAMAN] = [2, 3, 4, 7]
const [PERSON, BUILDING, SCENERY, PLAN] = [1, 2, 5, 9]
const [TOWER, TEMPLE] = [4, 5]
const [SWIMS, DYING, HOUSED, CASTS, LISTENS, FIGHTS, STRUCK] = [2, 3, 21, 22, 23, 25, 44]
const FINISHED = 2
const PREACHER_BUTTON = 5

type Target = Records['object'] | Records['person']

/** Continental Divide. Meet the four Dakini Warriors at the pass with a sermon. */
export function winEight(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST)
  const reach = (turn: number) => p.until(() => p.turn >= turn || !playing()) && playing()
  const walk = (to: Place, off = 430) => {
    p.go(to, 1220)
    p.order(p.at(to, off), 5)
  }
  const march = (to: Place) => {
    p.drop()
    p.her()
    walk(to)
  }
  const send = (kind: number, to: Place) => {
    p.kind(kind === PREACHER ? PREACHER_BUTTON : kind)
    walk(to, 500)
  }
  const builders = () => {
    p.kind(BRAVE)
    p.until(() => p.selected().length, 10)
  }
  const convert = (to: Place) => {
    p.go(to, 1460)
    p.cast(CONVERT, p.at(to, 300), 5)
    p.drop()
  }

  // Catch the first group of wild people. Queue a tree before the Temple plan.
  if (!p.until(() => p.free)) return
  convert(cell(95.5, 93.5))
  if (!p.build(TEMPLE, cell(104.5, 94.5))) return
  const site = () => p.things(PLAN, undefined, BLUE)[0]
  if (!p.until(site, 200)) return
  const plan = site()!
  const grove = cell(104.5, 97.5)
  p.go(grove, 1600)
  const trees = p.things(SCENERY).filter(one => one.model < 7 && p.visible(one))
  const tree = near(trees, grove)[0]
  if (!reach(43)) return
  builders()
  if (tree && p.visible(tree)) p.order(p.on(tree), 12, true)
  p.go(plan, 1100)
  p.order(p.at(plan, 450), 8)
  say('Bring wood and build the Temple')
  p.drop()

  // Give all mana to Convert. Order the second shot on the move across the inlet.
  p.charge(BLAST, false)
  if (!reach(80)) return
  march(cell(113, 91))
  if (!reach(140)) return
  p.go(cell(124, 78), 800)
  convert(cell(122, 80))
  if (!reach(230)) return
  march(cell(115, 94))
  if (!reach(295)) return
  p.go(cell(123, 101), 700)
  convert(cell(120, 102))
  p.charge(BLAST, true)
  p.charge(CONVERT, false)
  p.charge(SWARM, true)
  march(cell(118.5, 3.5))
  say('The Shaman takes the ridge')

  const temple = () => p.things(BUILDING, TEMPLE, BLUE).find(one => one.state === FINISHED)
  if (!p.until(temple, 3300)) return
  const school = temple()!
  const pass = cell(120, 11)
  p.go(school, 1200)
  builders()
  p.order(p.on(school), 12, true)
  walk(pass)
  say('Train and cross the pass')
  const preachers = () => p.people(BLUE, PREACHER)
  if (!p.until(() => preachers().length)) return
  send(PREACHER, pass)
  // Keep Swarm charging through training. The fourth Blast will arrive just after the first shot.
  if (!reach(750)) return
  p.charge(BLAST, false)
  if (!p.until(() => preachers().length >= 3, 2200)) return
  send(BRAVE, pass)
  send(PREACHER, pass)
  p.drop()
  p.go(cell(119, 11), 1050)
  // Check the slope with the Shaman selected. She holds the ridge until the escort arrives.
  if (!reach(1060)) return
  p.her()
  p.go(cell(114, 9), 1220)
  if (!reach(1124)) return
  p.charge(BLAST, true)
  const gate = cell(118, 16)
  if (!reach(1160)) return
  send(BRAVE, gate)
  if (!reach(1200)) return
  const warriors = () => p.people(BLUE, WARRIOR)
  if (warriors().length) send(WARRIOR, gate)
  if (!reach(1240)) return
  send(PREACHER, cell(115, 13))
  say('Send the Preachers toward the builders')

  // Leave listeners to the Preachers. Check the target again as the mouse goes down and up.
  const exposed = (one: Target) =>
    one.tribe === DAKINI &&
    p.visible(one) &&
    (one.class === PERSON
      ? ![SWIMS, DYING, HOUSED, LISTENS, STRUCK].includes(one.state)
      : one.class === BUILDING && one.model <= TOWER && one.state === FINISHED)
  const aim = (one: Target) => {
    const find = p.on(one)
    return () => (exposed(one) ? find() : undefined)
  }
  const attack = (kind: number, one: Target) => {
    p.kind(kind)
    p.go(one, 1550, () => playing() && exposed(one))
    if (exposed(one)) p.order(aim(one), 5)
  }
  const cast = (spell: number, one: Target) => {
    p.go(one, 1800, () => playing() && exposed(one))
    if (!exposed(one)) return
    p.cast(spell, aim(one), 4)
    say(spell === SWARM ? 'Order Swarm at the hut' : 'Order Blast')
    p.drop()
  }
  const front = cell(118, 17)
  const camp = cell(115, 24)
  const circle = cell(123, 12)
  // After the first hut the builders often spread out across the edge of the map.
  const places = [
    circle,
    front,
    cell(1, 18),
    cell(1, 10),
    circle,
    camp,
    front,
    cell(115, 13),
    cell(3, 30),
  ]
  let next = 0
  const last = { target: 0, warriors: 0, braves: 0, aim: 0, move: 0, look: 0, sermon: p.turn }
  while (playing() && p.turn < 4500) {
    const she = p.shaman()
    const army = [...warriors(), ...p.braves()]
    const leader = near(army, front)[0]
    const foes = p.people(DAKINI).filter(exposed)
    const hut = near(p.things(BUILDING, undefined, DAKINI).filter(exposed), front)[0]
    const enemy = foes.find(one => one.model === SHAMAN)
    const nearest = near(foes, leader ?? front)[0]
    const late = p.turn >= 1750
    let target: Target | undefined = nearest ?? hut
    if (hut && (!nearest || !leader || apart(nearest, leader) > 1536)) target = hut
    if (enemy && (!leader || apart(leader, enemy) < 4100)) target = enemy
    if (p.turn > last.look + (target ? 110 : 20)) {
      const to = late ? places[next++ % places.length]! : target ? camp : cell(0, 20)
      p.go(to, 1000, playing)
      last.look = p.turn
      continue
    }
    if (she && ![CASTS, FIGHTS].includes(she.state) && p.turn > last.aim + 20) {
      // Swarm empties the hut. Blast a group before our own people are in the way.
      if (p.shots(SWARM) && hut && (late || apart(hut, she) < 14 * 512)) {
        cast(SWARM, hut)
        last.aim = p.turn
        continue
      }
      if (p.shots(BLAST)) {
        const score = (one: Target) =>
          foes.filter(other => apart(one, other) < 1150).length -
          army.filter(other => apart(one, other) < 850).length * 0.65
        const group = foes
          .filter(one => apart(one, she) < 6 * 512)
          .map(one => ({ one, hits: score(one) }))
          .filter(({ hits }) => hits >= 1)
          .toSorted((a, b) => b.hits - a.hits)[0]?.one
        let shot: Target | undefined = group
        if (!shot && late) shot = hut ?? nearest
        if (enemy && (late || apart(she, enemy) < 6 * 512)) shot = enemy
        if (shot) {
          cast(BLAST, shot)
          last.aim = p.turn
          continue
        }
      }
    }
    if (target) {
      const gap = last.target === target.id ? 92 : 34
      if (warriors().length && p.turn > last.warriors + gap) {
        attack(WARRIOR, target)
        last.warriors = p.turn
        last.target = target.id
        continue
      }
      if (p.braves().length && p.turn > last.braves + gap) {
        attack(BRAVE, target)
        last.braves = p.turn
        last.target = target.id
        continue
      }
      if (preachers().length && p.turn > last.sermon + 430) {
        send(PREACHER, { x: target.x, y: target.y })
        last.sermon = p.turn
        continue
      }
      if (she && p.turn > last.move + 85 && apart(she, target) > 5 * 512) {
        const to = leader && apart(leader, target) < 8 * 512 ? leader : { x: target.x, y: target.y }
        p.drop()
        p.her()
        p.go(to, 1400, playing)
        p.order(p.at(to, 970), 5)
        last.move = p.turn
        continue
      }
    }
    p.wait(late ? 25 : 40)
  }
}
