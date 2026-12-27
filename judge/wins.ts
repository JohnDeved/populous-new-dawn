/**
 * Wins missions with keys and clicks on what the picture shows, and records them.
 *
 *     node judge/wins.ts [MISSION ...] [--show]      writes judge/recordings/win-N.gz
 *
 * judge/replay.py plays such a file in the original once, and judge/replay.ts plays it again after
 * each change. Any win is good: it is about the whole way. The tricks are in original/docs/tactics.md.
 */
import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { pack } from '../app/developer/recording.ts'
import { apart } from './eye.ts'
import { cell, near, Quick, type Someone, type Thing } from './quick.ts'

const [BLAST, TORNADO] = [2, 4]
const [BRAVE, WARRIOR] = [2, 3]
/** `building.model`. Huts have three sizes. */
const [HUT, LARGE_HUT, WARRIOR_CAMP] = [1, 3, 7]
/** `object.class`, and `scenery.model` of a stone head. */
const [BUILDING, SCENERY, PLAN, HEAD] = [2, 5, 9, 9]
/** `person.state` */
const [SWIMS, WALKS, RESTS, HOUSED, CASTS, FIGHTS] = [2, 10, 19, 21, 22, 25]
/** `building.state` */
const FINISHED = 2
/** A game that takes longer is lost. */
const LONGEST = 20_000

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { show: { type: 'boolean' } },
})

/** What a player does in most missions. `foe` is the tribe to beat. */
class Commander {
  readonly p: Quick
  readonly foe: number
  private readonly last = { army: 0, she: 0, blast: 0, tornado: 0, recruits: 0 }
  private prey = 0

  constructor(p: Quick, foe: number) {
    this.p = p
    this.foe = foe
  }

  say(what: string): void {
    if (!values.show) return
    const { p, foe } = this
    const people = `${p.braves().length} Braves, ${p.people(0, WARRIOR).length} Warriors`
    const enemies = `${p.people(foe).length} enemies, ${this.homes().length} buildings`
    console.log(`${String(p.turn).padStart(6)} ${what}: ${people}, ${enemies}`)
  }

  camp(): Thing | undefined {
    return this.p.things(BUILDING, WARRIOR_CAMP, 0).find(one => one.state === FINISHED)
  }
  huts(): number {
    return this.p.things(BUILDING, undefined, 0).filter(one => one.model <= LARGE_HUT).length
  }
  plans(): number {
    return this.p.things(PLAN, undefined, 0).length
  }
  private homes() {
    return this.p.things(BUILDING, undefined, this.foe)
  }
  /** Those who have nothing to do. */
  idle(): Someone[] {
    return this.p.braves().filter(one => one.state === RESTS)
  }

  send([first, ...others]: Someone[], to: Thing): void {
    if (!first) return
    this.p.pick(first)
    for (const one of others) this.p.add(one)
    this.p.go(to, 2200)
    this.p.order(this.p.on(to), 40)
  }
  /** Five Braves, also from the huts, go to the camp. */
  train(): void {
    const { p } = this
    p.kind(BRAVE, 'five')
    p.go(this.camp()!, 2200)
    p.order(p.on(this.camp()!), 40)
  }

