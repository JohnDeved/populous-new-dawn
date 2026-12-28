import { LOST } from '../game/situation.ts'
import { apart } from './eye.ts'
import { cell, near, type Quick } from './quick.ts'

const [BLAST, LIGHTNING, SWARM, INVISIBILITY, HYPNOTISE, CONVERT, ARMAGEDDON] = [
  2, 3, 5, 6, 7, 17, 18,
]
const [WILD, BRAVE, WARRIOR, PREACHER, FIREWARRIOR, SHAMAN] = [1, 2, 3, 4, 6, 7]
const [PERSON, BUILDING, SCENERY, PLAN] = [1, 2, 5, 9]
const [HUT, TEMPLE, FIRE_HUT, HEAD] = [1, 5, 8, 9]
const [SWIMS, DYING, HOUSED, STRUCK] = [2, 3, 21, 44]
const INVISIBLE = 0x1000

/** Middle Ground. Draw the three armies to the head, then take it back with Preachers and Lightning. */
export function winSeventeen(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST)
  const reach = (turn: number) => p.until(() => p.turn >= turn || !playing(), 7000) && playing()
  const walk = (x: number, y: number, more = false) => {
    const to = cell(x, y)
    p.go(to, 1300)
    p.order(p.at(to, 400), 10, more)
  }
  const march = (x: number, y: number) => {
    p.drop()
    p.her()
    walk(x, y)
  }
  const train = (kind: number) => {
    p.kind(BRAVE, 'five')
    const school = p.things(BUILDING, kind, 0)[0]
    if (!school) return
    p.go(school, 1300)
    p.order(p.on(school), 8, true)
    walk(112, 85)
  }
  const convert = (x: number, y: number) => {
    const to = cell(x, y)
    p.go(to, 1400)
    p.until(() => p.shots(CONVERT), 1250)
    p.go(to, 1300)
    p.cast(CONVERT, p.at(to, 360), 6)
    p.drop()
    reach(p.turn + 12)
  }
  const center = cell(5, 65)
  const pray = (kind: number) => {
    p.kind(kind)
    p.go(center, 1200)
    const head = p.things(SCENERY, HEAD).find(t => p.visible(t))
    if (head) p.insist(p.on(head), 4)
  }
  // The first eight draw everyone to the hill while two Converts build at home.
  if (!p.until(() => p.turn >= 17 && p.free)) return
  p.charge(BLAST, false)
  if (!reach(25)) return
  pray(BRAVE)
  if (!reach(88)) return
  convert(113.5, 92.5)
  march(115, 79)
  if (!reach(155)) return
  p.charge(CONVERT, false)
  p.charge(INVISIBILITY, true)
  if (!reach(285)) return
  convert(110, 71)
  march(116, 79)
  if (!reach(350)) return
  say('Build behind the first wave')
  march(1, 69)
  const plans = () => p.things(PLAN, undefined, 0)
  for (const y of [93, 97]) {
    p.build(HUT, cell(114, y))
    p.until(() => plans().length, 15)
  }
  // Put a different pair on each hut. Ctrl-click a nearby tree before
  // the plan so they arrive carrying wood.
  const trees = new Set<number>(),
    sent = new Set<number>()
  const jobs = plans().toReversed()
  for (const site of jobs) {
    p.go(site, 1400)
    const tree = near(
      p.things(SCENERY).filter(t => t.model <= 6 && !trees.has(t.id) && p.visible(t)),
      site
    ).find(t => p.on(t)())
    p.drop()
    const nearby = near(
      p.people(0, BRAVE).filter(t => t.state !== HOUSED && !sent.has(t.id)),
      tree ?? site
    )
    for (const one of nearby) {
      p.go(one, 1300)
      if (!p.visible(one) || !p.on(one)()) continue
      if (p.selected().length) p.add(one)
      else p.pick(one)
      if (p.selected().length >= 2) break
    }
    for (const one of p.selected()) sent.add(one.id)
    p.go(tree ?? site, 1300)
    if (tree && p.visible(tree)) {
      p.order(p.on(tree), 8, true)
      trees.add(tree.id)
    }
    p.go(site, 1400)
    p.order(p.at(site, 500), 8)
  }
  if (!reach(625)) return
  const reinforce = () => {
    p.kind(PREACHER)
    walk(5, 66)
    p.kind(FIREWARRIOR)
    walk(5, 67)
  }
  reinforce()
  let count = 0,
    lastSwarm = -500,
    cloaked = false
  for (let turn = p.turn; turn <= 6200; turn += 25) {
    p.until(() => p.turn >= turn || !playing() || p.shots(ARMAGEDDON))
    if (!playing() || p.shots(ARMAGEDDON)) break
    // Get the Braves back onto the hill ahead of the Warriors.
    if (count === 59) pray(BRAVE)
    if (count === 74) p.charge(LIGHTNING, true)
    if (count === 126) march(5, 71)
    // After Lightning, save a shot of Hypnotise for the last group around the head.
    if (count === 142) {
      p.charge(HYPNOTISE, true)
      p.charge(LIGHTNING, false)
      p.charge(SWARM, false)
    }
    if (++count % 18 === 1 && turn >= 2100) {
      pray(BRAVE)
      pray(WARRIOR)
    }
    if (count % 17 === 2) reinforce()
    if (p.shots(INVISIBILITY) && !cloaked) {
      p.go(center, 1200)
      const brave = near(p.people(0, BRAVE), center).find(t => p.visible(t) && p.on(t)())
      if (brave) {
        cloaked = p.cast(INVISIBILITY, p.on(brave), 4)
        p.drop()
      }
      if (cloaked) {
        p.charge(INVISIBILITY, false)
        p.charge(SWARM, true)
      }
    }
    if (count === 16) {
      train(FIRE_HUT)
      train(TEMPLE)
    }
    const she = p.shaman()
    if (!she) continue
    if (apart(center, she) > 9 * 512) {
      march(3, 68)
      continue
    }
    p.go(center, 1100)
    const foes = p
      .things(PERSON)
      .filter(
        t =>
          t.model > WILD &&
          t.tribe > 0 &&
          ![SWIMS, DYING, HOUSED, STRUCK].includes(t.state) &&
          !(t.flags4 & INVISIBLE) &&
          apart(t, center) < 13 * 512 &&
          p.visible(t)
      )
    let target = foes.find(t => t.model === SHAMAN && apart(t, she) < 14 * 512)
    // Save Lightning for the Shamans at first. Then hit groups on the
    // approach. A close shot would kill our worshippers too.
    if (!target && turn >= 3400 && p.shots(LIGHTNING)) {
      let score = 0
      for (const foe of foes) {
        if (apart(foe, she) > 12 * 512 || p.people(0).some(t => apart(t, foe) < 820)) continue
        const value =
          foes.filter(t => apart(t, foe) < 620).length +
          (foe.model === PREACHER || foe.model === FIREWARRIOR ? 1 : 0)
        if (value >= 3 && value > score) {
          target = foe
          score = value
        }
      }
    }
    if (p.shots(ARMAGEDDON)) break
    if (p.shots(HYPNOTISE) && turn >= 5050) {
      const targets = foes.filter(t => t.model !== SHAMAN && apart(t, she) < 8 * 512 && p.on(t)())
      // Prefer a tight group with Firewarriors and Preachers for the arena.
      const rank = (t: (typeof targets)[number]) =>
        targets
          .filter(o => apart(t, o) < 700)
          .reduce((n, o) => n + (o.model === FIREWARRIOR ? 3 : o.model === PREACHER ? 2 : 1), 0)
      const recruit = targets.toSorted((a, b) => rank(b) - rank(a))[0]
      if (recruit) {
        p.cast(HYPNOTISE, p.on(recruit), 3)
        p.drop()
      }
    } else if (p.shots(LIGHTNING) && target) {
      p.cast(LIGHTNING, p.on(target), 1)
      p.drop()
    } else if (p.shots(SWARM) && turn - lastSwarm >= 100) {
      const first = near(foes, center)[0]
      if (first && apart(first, center) < 9 * 512) {
        if (p.cast(SWARM, p.on(first), 1)) lastSwarm = turn
        p.drop()
      }
    }
  }
  if (!p.shots(ARMAGEDDON)) return
  if (!reach(p.turn + 12)) return
  say('Armageddon from the pass')
  const arena = cell(3, 70)
  p.go(arena, 1300)
  p.cast(ARMAGEDDON, p.at(arena, 360), 6)
  p.drop()
  reach(p.turn + 2600)
}
