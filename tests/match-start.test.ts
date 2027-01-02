// How a match begins: the maps and names, what rests in it, and that nothing of the page is left in it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { drawMap, listMaps } from '../app/match/maps.ts'
import type { Game } from '../bridge/game.ts'
import { Match } from '../bridge/match.ts'
import { fileOf, type MatchFile } from '../bridge/match-file.ts'
import { type MatchPlan, startMap } from '../bridge/match-start.ts'
import { sumOf } from '../bridge/match-sum.ts'
import { canSave } from '../bridge/save.ts'
import { CHEATS_ON, MENUS, NETWORK, QUESTION } from '../bridge/situation.ts'
import { Bot } from './match-bot.ts'
import { again, booted, files, skip } from './match-play.ts'

/** Place of the number of players in a header. */
const PLAYERS = 0x58
/** Asks for the word that switches the cheats on. */
const CHEAT_WORD = 0x51
/** The keys for a quick save and for loading it. */
const QUICK = [0x43, 0x42]

test('each map has its name, its seats and a picture', { skip }, async () => {
  const game = await booted(80)
  const maps = listMaps(game)
  assert.equal(new Set(maps.map(({ name, players }) => `${name} ${players}`)).size, 27)
  for (const [number, title] of Object.entries({
    99: 'Multiple Choice',
    133: 'Pressure Point',
    134: 'Demo',
  }))
    assert.equal(maps.find(({ map }) => map === Number(number))!.name, title)
  // That number can be a mission of a mod
  assert.equal(game.levelTitle(101), '')
  assert.equal(drawMap(game, { read: () => undefined }, 133), undefined)
  // Nothing else, or the page would load all the lands for its small pictures
  await files.load('maps')
  for (const { map, players } of maps) {
    const path = `levels/levl2${String(map).padStart(3, '0')}.hdr`
    assert.equal(files.read(path)![PLAYERS], players)
    const { pixels, starts, width } = drawMap(game, files, map)!
    // Nothing else is black
    const black = new Uint32Array(pixels.buffer).filter(pixel => pixel === 0xff000000).length
    assert.equal(black, 16 * players, `map ${map}`)
    // Each has its own colour
    const at = starts.map(
      ({ x, y }) => new Uint32Array(pixels.buffer)[Math.floor(y) * width + Math.floor(x)]
    )
    assert.equal(new Set(at).size, players)
  }
})

test('names stand where the original has them, and cheats and saves rest', { skip }, async () => {
  const game = await booted(80)
  const { state, engine, globals } = game
  game.action(CHEAT_WORD)
  assert.ok(globals.session_flags & CHEATS_ON)
  game.milliseconds = 5000
  startMap(game, { map: 80, seat: 0, names: ['Zoë Čapek', 'Борис, the 15th of his name'] })
  assert.equal(game.levelTitle(101), 'Angels')
  const names = (at: number, size: number) => [0, 1, 2].map(tribe => game.words(at + tribe * size))
  const wanted = ['Zoë Capek', '?????, the 15th', 'Chumara']
  assert.deepEqual(names(state.tribe_names, 34), wanted)
  assert.deepEqual(names(engine.address('player_names'), 32), wanted)
  game.action(CHEAT_WORD)
  assert.ok(!(globals.session_flags & CHEATS_ON))
  assert.ok(!canSave(game))
  assert.equal(state.level_clock, 0)
  globals.session_flags &= ~NETWORK
  assert.ok(canSave(game))
  // After a match they are as they were before it
  for (const mine of [0, CHEATS_ON]) {
    globals.session_flags = (globals.session_flags & ~CHEATS_ON) | mine
    const match = new Match(game, { map: 80, seat: 0 }, { now: () => 0, send() {} })
    assert.ok(!(globals.session_flags & CHEATS_ON))
    match.end()
    assert.equal(globals.session_flags & (CHEATS_ON | NETWORK), mine)
  }
})

