import { LOST } from '../game/situation.ts'
import { apart } from './eye.ts'
import { cell, near, type Quick } from './quick.ts'

const [BLAST, SWARM, INVISIBILITY, CONVERT, ARMAGEDDON, SHIELD] = [2, 5, 6, 17, 18, 19]
const [WILD, BRAVE, WARRIOR, PREACHER, FIREWARRIOR] = [1, 2, 3, 4, 6]
const [PERSON, BUILDING, SCENERY, PLAN] = [1, 2, 5, 9]
const [HUT, TEMPLE, FIRE_HUT, HEAD] = [1, 5, 8, 9]
const [SWIMS, DYING, HOUSED, STRUCK] = [2, 3, 21, 44]
const INVISIBLE = 0x1000

/** Middle Ground. Hold the head with six while the schools train an army for Armageddon. */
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
  const train = (kind: number, task: 'idle' | 'housed' = 'idle', x = 112, y = 85) => {
    p.bravesByTask(task)
    const school = p.things(BUILDING, kind, 0)[0]
    if (!school) return
    p.go(school, 1300)
    p.order(p.on(school), 8, true)
    walk(x, y)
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
  const pray = (kind?: number) => {
    if (kind) p.kind(kind)
    else p.bravesByTask('housed')
    p.go(center, 1200)
    const head = p.things(SCENERY, HEAD).find(t => p.visible(t))
    if (head) p.insist(p.on(head), 4)
  }
  // Follow the largest visible group under Convert's five-by-five search square.
  const recruit = () => {
    const bank = cell(118, 78)
    p.go(bank, 1300)
    const wild = near(
      p.people(-1, WILD).filter(t => p.visible(t) && apart(t, bank) < 10 * 512),
      bank
    )
    let target,
      most = 0
    for (const one of wild) {
      const close = wild.filter(
        t => Math.abs((t.x >> 9) - (one.x >> 9)) <= 2 && Math.abs((t.y >> 9) - (one.y >> 9)) <= 2
      ).length
      if (close > most && p.on(one)()) {
        target = one
        most = close
      }
    }
    if (!target) return
    const chosen = target
    p.cast(
      CONVERT,
      () => (p.visible(chosen) && chosen.model === WILD ? p.on(chosen)() : undefined),
      5
    )
    p.drop()
  }
  // The first eight start praying while the first converts gather wood.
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
      p.people(0, BRAVE).filter(t => t.state !== HOUSED && !sent.has(t.id) && !t.order_state),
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
  if (!reach(285)) return
  convert(110, 71)
  march(116, 79)
  if (!reach(350)) return
  say('Send the new Braves through the Temple')
  march(1, 69)
  train(TEMPLE)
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
    cloaked = false,
    convertingUntil = 0
  for (let turn = p.turn; turn <= 6200; turn += 25) {
    p.until(() => p.turn >= turn || !playing() || p.shots(ARMAGEDDON))
    if (!playing() || p.shots(ARMAGEDDON)) break
    // Leave the worshippers on the hill. Take the next two school intakes
    // from home, then rally the last two residents to relieve the prayer.
    if (count === 34) {
      p.charge(SHIELD, true)
      p.charge(SWARM, false)
    }
    if (count === 46) train(TEMPLE, 'housed', 1, 72)
    if (count === 48) p.charge(CONVERT, true)
    if (count === 54) train(FIRE_HUT, 'housed', 1, 72)
    if (count === 59) pray()
    if (count === 64) {
      p.charge(CONVERT, false)
      if (p.shaman() && p.shots(CONVERT)) {
        say('Convert on the way back to the hill')
        recruit()
        convertingUntil = p.turn + 280
      }
    }
    if (count === 75) train(FIRE_HUT, 'idle', 3, 67)
    if (count === 80) {
      p.charge(SWARM, true)
      p.charge(SHIELD, false)
    }
    // Catch the new Brave at home before he stands through the rest of the prayer.
    if (count === 95) train(TEMPLE, 'idle', 1, 72)
    const shaman = p.shaman()
    if (p.shots(SHIELD) && shaman && apart(shaman, center) < 8 * 512) {
      p.go(center, 1200)
      const brave = near(p.braves(), cell(5, 66)).find(o => p.visible(o) && p.on(o)())
      if (brave && p.cast(SHIELD, p.on(brave), 3)) {
        p.drop()
        p.charge(SHIELD, false)
        p.charge(SWARM, true)
      }
    }
    if (++count % 18 === 1 && turn >= 3700) {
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
    if (!she || (p.turn < convertingUntil && p.shots(CONVERT))) continue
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
    if (p.shots(ARMAGEDDON)) break
    if (p.shots(SWARM) && turn - lastSwarm >= 100) {
      const approaching = near(foes, center)
      const first =
        approaching.find(t => t.model === PREACHER && apart(t, she) < 8 * 512) ?? approaching[0]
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