  /** One round of a war: all Warriors go for the nearest enemy, the Shaman follows and casts. */
  fight(): void {
    const { p, last } = this
    if (this.camp() && p.braves().length > 9 && p.turn > last.recruits + 200) {
      last.recruits = p.turn
      this.train()
    }
    const army = p.people(0, WARRIOR).filter(one => one.state !== HOUSED)
    if (!army.length) return
    const she = p.shaman()
    const foes = p.people(this.foe).filter(one => one.state !== SWIMS)
    const outside = foes.filter(one => one.state !== HOUSED)
    const homes = this.homes()
    const close = near(army, she ?? army[0]!)
    const front = near(army, close[Math.floor(army.length / 2)]!)[0]!
    this.attack([
      ...near(outside, front).filter(one => apart(one, front) < 12 * 512),
      ...near(homes, front),
      ...near(foes, front),
    ])
    if (!she || she.state === FIGHTS || she.state === CASTS) return

    // A Tornado for a building with people in it
    const people = (home: Thing) =>
      foes.filter(one => one.state === HOUSED && apart(one, home) < 1300).length
    const target = near(
      homes.filter(home => people(home) >= 2 || homes.length < 3),
      she
    ).find(home => apart(home, she) < 6.5 * 512)
    if (target && p.shots(TORNADO) && p.turn > last.tornado + 60) {
      last.tornado = p.turn
      p.go(target, 2200)
      if (p.cast(TORNADO, p.on(target), 12)) this.say('Tornado')
      p.drop()
      return
    }
    // A Blast where most enemies stand, and few of our own, whom it throws too
    const crowd = (at: Thing) =>
      outside.filter(one => apart(one, at) < 1000).length -
      1.5 * army.filter(one => apart(one, at) < 700).length
    const best = outside
      .filter(one => apart(one, she) < 5.5 * 512)
      .toSorted((a, b) => crowd(b) - crowd(a))[0]
    if (best && p.shots(BLAST) && crowd(best) >= 1 && p.turn > last.blast + 12) {
      last.blast = p.turn
      p.go(best, 2200)
      p.cast(BLAST, p.on(best), 8)
      p.drop()
      return
    }
    if (p.turn > last.she + 30) this.follow(she, front, outside, homes)
  }
  private attack([next]: Thing[]): void {
    const { p, last } = this
    if (!next || p.turn <= last.army + (next.id === this.prey ? 90 : 25)) return
    last.army = p.turn
    this.prey = next.id
    p.kind(WARRIOR)
    p.go(next, 2200)
    p.order(p.on(next), 20)
  }
  /** She stays a few cells behind the front. */
  private follow(she: Someone, front: Someone, outside: Someone[], homes: Thing[]): void {
    const { p } = this
    const [threat] = near(outside, she)
    if (threat && apart(threat, she) < 1200 && p.shots(BLAST)) return
    const [home] = near(homes, she)
    if (apart(she, front) <= 4 * 512 && !(home && apart(home, she) > 6 * 512)) return
    this.last.she = p.turn
    p.drop()
    p.her()
    p.go(front, 2000)
    p.order(p.at(front, 900), 15)
  }
}

/**
 * Night Falls. The Matak stay at home and are never more than 27, so there is time, but nothing is
 * won by waiting. One Brave opens the way to the head with the Tornadoes, two earn them.
 */
function winTwo(p: Quick): void {
  const c = new Commander(p, 3)
  const heads = p.things(SCENERY, undefined).filter(one => one.model === HEAD)
  const totem = near(heads, cell(75, 67))[0]!
  const tornadoes = near(heads, cell(102, 48))[0]!
  p.until(() => p.free && p.turn > 80)
  p.kind(BRAVE, 'one')
  p.go(totem, 2200)
  p.order(p.on(totem), 60)
  c.say('One Brave goes to the Totem')
  p.build(WARRIOR_CAMP, cell(86, 52))
  const places = [cell(86, 47), cell(90, 52), cell(82, 47)]
  let priests: Someone[] = []
  let [built, trained] = [0, 0]
  let war = false
  while (p.turn < LONGEST && !p.won) {
    if (war) c.fight()
    else {
      const plans = c.plans()
      if (!priests.length && p.turn > 420) {
        const two = near(c.idle(), tornadoes).slice(0, 2)
        if (two.length === 2) {
          c.send(two, tornadoes)
          p.wait(30)
          // There is no way before the Totem has raised the ground
          if (two.some(one => one.state === WALKS)) priests = two
        }
      }
      if (c.camp() && !plans && places.length && p.turn > built + 60) {
        built = p.turn
        p.build(HUT, places.shift()!)
        c.say('A hut')
      }
      const stay = (plans ? 8 : 5) + (p.turn < 1700 ? 2 : 0)
      if (c.camp() && p.braves().length > stay && p.turn > trained + 110) {
        trained = p.turn
        c.train()
        c.say('Five learn to fight')
      }
      if (p.people(0, WARRIOR).length >= 8) {
        war = true
        c.say('War')
      }
    }
    p.wait(war ? 4 : 20)
  }
  c.say(p.won ? 'Won' : 'Lost')
}

const WINS: Record<string, (p: Quick) => void> = { 2: winTwo }

for (const mission of positionals.length ? positionals : Object.keys(WINS)) {
  const p = await Quick.start(Number(mission))
  WINS[mission]!(p)
  if (!p.won) throw new Error(`Mission ${mission} is not won`)
  const { turn } = p
  p.wait(60)
  const file = await pack(p.recorder.result!)
  writeFileSync(new URL(`recordings/win-${mission}.gz`, import.meta.url), file)
  console.log(`Mission ${mission}: won in turn ${turn}, ${file.length} bytes`)
}
