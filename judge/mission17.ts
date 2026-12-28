import { LOST } from '../game/situation.ts'
import { apart } from './eye.ts'
import { cell, near, type Quick } from './quick.ts'

const [BLAST, LIGHTNING, SWARM, CONVERT, ARMAGEDDON] = [2, 3, 5, 17, 18]
const [WILD, BRAVE, WARRIOR, PREACHER, FIREWARRIOR, SHAMAN] = [1, 2, 3, 4, 6, 7]
const [PERSON, BUILDING, SCENERY, PLAN] = [1, 2, 5, 9]
const [HUT, TEMPLE, FIRE_HUT, HEAD] = [1, 5, 8, 9]
const [SWIMS, DYING, HOUSED, STRUCK] = [2, 3, 21, 44]
const INVISIBLE = 0x1000

/** Middle Ground. Train while the three armies fight, then hold the hill through their return. */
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
  const train = (kind: number, count: 'five' | 'all' = 'five') => {
    p.kind(BRAVE, count)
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
  if (!p.until(() => p.turn >= 17 && p.free)) return
  p.charge(BLAST, false)
  if (!reach(25)) return
  train(FIRE_HUT, 'all')
  if (!reach(75)) return
  convert(113.5, 92.5)
  march(115, 79)
  if (!reach(285)) return
  convert(110, 71)
  march(116, 79)

  // Convert follows the person clicked. Pick the one with the most neighbours
  // in the five by five square the spell searches.
  for (const [x, y] of [
    [119, 78],
    [110, 74],
    [108, 68],
    [115, 83],
  ] as const) {
    p.until(() => p.shots(CONVERT), 700)
    const area = cell(x, y)
    p.go(area, 1300)
    const visible = p.people(-1, WILD).filter(o => p.visible(o) && apart(o, area) < 14 * 512)
    let target,
      most = 0
    for (const one of visible) {
      const close = visible.filter(
        q => Math.abs((one.x >> 9) - (q.x >> 9)) <= 2 && Math.abs((one.y >> 9) - (q.y >> 9)) <= 2
      )
      if (close.length > most && p.on(one)()) {
        target = one
        most = close.length
      }
    }
    if (!target) continue
    const wild = target
    p.cast(CONVERT, () => (p.visible(wild) && wild.model === WILD ? p.on(wild)() : undefined), 6)
    p.drop()
    if (!reach(p.turn + 10)) return
  }
  say('Bring the converts back to build')
  march(110, 92)
  const plans = () => p.things(PLAN, undefined, 0)
  const gather = () => {
    p.kind(BRAVE)
    const sites = plans().toReversed().slice(0, 8)
    sites.forEach((site, i) => {
      p.go(site, 1400)
      p.order(p.at(site, 500), 8, i < sites.length - 1)
    })
  }
  for (const [x, y] of [
    [114, 93],
    [114, 97],
    [114, 101],
    [102, 99],
    [102, 87],
    [106, 86],
    [110, 88],
  ] as const) {
    p.build(HUT, cell(x, y))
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
  p.charge(CONVERT, false)
  p.charge(SWARM, true)
  if (!reach(1600)) return
  train(FIRE_HUT)
  train(TEMPLE)
  if (!reach(1920)) return
  p.charge(LIGHTNING, true)
  gather()
  if (!reach(2060)) return
  train(FIRE_HUT)
  train(TEMPLE)
  if (!reach(2450)) return

  // Meet on the pass. Put the Firewarriors behind the worshippers.
  say('Take the head')
  for (const kind of [PREACHER, FIREWARRIOR, WARRIOR]) {
    p.kind(kind)
    walk(120, 79, true)
    walk(5, kind === FIREWARRIOR ? 68 : 66)
  }
  march(3, 68)
  if (!reach(p.turn + 100)) return
  const center = cell(5, 65)
  const pray = (kind: number) => {
    p.kind(kind)
    p.go(center, 1200)
    const head = p.things(SCENERY, HEAD).find(t => p.visible(t))
    if (head) p.insist(p.on(head), 4)
  }
  pray(BRAVE)
  // Check every three seconds. Call in the new Braves and regroup the guards
  // after Swarm and Tornado break up the ranks.
  let count = 0
  for (let turn = p.turn; turn <= 6410; turn += 36) {
    p.until(() => p.turn >= turn || !playing() || p.shots(ARMAGEDDON))
    if (!playing() || p.shots(ARMAGEDDON)) break
    // Pull her back from the next wave. From here she can still cast on the hill.
    if (count === 60) march(1, 71)
    if (++count % 24 === 1 && turn < 6400) {
      pray(BRAVE)
      pray(WARRIOR)
    }
    if (count % 29 === 1 || (turn >= 4800 && count % 15 === 0)) {
      p.kind(PREACHER)
      walk(5, 66)
      p.kind(FIREWARRIOR)
      if (turn >= 4800) {
        walk(3, 69, true)
        walk(7, 68, true)
      }
      walk(5, 67)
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
    if (p.shots(LIGHTNING) && target) {
      p.cast(LIGHTNING, p.on(target), 1)
      p.drop()
    } else if (p.shots(SWARM)) {
      const first = near(foes, center)[0]
      if (first && apart(first, center) < 9 * 512) {
        p.cast(SWARM, p.on(first), 1)
        p.drop()
      }
    }
  }
  if (!p.shots(ARMAGEDDON)) return
  if (!reach(p.turn + 27)) return
  say('Armageddon from the hill')
  const arena = cell(4, 65)
  p.go(arena, 1300)
  p.cast(ARMAGEDDON, p.at(arena, 360), 6)
  p.drop()
  reach(p.turn + 2600)
}
