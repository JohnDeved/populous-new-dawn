import { LOST } from '../game/situation.ts'
import { apart } from './eye.ts'
import { cell, near, type Quick, type Thing } from './quick.ts'

const [BLAST, LIGHTNING, SWARM, INVISIBILITY, HYPNOTISE, CONVERT, ARMAGEDDON] = [
  2, 3, 5, 6, 7, 17, 18,
]
const [WILD, BRAVE, WARRIOR, PREACHER, FIREWARRIOR, SHAMAN] = [1, 2, 3, 4, 6, 7]
const [PERSON, BUILDING, SCENERY] = [1, 2, 5]
const [MEDIUM_HUT, TEMPLE, FIRE_HUT, HEAD] = [2, 5, 8, 9]
const [SWIMS, DYING, HOUSED, STRUCK] = [2, 3, 21, 44]
const INVISIBLE = 0x1000

/** Middle Ground. Train on the way back and hold the head through the second attack. */
export function winSeventeen(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST)
  const reach = (turn: number) => p.until(() => p.turn >= turn || !playing(), 8000) && playing()
  const center = cell(5, 65)
  const look = (x: number, y: number) => {
    const at = cell(x, y)
    p.go(at, 1300)
    return at
  }
  const walk = (x: number, y: number) => p.order(p.at(look(x, y), 400), 10)
  const march = (x: number, y: number) => {
    p.drop()
    p.her()
    walk(x, y)
    p.drop()
  }
  const reinforce = () => {
    for (const kind of [PREACHER, FIREWARRIOR]) {
      if (!p.people(0, kind).length) continue
      p.kind(kind)
      walk(5, kind === PREACHER ? 66 : 67)
      p.drop()
    }
  }
  const pray = (kind = BRAVE) => {
    p.kind(kind)
    p.go(center, 1200)
    const head = p.things(SCENERY, HEAD).find(t => p.visible(t))
    if (head) p.insist(p.on(head), 4)
    p.drop()
  }
  const convert = (x: number, y: number) => {
    const at = look(x, y)
    p.until(() => p.shots(CONVERT), 600)
    p.go(at, 1300)
    p.cast(CONVERT, p.at(at, 360), 6)
    p.drop()
    reach(p.turn + 12)
  }
  const focus = (id: number, ...stop: number[]) => {
    p.charge(id, true)
    for (const off of stop) p.charge(off, false)
  }
  const assign = (model: number, x = 111, y = 97) => {
    p.bravesByTask('idle')
    if (!p.selected().length) return
    if (model === MEDIUM_HUT) {
      const hut = near(p.things(BUILDING, model, 0), cell(x, y))[0]
      if (!hut) return
      p.go(hut, 1300)
      p.order(p.on(hut), 6)
    } else {
      const school = p.things(BUILDING, model, 0)[0]
      if (!school) return
      p.go(school, 1300)
      p.order(p.on(school), 8, true)
      p.guard(p.at(look(116, 81), 400))
      p.guard(p.at(look(117, 82), 400))
      p.drop()
    }
    p.drop()
  }
  if (!p.until(() => p.turn >= 17 && p.free)) return
  p.charge(BLAST, false)
  if (!reach(25)) return
  pray()
  if (!reach(88)) return
  convert(113.5, 92.5)
  march(115, 79)
  if (!reach(155)) return
  focus(INVISIBILITY, CONVERT)
  if (!reach(188)) return
  assign(TEMPLE)
  if (!reach(285)) return
  convert(110, 71)
  march(116, 79)
  if (!reach(348)) return
  assign(MEDIUM_HUT, 97, 104)
  march(1, 69)
  if (!reach(565)) return
  assign(MEDIUM_HUT)
  say('Cover the first prayer and bring the Shaman back to the Preachers')
  if (!reach(804)) return
  p.go(center, 1200)
  p.until(() => p.shots(INVISIBILITY), 420)
  const brave = near(
    p.braves().filter(o => p.visible(o) && p.on(o)()),
    center
  )[0]
  if (brave) p.cast(INVISIBILITY, p.on(brave), 4)
  p.drop()
  focus(SWARM, INVISIBILITY)
  if (!reach(920)) return
  march(119, 80)
  if (!reach(1120)) return
  assign(TEMPLE)
  if (!reach(1250)) return
  assign(FIRE_HUT)
  if (!reach(1450)) return
  assign(MEDIUM_HUT)
  if (!reach(1690)) return
  say('Bring the Preachers first, then rally the Braves and Warriors')
  reinforce()
  march(2, 70)

  let prayer = 1690,
    support = 2060,
    lastSwarm = -300
  let lightning = false,
    close = false,
    hypnotise = false
  for (let turn = 1690; turn < 4850 && playing();) {
    p.until(() => p.turn >= turn || !playing() || p.shots(ARMAGEDDON), 5000)
    if (!playing() || p.shots(ARMAGEDDON)) break
    if (!close && turn >= 4250) {
      say('Step up to Blast the approaching Preacher')
      march(5, 69)
      close = true
    }
    if (turn >= prayer) {
      pray()
      if (p.people(0, WARRIOR).length) pray(WARRIOR)
      prayer += 450
    }
    if (turn >= support) {
      reinforce()
      support += 370
    }
    if (!lightning && turn >= 2550) {
      p.charge(LIGHTNING, true)
      lightning = true
    }
    if (!hypnotise && turn >= 4450) {
      focus(HYPNOTISE, SWARM, LIGHTNING)
      hypnotise = true
    }
    turn += 35
    const she = p.shaman()
    if (!she) continue
    if (apart(center, she) > 9 * 512) {
      march(2, 70)
      continue
    }
    look(5, 65)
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
    const shaman = foes.find(t => t.model === SHAMAN && apart(t, she) < 13 * 512 && p.on(t)())
    const direct = (spell: number, target: Thing) => {
      const ok = p.cast(spell, p.on(target), 4)
      p.drop()
      return ok
    }
    if (p.shots(LIGHTNING) && shaman) {
      direct(LIGHTNING, shaman)
      continue
    }
    if (p.shots(SWARM) && turn - lastSwarm >= 100) {
      const first = near(foes, center).find(t => apart(t, center) < 9 * 512 && p.on(t)())
      if (first && direct(SWARM, first)) lastSwarm = p.turn
    }
    if (turn >= 4300 && p.shots(BLAST)) {
      const enemy = shaman ?? foes.find(t => t.model === PREACHER && p.on(t)())
      if (enemy && apart(enemy, she) < 8 * 512 && !p.people(0).some(t => apart(t, enemy) < 700))
        direct(BLAST, enemy)
    }
  }
  if (!p.shots(ARMAGEDDON)) return
  say('Call Armageddon while the specialist group is still together')
  if (!reach(p.turn + 24)) return
  p.cast(ARMAGEDDON, p.at(look(1, 70), 360), 6)
  p.drop()
  reach(p.turn + 2500)
}
