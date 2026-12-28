import type { Records } from '../game/names.ts'
import { LOST } from '../game/situation.ts'
import { apart } from './eye.ts'
import { cell, near, type Quick, type Someone } from './quick.ts'

const [BLAST, LIGHTNING, LAND_BRIDGE, CONVERT] = [2, 3, 12, 17]
const [WILD, BRAVE, WARRIOR, PREACHER, SHAMAN] = [1, 2, 3, 4, 7]
const [PERSON, BUILDING, SCENERY, PLAN] = [1, 2, 5, 9]
const [BLUE, CHUMARA, MATAK] = [0, 2, 3]
const [TOWER, TEMPLE, FINISHED] = [4, 5, 2]
const [SWIMS, DYING, HOUSED, LISTENS] = [2, 3, 21, 23]
const [FIREWARRIORS, PREACHERS] = [6, 4]
const ERODE = 10

type Target = Records['object'] | Someone

/** An Easy Target. Turn the Chumara defenders into a second wave. */
export function winTwelve(p: Quick, show = false): void {
  const say = (what: string) => {
    if (show) console.log(String(p.turn).padStart(5), what)
  }
  const playing = () => !p.won && !(p.game.globals.session_flags & LOST)
  const reach = (turn: number) => p.until(() => p.turn >= turn || !playing(), 6000) && playing()
  const look = (x: number, y: number, close = 1300) => p.go(cell(x, y), close)
  const walk = (x: number, y: number, more = false, off = 500) => {
    look(x, y)
    p.order(p.at(cell(x, y), off), 6, more)
  }
  const send = (kind: number, x: number, y: number, more = false) => {
    p.kind(kind)
    walk(x, y, more)
  }
  const march = (x: number, y: number, more = false) => {
    p.drop()
    p.her()
    walk(x, y, more)
  }
  const cast = (spell: number, x: number, y: number, off = 320) => {
    if (!p.shots(spell)) return false
    look(x, y)
    const ok = p.cast(spell, p.at(cell(x, y), off), 6)
    p.drop()
    return ok
  }
  const convert = (x: number, y: number) => {
    look(x, y)
    const target = cell(x, y)
    const wild = near(
      p.people(-1, WILD).filter(o => p.visible(o) && apart(o, target) < 7 * 512),
      target
    )
    const count = (o: Someone) => wild.filter(a => apart(a, o) < 2.35 * 512).length
    const best = wild.toSorted((a, b) => count(b) - count(a)).find(o => p.on(o)())
    if (!best || !p.shots(CONVERT)) return
    say(
      'Aim Convert by ' +
        (best.x / 512).toFixed(1) +
        ' ' +
        (best.y / 512).toFixed(1) +
        ' count ' +
        count(best)
    )
    p.cast(
      CONVERT,
      () =>
        best.class === PERSON && best.model === WILD && p.visible(best) ? p.on(best)() : undefined,
      6
    )
    p.drop()
  }

  // Convert the west group and bring wood before building the Temple.
  if (!p.until(() => p.free)) return
  p.charge(BLAST, false)
  cast(CONVERT, 125.75, 45.5)
  if (!p.build(TEMPLE, cell(4.5, 44.5))) return
  const site = () => p.things(PLAN, undefined, BLUE)[0]
  if (!p.until(site, 30)) return
  const plan = site()!
  const treeAt = cell(4.5, 41.5)
  p.go(treeAt, 1200)
  const tree = near(
    p.things(SCENERY).filter(o => o.model < 7 && p.visible(o)),
    treeAt
  )[0]
  if (!reach(66)) return
  p.kind(BRAVE)
  if (tree && p.visible(tree)) p.order(p.on(tree), 8, true)
  p.go(plan, 1300)
  p.order(p.at(plan, 480), 8)
  p.drop()
  say('Temple at ' + plan.x / 512 + ' ' + plan.y / 512)

  // Take the nearest group on the high ground. Keep the rest of the mana for Land Bridge.
  if (!reach(95)) return
  look(13, 56)
  if (!p.until(() => p.shots(CONVERT), 1500)) return
  convert(12, 55)
  p.charge(LAND_BRIDGE, true)
  p.charge(CONVERT, false)
  if (!reach(190)) return
  look(13, 54)
  const fresh = p.braves().filter(o => p.visible(o) && apart(o, cell(13, 54)) < 5 * 512)
  if (fresh.length) {
    p.store(3, fresh)
    p.go(plan, 1300)
    p.order(p.at(plan, 850), 6)
    p.drop()
  }
  if (!reach(290)) return
  march(4.5, 32.5)

  // Queue training and the walk to the channel. The fifth Preacher finishes as the bridge charges.
  const temple = () => p.things(BUILDING, TEMPLE, BLUE).find(o => o.state === FINISHED)
  if (!p.until(temple, 3000)) return
  const school = temple()!
  say('Temple ready')
  p.go(school, 1300)
  p.kind(BRAVE)
  p.order(p.on(school), 8, true)
  walk(4.5, 33)
  p.drop()
  look(3, 28)
  if (!p.until(() => p.people(BLUE, PREACHER).length >= 5, 2700)) return
  send(PREACHERS, 4, 33)
  send(BRAVE, 4, 33)
  p.drop()
  if (!p.until(() => p.shots(LAND_BRIDGE), 5000)) return
  say('Land Bridge charged')
  p.charge(BLAST, true)
  p.charge(LAND_BRIDGE, false)
  cast(LAND_BRIDGE, 3, 24.5)
  const bridge = p.turn
  const after = (turn: number) => reach(bridge + turn)
  const building = (tribe: number, model: number, x: number, y: number) => {
    const at = cell(x, y)
    return p
      .things(BUILDING, model, tribe)
      .find(o => p.visible(o) && apart(o, at) < 2 * 512 && o.state === FINISHED)
  }
  const strike = (spell: number, target: Target | undefined) => {
    if (!target || !p.shots(spell)) return
    const { id, tribe, model, class: kind } = target
    p.cast(
      spell,
      () =>
        target.class === kind &&
        target.id === id &&
        target.tribe === tribe &&
        target.model === model &&
        p.visible(target)
          ? p.on(target)()
          : undefined,
      6
    )
    p.drop()
  }

  // Only the Shaman should push past the fight. Let the Preachers stop to preach.
  if (!after(35)) return
  send(PREACHERS, 0, 9)
  p.drop()
  p.her()
  look(2, 14)
  p.insist(p.at(cell(2, 14), 500), 6)
  if (!after(60)) return
  send(BRAVE, 8, 17)
  if (!after(140)) return
  look(4, 12)
  if (!after(194)) return
  p.charge(LAND_BRIDGE, true)
  p.charge(BLAST, false)
  const tower = () => building(CHUMARA, TOWER, 4.5, 10.5)
  if (!after(242)) return
  strike(BLAST, tower())
  if (!after(264)) return
  p.charge(BLAST, true)
  strike(BLAST, tower())
  if (!after(293)) return
  strike(BLAST, tower())
  if (!after(312)) return
  look(3, 10)
  if (!after(344)) return
  march(4, 9)
  if (!after(405)) return
  send(BRAVE, 4, 10)
  if (!after(600)) return
  look(2, 9)
  if (!after(690)) return
  send(BRAVE, 0, 7)
  if (!after(800)) return
  p.charge(BLAST, false)
  if (!after(1260)) return
  look(3, 15)
  if (!after(1360)) return
  const enemies = (tribe: number) =>
    p.people(tribe).filter(o => p.visible(o) && ![SWIMS, DYING, HOUSED, LISTENS].includes(o.state))
  const last = near(enemies(CHUMARA), cell(4, 18))[0]
  if (last) strike(BLAST, last)

  // A direct order to the Matak island leaves the men stranded. Bridge the ridge first.
  if (!after(1400)) return
  march(6.5, 4.2)
  send(PREACHERS, 6.5, 4.5)
  send(BRAVE, 7, 5)
  if (!after(1490)) return
  look(2, 12)
  if (!after(1510)) return
  look(9, 124)
  cast(LAND_BRIDGE, 9.5, 125.5)

  // Queue the near bank before the huts or the Braves cannot find a route.
  if (!after(1640)) return
  p.charge(LIGHTNING, true)
  p.charge(LAND_BRIDGE, false)
  send(PREACHERS, 14, 103)
  send(BRAVE, 12, 116, true)
  walk(15, 102)
  march(10, 116)
  if (!after(1720)) return
  look(13, 124)
  if (!after(1860)) return
  look(15, 109)
  if (!after(1960)) return
  look(14, 101)
  if (!after(2060)) return
  look(20, 103)
  if (!after(2160)) return
  send(BRAVE, 23, 105)
  if (!after(2230)) return
  march(16, 109)
  if (!after(2310)) return
  look(24, 104)
  const green = () => enemies(MATAK).find(o => o.model === SHAMAN)

  // Blast the advancing Matak Preacher before he can convert the Braves.
  if (!after(2360)) return
  march(18, 103)
  if (!after(2420)) return
  look(19, 104)
  const priest = () =>
    near(
      enemies(MATAK).filter(o => o.model === PREACHER),
      p.shaman() ?? cell(18, 103)
    )[0]
  strike(BLAST, priest())
  if (!after(2460)) return
  p.charge(BLAST, true)
  p.charge(LIGHTNING, false)
  strike(BLAST, priest())
  if (!after(2500)) return
  send(PREACHERS, 24, 101)
  send(BRAVE, 26, 99)
  march(20, 101)
  if (!after(2580)) return
  look(23, 99)
  if (!after(2630)) return
  p.charge(LAND_BRIDGE, true)
  p.charge(BLAST, false)

  // Keep the high ground. Use Lightning on the Shaman and charge a third crossing.
  if (!after(2690)) return
  look(24, 96)
  if (!after(2790)) return
  strike(LIGHTNING, green())
  if (!after(2860)) return
  p.charge(LIGHTNING, true)
  p.charge(LAND_BRIDGE, false)
  if (!after(2900)) return
  send(PREACHERS, 14, 95)
  if (!after(2980)) return
  look(21, 97)
  strike(BLAST, priest())
  if (!after(3070)) return
  look(15, 98)

  // Draw the last defenders toward the sermons and catch the returning Shaman.
  if (!after(3230)) return
  send(BRAVE, 16, 101)
  if (!after(3330)) return
  look(22, 99)
  strike(LIGHTNING, green())
  if (!after(3400)) return
  look(17, 98)
  strike(LIGHTNING, green())
  if (!after(3450)) return
  look(13, 93)
  strike(LIGHTNING, green())
  p.charge(BLAST, true)
  if (!after(3600)) return
  send(BRAVE, 13, 94)
  if (!after(3710)) return
  look(18, 88)
  if (!after(3780)) return
  look(17, 98)
  if (!after(3800)) return
  strike(LIGHTNING, green())
  p.charge(BLAST, false)
  if (!after(3840)) return
  look(17, 97)
  if (!after(3970)) return

  // Winning Erode from the Matak starts its charge. Keep the mana for Lightning.
  p.charge(ERODE, false)

  // A tower on the ridge extends Land Bridge far enough to reach the Dakini.
  const ridge = cell(10.5, 114.5)
  look(10, 114)
  if (!p.build(TOWER, ridge)) return
  if (!p.until(site, 30)) return
  const post = site()!
  say('Tower at ' + post.x / 512 + ',' + post.y / 512)
  p.kind(BRAVE)
  p.wait(5)
  const ridgeTree = near(
    p.things(SCENERY).filter(o => o.model < 7 && p.visible(o)),
    post
  )[0]
  if (ridgeTree) p.order(p.on(ridgeTree), 8, true)
  p.go(post, 1400)
  p.order(p.at(post, 500), 8)
  p.drop()
  march(18, 103, true)
  walk(10.5, 115)
  send(PREACHERS, 11, 115)
  send(WARRIOR, 10, 115)
  send(FIREWARRIORS, 10, 116)
  const ridgeTower = () => p.things(BUILDING, TOWER, BLUE).find(o => o.state === FINISHED)
  if (!p.until(ridgeTower, 2800)) return
  say('Ridge tower ready')
  const keep = ridgeTower()!
  p.drop()
  p.her()
  p.go(keep, 1200)
  p.wait(5)
  p.order(p.on(keep), 8)
  p.drop()

  if (!p.until(() => p.shaman()?.state === HOUSED, 1600)) return
  say('Shaman inside the tower')
}
