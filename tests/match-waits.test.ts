/**
 * What an own order does to the screen was right when the player gave it. When it counts later, he has gone on. So the
 * same hand as in match-clicks.test.ts does each act, and then clicks quickly on somebody else and on the ground,
 * while the orders of the act still wait. All orders, and who is chosen, have to be the same as with orders that come in time.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { acts } from './match-acts.ts'
import { createHand, type Hand, type Line, RIGHT } from './match-hand.ts'
import { skip } from './match-play.ts'
import { HELPER, PERSON } from './match-table.ts'

const CHOSEN = 0x80
const [HUT, POST, LIGHTNING] = [1, 17, '9']
const ground = [7, 16] as const

/** The orders wait two turns and more. Then they come while he points, while his button is down, and between two clicks. */
const WAITS: (Line & { rest: number })[] = [
  { trip: 400, rest: 0 },
  { trip: 500, rest: 30 },
]
/** They were in time for him, and the server lets them count when he has seen the next turns already. */
const MOVED = { later: 4, rest: 0 }
/** While the game stands still it hears no clicks, and when that begins and ends is up to the turns. */
const STOPS = new Set(['pause', 'pause, and go on', 'clicks in a pause'])
/** An Armageddon lets go of all people when it begins, and that too is up to the turns. */
const ARMAGEDDON = 'cast 18'

let made: Promise<Hand> | undefined

function next(hand: Hand) {
  const { button, key, mouse, point, run, site } = hand
  function click(to: Parameters<typeof point>[0], which?: number) {
    point(to)
    run(17)
    mouse(true, which)
    run(50)
    mouse(false, which)
    run(17)
  }
  const send = () => (click('firewarrior'), click(ground))
  return {
    send,
    'one more': () => (
      click('firewarrior'),
      hand.holding('Ctrl', () => click('spy')),
      click(ground)
    ),
    'let go': () => (click('firewarrior'), click([1, 11], RIGHT), click('spy'), click(ground)),
    'three ways': () => (
      click('firewarrior'),
      hand.holding('Ctrl', () => (click([1, 17]), click([2, 17]))),
      click(ground)
    ),
    'a box': () => (hand.drag([-5, 10], [1, 13]), click(ground)),
    'a spell': () => (key(LIGHTNING, 30), click([4, 12]), send()),
    'a hut': () => (
      key('Insert', 30),
      button('click_building_button', HUT),
      click(site(0)),
      send()
    ),
  }
}

/** The orders without their turns, and who is chosen at once and in the end. */
function play(hand: Hand, act: () => void, goOn: () => void, line: Line & { rest: number }) {
  const { game } = hand
  const chosen = () => {
    const all: number[] = []
    game.each(({ id, address }) => {
      if (game.view('person', address).selection_flags & CHOSEN) all.push(id)
    }, PERSON)
    return all.join()
  }
  hand.begin(false, line)
  act()
  hand.run(line.rest)
  goOn()
  const atOnce = chosen()
  hand.run(600)
  const orders = hand.orders().map(one => `${one[12]!.toString(16)}: ${one.subarray(4, 12).join()}`)
  return { orders, atOnce, inTheEnd: chosen() }
}

test('an own order that waits does not get in the way of the next click', { skip }, async t => {
  const hand = await (made ??= createHand())
  const goesOn = next(hand)
  const { [ARMAGEDDON]: _, ...all } = acts(hand)
  const compare = (name: string, goOn: () => void) => {
    const [act] = all[name]!
    const inTime = play(hand, act, goOn, { rest: 0 })
    const stops = STOPS.has(name)
    for (const line of stops ? WAITS.slice(0, 1) : WAITS) {
      assert.deepEqual(play(hand, act, goOn, line), inTime, JSON.stringify(line))
      assert.equal(hand.back, 0)
    }
    if (stops) return
    assert.deepEqual(play(hand, act, goOn, MOVED), inTime, 'moved')
  }
  for (const name of Object.keys(all)) await t.test(name, () => compare(name, goesOn.send))
  for (const [what, goOn] of Object.entries(goesOn).slice(1))
    for (const name of ['walk', '3 ways', '8 ways', 'one more', 'let go', 'a spell put away'])
      await t.test(`${name}, then ${what}`, () => compare(name, goOn))
})

test('what he has in his hand stays under the pointer', { skip }, async t => {
  const hand = await (made ??= createHand())
  const { button, click, game, key, point, run, site } = hand
  const { globals, state } = game
  let shown = new Set<string>()
  // As the next picture shows it
  const stop = game.events.on('tick', () => {
    const { guard_post_preview: post, preview_cell: cell } = globals
    const at = state.cells + (((cell & 0xfe) >> 1) + ((cell & 0xfe00) >> 2)) * game.sizeOf('cell')
    const kind = post ? game.view('object', post).class : 0
    shown.add(`${kind} ${game.view('cell', at).flags}`)
  })
  t.after(stop)
  for (const model of [HUT, POST]) {
    hand.begin(false, { trip: 1200 })
    click('warrior')
    click(ground)
    key('Insert', 30)
    button('click_building_button', model)
    point(model === HUT ? site(0) : [3, 11])
    run(60)
    shown = new Set()
    run(1000)
    assert.equal(shown.size, 1, [...shown].join())
    if (model === POST) assert.ok([...shown][0]!.startsWith(`${HELPER} `))
  }
})
