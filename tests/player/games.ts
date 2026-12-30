/**
 * Plays games as a player would, and writes them down for replay.ts and replay.py.
 *
 *     node tests/player/games.ts [NAME ...] [--out FOLDER] [--show]
 *
 * Without names it plays those that have no file yet. The files go to tests/player/recordings/. The original
 * then plays them once and confirms them, see tests/original/all.py. After that they stay as they are.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { CameraMan } from '../../app/controls/camera.ts'
import { Recorder } from '../../app/developer/record.ts'
import { pack, type Start } from '../../app/developer/recording.ts'
import { LOST, WON } from '../../bridge/situation.ts'
import { BUILDING, distance, PERSON, Person, type Place, PLAN, SCENERY, VEHICLE } from './person.ts'
import { createPlayer } from '../original/player.ts'
import { begin } from '../original/replay.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: new URL('recordings/', import.meta.url).pathname },
    show: { type: 'boolean', default: false },
  },
})

const [BRAVE, WARRIOR, SHAMAN] = [2, 3, 7]
const [HUT, WARRIOR_CAMP, VAULT] = [1, 7, 18]
const [BLAST, LIGHTNING, LAND_BRIDGE, CONVERT] = [2, 3, 12, 17]
/** All but Armageddon, which ends the mission. */
const SPELLS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 20]
const [WILD, HEAD] = [1, 9]
/** `person.state`, and `building.state` of a finished one. */
const [IN_HOUSE, IDLE, FINISHED] = [21, new Set([17, 19]), 2]

type Say = (what: string) => void

/** What everybody asks for in a game, by short names. */
function around(person: Person) {
  const { game } = person
  const shaman = () => person.own(PERSON, SHAMAN)[0]
  return {
    shaman,
    idle: (model?: number) =>
      person.own(PERSON, model).filter(one => IDLE.has(one.state) && one.model !== SHAMAN),
    army: () =>
      person.own(PERSON).filter(({ model, state }) => model !== BRAVE && state !== IN_HOUSE),
    finished: (model: number) =>
      person.own(BUILDING, model).filter(({ state }) => state === FINISHED),
    enemies: () => person.things(PERSON).filter(({ tribe }) => tribe >= 0 && tribe !== person.me),
    won: () => (game.globals.session_flags & WON) !== 0,
  }
}

const near = <T extends Place>(things: T[], place: Place): T[] =>
  things.toSorted((a, b) => distance(a, place) - distance(b, place))

/** The Shaman strikes who is near her, then all fighters go for the next enemy. */
function attack(person: Person): void {
  const { shaman, army, enemies } = around(person)
  const she = shaman()
  const [close] = she ? near(enemies(), she) : []
  if (she && close && distance(close, she) < 6000) {
    const spell = [LIGHTNING, BLAST].find(one => person.shots(one) > 0)
    if (spell) person.cast(spell, close)
  }
  const [first] = army()
  const next = first && near(enemies(), first)[0]
  if (!next) return
  person.go(first)
  person.select(army().slice(0, 14))
  person.send(next)
}

/** From the opening to victory: heads and vault, huts, a camp, warriors, war beyond the sea. */
function winMissionOne(person: Person, say: Say) {
  const { game } = person
  const { shaman, idle, army, finished, enemies, won } = around(person)
  person.begin()
  const { x, y } = shaman()!
  const home = { x, y }
  const [southern, northern] = near(person.things(SCENERY, HEAD), home)

  /** The Shaman lays land from the shore on this side towards a place. */
  const bridge = (to: Place) => {
    person.until(() => person.shots(LAND_BRIDGE) > 0)
    const shots = person.shots(LAND_BRIDGE)
    person.cast(LAND_BRIDGE, to)
    person.until(() => person.shots(LAND_BRIDGE) < shots, 2000)
    person.wait(300)
  }

  person.go(home)
  person.select(idle())
  person.send(southern!)
  person.lookAround()
  person.until(() => person.shots(LAND_BRIDGE) > 1)
  say('bridges are earned')
  person.go(home)
  for (let i = 0; i < 3; i++) person.build(HUT, home)
  bridge({ x: 3.5 * 512, y: 120 * 512 })
  person.select([shaman()!])
  person.send(person.things(BUILDING, VAULT)[0]!)
  person.go(home)
  person.until(() => person.knows(WARRIOR_CAMP), 6000)
  person.lookAround()
  say('the camp is known')

  person.build(WARRIOR_CAMP, home)
  person.until(() => finished(WARRIOR_CAMP).length > 0, 6000)
  person.select(idle().slice(0, 3))
  person.send(northern!)
  while (person.own(PERSON, WARRIOR).length < 15 && game.state.turn < 6000) {
    const [camp] = finished(WARRIOR_CAMP)
    if (camp && idle(BRAVE).length > 1) {
      person.go(camp)
      person.select(idle(BRAVE).slice(0, 4))
      person.send(camp)
    }
    person.wait(300)
  }
  say('warriors are trained')

  const shore = { x: 3 * 512, y: 0 }
  person.go(army()[0]!)
  person.select(army())
  person.send(shore)
  person.until(() => army().every(one => distance(one, shore) < 2500), 3000)
  bridge({ x: 3 * 512, y: 7.5 * 512 })
  for (let i = 0; !won() && i < 60; i++) {
    attack(person)
    person.until(won, 200)
    say(`${army().length} fight, ${enemies().length} are left`)
  }
  say(won() ? 'won' : 'not won')
  person.wait(400)
}

