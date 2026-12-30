import { LOST } from '../../bridge/situation.ts'
import { apart } from './eye.ts'
import { cell, near, type Quick, type Someone, type Thing } from './quick.ts'

const [BLAST, SWARM] = [2, 5]
const [BRAVE, SHAMAN] = [2, 7]
const [PERSON, BUILDING, TOWER] = [1, 2, 4]
const [SWIMS, DYING, HOUSED] = [2, 3, 21]
const MATAK = 3

/** Combined Forces. Catch the builders between the tower and the water. */
export function winFour(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST)
  const reach = (turn: number) => p.until(() => p.turn >= turn || !playing(), 4000) && playing()
  const exposed = (one: Someone) =>
    one.class === PERSON &&
    one.tribe === MATAK &&
    ![SWIMS, DYING, HOUSED].includes(one.state) &&
    p.visible(one)
  const enemy = () => p.people(MATAK, SHAMAN).find(exposed)
  const walk = (x: number, y: number, more = false) => {
    const to = cell(x, y)
    p.go(to, 1700)
    p.order(p.at(to, 530), 10, more)
  }
  const march = (x: number, y: number) => {
    p.drop()
    p.her()
    walk(x, y)
  }
  const blast = (one: Thing | undefined, what: string) => {
    if (!one || !p.shots(BLAST)) return
    p.cast(BLAST, p.on(one), 4)
    say(`Aim Blast at ${what}`)
    p.drop()
  }

  // The opening converts the eight wild people at home. Queue the turn past the first hut.
  if (!p.until(() => p.free && p.turn >= 20)) return
  p.kind(BRAVE)
  walk(22, 6, true)
  walk(-6, 29)
  p.charge(SWARM, false)
  say('Eight Braves head for the pass')
  march(-6, 29)

  // Select all again to send the new Brave from the hut. The first group takes the south bank.
  if (!reach(409)) return
  p.kind(BRAVE)
  walk(-18, 28)
  say('The new Brave follows the others to the tower')
  if (!reach(455)) return
  march(-18, 28)
  p.go(cell(-17, 28), 1400)

  // Share the mana until the fourth Blast is almost ready. Then save it all for two more.
  if (!reach(465)) return
  p.charge(SWARM, true)
  if (!reach(572)) return
  p.charge(SWARM, false)

  // A woodcutter runs past her on the north bank. Catch him before he reaches the Vault.
  const tower = cell(-18.5, 27.5)
  const circle = cell(-32.5, 28.5)
  const guard = () => near(p.people(MATAK).filter(exposed), p.shaman() ?? tower)[0]
  if (!reach(580)) return
  p.go(tower, 1300)
  blast(guard(), 'the woodcutter')

  // Order the first tower shot on the move. She will stop when she is in range.
  for (const turn of [612, 650]) {
    if (!reach(turn)) return
    p.go(tower, 1300)
    const building = p.things(BUILDING, TOWER, MATAK).find(one => p.visible(one))
    blast(building, 'the tower')
  }
  if (!reach(680)) return
  p.go(tower, 1300)
  blast(guard(), 'the guard at the water')

  // Move west while the Braves finish the fight. Call them to the circle as she arrives.
  if (!reach(700)) return
  march(-32, 28)
  if (!reach(783)) return
  p.kind(BRAVE)
  p.go(circle, 1200)
  const there = enemy()
  if (there) p.order(p.on(there), 8)
  else p.order(p.at(circle, 800), 5)
  if (!reach(810)) return
  p.go(circle, 1300)
  blast(enemy(), 'their Shaman')

  // Double back to put the last fight within reach.
  if (!reach(832)) return
  march(-23, 28)
  if (!reach(904)) return
  p.go(tower, 1300)
  blast(guard(), 'the last fighter')
  if (!reach(970)) return

  // On other starts the builders can scatter. Look for them on both banks and by the trees.
  const places = [
    circle,
    cell(-22, 23),
    tower,
    cell(-6, 29),
    cell(-35, 23),
    cell(-20, 18),
    cell(-14, 34),
    cell(-29, 19),
    cell(-5, 14),
  ]
  let next = 0
  const last = { look: 0, order: 0, aim: 0, move: 0 }
  while (playing() && p.turn < 2400) {
    let target = p.turn > last.look + 120 ? undefined : guard()
    if (!target) {
      last.look = p.turn
      p.go(places[next++ % places.length]!, 1100)
      target = guard()
    }
    if (!target) {
      p.wait(12)
      continue
    }
    if (p.turn > last.order + 50 && p.braves().length) {
      p.kind(BRAVE)
      if (exposed(target)) p.order(p.on(target), 5)
      last.order = p.turn
    }
    const she = p.shaman()
    if (she && exposed(target)) {
      if (p.turn > last.aim + 36 && p.shots(BLAST)) {
        blast(target, 'a straggler')
        last.aim = p.turn
      } else if (
        p.turn > last.move + 70 &&
        p.turn > last.aim + 90 &&
        apart(she, target) > 5 * 512
      ) {
        p.drop()
        p.her()
        if (exposed(target)) p.order(p.on(target), 5)
        last.move = p.turn
      }
    }
    p.wait(24)
  }
}
