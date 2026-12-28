import { LOST } from '../game/situation.ts'
import { apart } from './eye.ts'
import { cell, near, type Quick } from './quick.ts'

const [BLAST, SWARM, INVISIBILITY, CONVERT, ARMAGEDDON] = [2, 5, 6, 17, 18]
const [WILD, BRAVE, PREACHER, FIREWARRIOR, SHAMAN] = [1, 2, 4, 6, 7]
const [PERSON, BUILDING, SCENERY, PLAN] = [1, 2, 5, 9]
const [HUT, TEMPLE, FIRE_HUT, HEAD] = [1, 5, 8, 9]
const [SWIMS, DYING, HOUSED, STRUCK] = [2, 3, 21, 44]
const INVISIBLE = 0x1000

/** Middle Ground. Pair up the builders and keep the first wave praying through three attacks. */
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
  const train = (kind: number, task: 'idle' | 'housed' = 'idle', x = 112, y = 85, rally = true) => {
    p.bravesByTask(task)
    if (!p.selected().length) return
    const school = p.things(BUILDING, kind, 0)[0]
    if (!school) return
    p.go(school, 1300)
    p.order(p.on(school), 8, true)
    if (rally) walk(x, y)
    else p.go(cell(x, y), 1300)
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
    const bank = cell(112, 74)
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
  // Watch each approach until the enemy Shaman is visible.
  const repel = (x: number, y: number, limit: number, tribe: number) => {
    if (!p.shots(BLAST) || !p.shaman()) return
    const to = cell(x, y)
    p.go(to, 1200)
    const find = () => {
      p.go(to, 1300)
      return near(
        p
          .people(tribe, SHAMAN)
          .filter(
            t =>
              ![SWIMS, DYING, HOUSED, STRUCK].includes(t.state) &&
              !(t.flags4 & INVISIBLE) &&
              p.visible(t) &&
              apart(t, to) < 14 * 512
          ),
        to
      ).find(t => p.on(t)())
    }
    let victim: ReturnType<typeof find>
    if (!p.until(() => !!(victim = find()), limit) || !victim) return
    const target = victim
    p.cast(
      BLAST,
      () => (p.visible(target) && target.tribe === tribe ? p.on(target)() : undefined),
      3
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
  const plans = () => p.things(PLAN, HUT, 0)
  p.build(HUT, cell(114, 93))
  p.until(() => plans().length, 15)
  p.build(HUT, cell(114, 97))
  const treeNear = (by: { x: number; y: number }) =>
    near(
      p.things(SCENERY).filter(t => t.model <= 6 && p.visible(t)),
      by
    ).find(t => p.on(t)())
  // The first pair can carry wood to the near hut while the third goes to the Temple.
  const nearHut = plans().find(t => t.y >> 9 < 96)
  if (!nearHut) return
  p.go(nearHut, 1400)
  const tree = treeNear(nearHut)
  p.drop()
  const nearby = near(
    p.braves().filter(t => t.state !== HOUSED && !t.order_state),
    tree ?? nearHut
  )
  for (const one of nearby) {
    p.go(one, 1300)
    if (!p.visible(one) || !p.on(one)()) continue
    if (p.selected().length) p.add(one)
    else p.pick(one)
    if (p.selected().length >= 2) break
  }
  if (p.selected().length !== 2) return
  p.go(tree ?? nearHut, 1300)
  if (tree && p.visible(tree)) p.order(p.on(tree), 8, true)
  p.go(nearHut, 1400)
  p.order(p.at(nearHut, 500), 8)
  train(TEMPLE)
  if (!reach(285)) return
  convert(110, 71)
  march(116, 79)
  // Page Up, Ctrl-click the idle row as the first two join. Take a tree
  // near them before the long walk back to the second plan.
  const second = plans().find(t => t.y >> 9 >= 96)
  if (!second) return
  p.bravesByTask('idle')
  const pair = p.selected()
  if (pair.length !== 2) return
  const leader = pair[0]!
  p.go(leader, 1300)
  const grove = treeNear(leader)
  if (grove) p.order(p.on(grove), 8, true)
  p.go(second, 1400)
  p.order(p.at(second, 500), 8)
  if (!reach(350)) return
  say('Send the remaining converts through the Temple')
  march(1, 69)
  train(TEMPLE, 'idle', 8, 66, false)
  if (!reach(625)) return
  p.go(center, 1200)
  if (!reach(657)) return
  const reinforce = () => {
    if (p.people(0, PREACHER).length) {
      p.kind(PREACHER)
      if (p.turn >= 3200) walk(6, 68)
      else walk(5, 66)
    }
    if (p.people(0, FIREWARRIOR).length) {
      p.kind(FIREWARRIOR)
      if (p.turn >= 3200) walk(5, 68)
      else walk(5, 67)
    }
  }
  let count = 0,
    lastSwarm = -500,
    cloaked = false,
    convertingUntil = 0,
    nextMarch = 0
  for (let turn = p.turn; turn <= 6200; turn += 25) {
    p.until(() => p.turn >= turn || !playing() || p.shots(ARMAGEDDON))
    if (!playing() || p.shots(ARMAGEDDON)) break
    // Put the first Preacher in the west pass. Green's first Swarm misses the head.
    if (count === 2) {
      p.kind(PREACHER)
      walk(121, 56)
    }
    if (count === 20) reinforce()
    if (count === 26 && p.people(0, PREACHER).length) pray(PREACHER)
    // Send five through the Temple, five to relieve the prayer and five
    // through the Firewarrior Hut. Leave the first wave at the head.
    if (count === 44) train(TEMPLE, 'housed', 1, 72)
    if (count === 48) pray()
    if (count === 51) march(125, 65)
    if (count === 54) train(FIRE_HUT, 'housed', 1, 72)
    if (count === 55) repel(126, 61, 75, 3)
    if (count === 61) {
      p.charge(BLAST, true)
      p.charge(SWARM, false)
    }
    if (count === 66) repel(8, 69, 55, 1)
    if (count === 70) {
      p.charge(SWARM, true)
      p.charge(BLAST, false)
    }
    if (count === 75) pray(BRAVE)
    if (count === 76) {
      p.charge(CONVERT, true)
      p.charge(SWARM, false)
    }
    if (count === 82) {
      p.charge(SWARM, true)
      p.charge(CONVERT, false)
      if (p.shaman() && p.shots(CONVERT)) {
        say('Convert on the return trip')
        recruit()
        convertingUntil = p.turn + 280
      }
    }
    if (count === 85) {
      // Drag a box around all seven new Braves. The idle row takes only five at once.
      if (!reach(turn + 24)) return
      p.drop()
      const bank = cell(119, 74)
      p.go(bank, 1100)
      p.wait(4)
      if (
        !p.box(() =>
          p.braves().filter(t => t.state !== HOUSED && p.visible(t) && apart(t, bank) < 6 * 512)
        )
      )
        return
      p.wait(4)
      if (!p.selected().length) return
      const school = p.things(BUILDING, FIRE_HUT, 0)[0]
      if (!school) return
      say('Send the bank recruits to the Firewarrior Hut')
      p.go(school, 1300)
      p.order(p.on(school), 8, true)
      walk(5, 66)
    }
    // With Swarm ready, let the two schools use the rest of the mana.
    if (count === 97) p.charge(SWARM, false)
    if (count === 107) p.charge(SWARM, true)
    if (count === 91 || count === 98 || count === 108) {
      p.bravesByTask('idle')
      if (p.selected().length) {
        p.go(center, 1200)
        const head = p.things(SCENERY, HEAD).find(t => p.visible(t))
        if (head) p.insist(p.on(head), 4)
      }
    }
    if (++count % 17 === 2 && turn >= 1000) reinforce()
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
    const she = p.shaman()
    if (!she || (p.turn < convertingUntil && p.shots(CONVERT))) continue
    if (she.state === SWIMS || she.state === DYING) {
      // Watch the west approach while the Shaman is out of the fight.
      p.go(cell(3, 68), 1300)
      continue
    }
    if (apart(center, she) > 9 * 512) {
      if (p.turn >= nextMarch) {
        march(3, 68)
        nextMarch = p.turn + 125
      }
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
    if (p.shots(SWARM) && (turn < 1500 || turn >= 2080) && turn - lastSwarm >= 100) {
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
  say('Armageddon from the pass')
  if (!reach(p.turn + 1)) return
  const arena = cell(126, 72)
  p.go(arena, 1300)
  p.cast(ARMAGEDDON, p.at(arena, 360), 6)
  p.drop()
  reach(p.turn + 2600)
}