/** Some minutes with whatever the mission has: a bit of everything. */
function play(person: Person, say: Say) {
  const { game } = person
  const { shaman, idle, enemies } = around(person)
  person.begin()
  say('it begins')
  const { x, y } = shaman()!
  const home = { x, y }
  const end = game.state.turn + 1200
  person.go(home)
  const [vault] = near(person.things(BUILDING, VAULT), home)
  const [head] = near(person.things(SCENERY, HEAD), home)
  const [boat] = near(person.things(VEHICLE), home)
  if (person.build(HUT, home)) say('a hut is planned')
  if (boat && idle().length) {
    person.select(idle().slice(0, 3))
    person.send(boat)
    say('to the boat')
  }
  person.lookAround()
  const [someone] = near(idle(), home)
  const [house] = [...person.own(BUILDING), ...person.own(PLAN), ...person.things(BUILDING)]
  if (someone && house) person.useMouse(someone, house)
  say('the mouse is tried')
  const cast = new Map<number, number>()
  for (let i = 0; game.state.turn < end; i++) {
    const she = shaman()
    if (i % 4 === 0 && she && (vault ?? head)) {
      person.select([she])
      person.send((vault ?? head)!)
    } else if (i % 4 === 1 && head && idle(BRAVE).length) {
      person.box({ x: home.x - 2500, y: home.y - 2500 }, { x: home.x + 2500, y: home.y + 2500 })
      person.send(head)
    } else if (i % 4 === 2 && she) {
      // Each spell once before one comes again
      const [spell] = SPELLS.filter(one => person.shots(one) > 0).toSorted(
        (a, b) => (cast.get(a) ?? 0) - (cast.get(b) ?? 0)
      )
      const [target] = near(spell === CONVERT ? person.things(PERSON, WILD) : enemies(), she)
      if (spell) {
        cast.set(spell, (cast.get(spell) ?? 0) + 1)
        const close = target && distance(target, she) < 5000
        person.cast(spell, close ? target : { x: she.x + 1500, y: she.y + 1500 })
        say(`spell ${spell}`)
      }
    } else attack(person)
    person.until(() => false, 200)
    say(`${person.own(PERSON).length} people`)
  }
}

/** Random orders, buildings, keys and spells of all kinds, also for people in boats and balloons. */
function wander(person: Person, say: Say) {
  const { game } = person
  person.begin()
  say('it begins')
  const act = createPlayer(game, SEEDS[game.globals.level_number] ?? 1, true)
  const { pressButton } = game
  const pressed: number[] = []
  person.also = () => {
    for (const spell of game.state.turn % 100 ? [] : SPELLS)
      game.engine.call('set_spell_stock', person.me, spell, 2)
    // The page presses a button between two ticks
    game.pressButton = id => void pressed.push(id)
    act()
    game.pressButton = pressButton
  }
  const end = game.state.turn + 1200
  while (game.state.turn < end && !(game.globals.session_flags & (WON | LOST))) {
    pressed.splice(0).forEach(id => game.pressButton(id))
    person.wait()
    if (game.state.turn % 300 === 0) say('')
  }
}

const MISSIONS = 25
/** With these the player of `wander` lives for about 1000 turns or longer, elsewhere with 1. */
const SEEDS: Record<number, number> = { 1: 8, 5: 3, 7: 2, 8: 3, 9: 2, 10: 3, 18: 3, 22: 5 }
const GAMES: Record<
  string,
  { mission: number; start?: Start; play(person: Person, say: Say): void }
> = {
  'mission-1': { mission: 1, play: winMissionOne },
  'mission-2': { mission: 2, play },
  'mission-5': { mission: 5, play },
  'mission-9': { mission: 9, play, start: 'campaign' },
  'mission-12': { mission: 12, play },
  ...Object.fromEntries(
    Array.from({ length: MISSIONS }, (_, i) => [
      `random-${i + 1}`,
      { mission: i + 1, play: wander },
    ])
  ),
}

const wanted = positionals.length
  ? positionals
  : Object.keys(GAMES).filter(name => !existsSync(`${values.out}/${name}.gz`))
mkdirSync(values.out, { recursive: true })
for (const name of wanted) {
  const { mission, start = 'single', play: strategy } = GAMES[name]!
  const game = await begin({ mission, start, land: false })
  const person = new Person(game, new CameraMan(game))
  const recorder = new Recorder(game, false)
  recorder.start()
  const say = (what: string) => {
    const people = Array.from(
      { length: game.state.tribe_count },
      (_, i) => game.tribe(i).people_count
    )
    if (values.show)
      console.log(
        `  tick ${recorder.result!.ticks}, turn ${game.state.turn}, people ${people.join(' ')}: ${what}`
      )
  }
  strategy(person, say)
  const { result } = recorder
  const file = await pack(result!)
  writeFileSync(`${values.out}/${name}.gz`, file)
  console.log(`${name}: ${result!.ticks} ticks, ${game.state.turn} turns, ${file.length} bytes`)
}