test('the keys for a quick save ask nothing in a match, and send nothing', { skip }, async () => {
  const game = await booted(80)
  let sent = 0
  const match = new Match(game, { map: 80, seat: 0 }, { now: () => 0, send: () => sent++ })
  const asks = () => {
    game.tick({ turn: true })
    // The opening flight has locked it
    game.engine.call('unlock_input', 0xff)
    for (let i = 0; i < 2 * QUICK.length; i++)
      game.tick({ controls: () => game.key(QUICK[i >> 1]!, i % 2 === 0) })
    game.tick({ turn: true })
    return game.globals.session_flags & QUESTION
  }
  assert.equal(asks(), 0)
  match.end()
  // The same keys in a mission
  await files.load('mission 5')
  game.start(5, 'single')
  assert.notEqual(asks(), 0)
  assert.equal(sent, 0)
})

/** A match by itself, with every order of a bot in the next turn. */
function play(game: Game, plan: MatchPlan, turns: number): [sum: number, file: MatchFile] {
  let now = 0
  const news: number[] = []
  const match = new Match(game, plan, {
    now: () => now,
    send: bytes => {
      if (bytes.length === 15) news.push(...bytes.subarray(0, 4), plan.seat, ...bytes)
    },
  })
  const bot = new Bot(game, 5)
  while (match.certainTurn < turns) {
    now += 1000 / 12
    bot.point()
    game.tick({
      turn: true,
      controls() {
        bot.use()
        bot.think()
        match.give()
      },
    })
    match.hear(Uint8Array.of(...new Uint8Array(Uint32Array.of(match.turn).buffer), ...news))
    news.length = 0
    match.work(1000)
  }
  const sum = sumOf(game.engine)
  match.end()
  return [sum, fileOf(match, 'test')]
}

test('nothing of one match gets into the next one', { skip }, async () => {
  const [fresh, used] = [await booted(80), await booted(80)]
  const plan = { map: 80, seat: 0, empty: [1] }
  const [sum, file] = play(fresh, plan, 900)
  assert.equal(again(used, file), sum)
  assert.equal(again(used, file), sum)
  // Two of these four tribes are not on the smaller map
  await files.load('mission 133')
  again(used, { ...file, plan: { map: 133, seat: -1 } })
  assert.equal(again(used, { ...file, plan: { ...plan, seat: -1 } }), sum)
})

test('a match goes the same from its file, whatever was played before', { skip }, async () => {
  const fresh = await booted(94)
  const [sum, file] = play(fresh, { map: 94, seat: 1, seed: 7, names: ['Ann', 'Bob'] }, 400)
  assert.ok(file.orders.length > 20)
  await files.load('mission 1', 'mission 5', 'demo 1', 'menu', 'star map', 'levels')
  const text = JSON.parse(JSON.stringify(file)) as MatchFile
  const before: ((game: Game) => void)[] = [
    game => game.start(5, 'single'),
    game => game.demo(),
    // The star map
    game => void game.engine.call('start_campaign'),
    game => (game.engine.call('start_campaign'), game.start(1, 'campaign')),
  ]
  for (const begin of before) {
    const [used, other] = [await booted(94), await booted(94)]
    const plays = (game: Game) => {
      begin(game)
      for (let i = 0; i < 300; i++) game.tick({ turn: i % 3 === 0 })
      return sumOf(game.engine)
    }
    plays(used)
    assert.equal(again(used, text), sum)
    assert.equal(again(used, text), sum)
    assert.notEqual(again(used, { ...text, orders: [] }), sum)
    // Esc in the main menu goes back into a mission that was left, but not into a match
    used.engine.call('set_interface_state_2_3', MENUS)
    used.engine.call('leave_main_menu')
    assert.equal(used.globals.interface_state_2, MENUS)
    // And the match changes nothing of what comes after it. The star map has no sum
    if (begin !== before[2]) assert.equal(plays(used), plays(other))
  }
})
