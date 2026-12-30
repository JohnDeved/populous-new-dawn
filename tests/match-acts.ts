/** What a player can do in a match with mouse and keys, for match-clicks.test.ts. */
import { SPELLS } from './match-bot.ts'
import { type Hand, MIDDLE, RIGHT } from './match-hand.ts'

/** What he does, the orders that go out, and what is different on his screen afterwards. */
type Act = [does: () => void, orders: string, screen: string]

/** Places on the ground are in cells from where his tribe has begun. */
export function acts(hand: Hand): Record<string, Act> {
  const { button, click, drag, entry, hold, holding, key, mouse, open, point } = hand
  const { run, site, spell } = hand
  /** Keys of buttons: a kind of people, a task of them, a kind of vehicle, and buildings. */
  const [BRAVES, SHAMAN, WAITS, BOATS, HUT, POST] = [2, 7, 1, 2, 1, 17]
  /** No level gives this spell to a player. */
  const NO_BUTTON = 20
  /** The Shaman casts it from wherever she is. */
  const FAR = 17
  const ground = [2, 16] as const
  const away = [1, 11] as const
  /** He chooses somebody and clicks on something. */
  const send = (who: string, to: Parameters<Hand['click']>[0]) => () => {
    click(who)
    click(to)
  }
  /** One way after the other, all but the last with Ctrl. */
  const ways = (count: number) => () => {
    click('brave')
    holding('Ctrl', () => {
      for (let i = 1; i < count; i++) click([i - 4, 17])
    })
    click([5, 17])
  }
  const cast = (number: number, to: Parameters<Hand['click']>[0]) => () => {
    spell(number)
    click(to)
  }
  const each = (keys: string, time?: number) => () => keys.split(' ').forEach(one => key(one, time))
  const keep = each('Shift+1 Shift+2 Shift+3 Shift+4 Shift+5 Shift+6')
  /** He takes a building in hand. */
  const take = (model: number) => {
    key('Insert')
    button('click_building_button', model)
  }
  const people = (call: string, model?: number, side?: number) => () => {
    key('PageUp')
    button(call, model, side)
  }
  const withKey = (keys: string, act: () => void) => () => holding(keys, act)

  return {
    // People are sent
    walk: [send('brave', ground), 'choose brave; walk to 2,16', 'chosen brave'],
    'attack a man': [send('warrior', 'foe'), 'choose warrior; fight foe', 'chosen warrior'],
    'attack a hut': [
      send('warrior', 'his hut'),
      'choose warrior; attack his hut',
      'chosen warrior',
    ],
    'go into a hut': [send('brave', 'hut'), 'choose brave; go into hut', 'chosen brave'],
    'chop a tree': [send('brave', 'tree'), 'choose brave; chop at tree', 'chosen brave'],
    'help to build': [send('brave', 'plan'), 'choose brave; build plan', 'chosen brave'],
    'board a balloon': [send('brave', 'balloon'), 'choose brave; board balloon', 'chosen brave'],
    'preach at a man': [
      send('preacher', 'foe'),
      'choose preacher; walk to 10,19',
      'chosen preacher',
    ],
    'spy at a hut': [send('spy', 'his hut'), 'choose spy; spy in his hut', 'chosen spy'],
    'shoot at a hut': [
      send('firewarrior', 'his hut'),
      'choose firewarrior; attack his hut',
      'chosen firewarrior',
    ],
    'a ghost attacks a hut': [
      send('ghost', 'his hut'),
      'choose ghost; attack his hut',
      'chosen ghost',
    ],
    'burn a tree': [send('spy', 'tree'), 'choose spy; burn tree', 'chosen spy'],
    'dress as his tribe': [
      () => (click('spy'), button('click_tribe_icon')),
      'choose spy; dress as tribe 1',
      'chosen spy',
    ],
    'go into all huts': [
      () => (
        click('brave'),
        key('Insert'),
        holding('Shift', () => button('click_building_button', HUT))
      ),
      'choose brave; go into all of kind 1, guards',
      'chosen brave; tab',
    ],
    'help to tear down': [
      () => (open('hut'), entry('hut', -1), send('brave', 'hut')()),
      'tear down hut; choose brave; tear down hut',
      'chosen brave',
    ],
    'wait at a gift': [send('brave', 'gift'), 'choose brave; wait at gift', 'chosen brave'],
    'pray, the Shaman': [send('shaman', 'head'), 'choose shaman; pray at head', 'chosen shaman'],
    'pray, somebody who may not': [send('brave', 'head'), 'choose brave', 'chosen brave'],
    'over water, on foot': [send('brave', [2, -10]), 'choose brave', 'chosen brave'],
    'over water, in a balloon': [
      send('full balloon', [2, -10]),
      'choose crew of full balloon; walk to 2,-10',
      'chosen pilot',
    ],
    'over water, in a boat': [
      send('full boat', [2, -10]),
      'choose crew of full boat; walk to 2,-10',
      'chosen sailor',
    ],
    'walk with Shift': [
      () => (click('brave'), holding('Shift', () => click(ground))),
      'choose brave; walk to 2,16, guards',
      'chosen brave',
    ],
    'walk with Alt': [
      () => (click('brave'), holding('Alt', () => click(ground))),
      'choose brave; walk to 2,16, stays',
      'nothing',
    ],
    'guard the Shaman': [
      () => (click('warrior'), holding('Shift', () => click('shaman'))),
      'choose warrior; follow shaman, guards',
      'chosen warrior',
    ],
    'guard the Shaman, key': [
      () => (click('warrior'), key('G')),
      'choose warrior; guard the Shaman',
      'chosen warrior',
    ],
    'guard a place': [
      () => (click('warrior'), holding('Ctrl+Alt', () => click(ground))),
      'choose warrior; 1. guard 2,16, stays',
      'chosen warrior',
    ],
    'guard an area': [
      () => (click('warrior'), holding('Ctrl+Alt', () => drag([1, 14], [5, 17]))),
      'choose warrior; one more box',
      'chosen warrior',
    ],
    patrol: [
      () => (click('warrior'), holding('Ctrl+Alt', () => (click([1, 14]), click([4, 14])))),
      'choose warrior; 1. guard 1,14, stays; 2. guard 4,14, stays',
      'chosen warrior',
    ],
    ...Object.fromEntries(
      [2, 3, 4, 5, 6, 7, 8].map((count): [string, Act] => [
        `${count} ways`,
        [ways(count), rowOf(count), count < 8 ? 'chosen brave' : 'nothing'],
      ])
    ),
    'scatter people': [() => (click('brave'), key('R')), 'choose brave; scatter', 'chosen brave'],
    'release guards': [() => key('N'), 'release guards', 'nothing'],
    'call to arms': [() => key('B'), 'to arms', 'nothing'],

    // People are chosen
    'one more': [
      () => (click('brave'), holding('Ctrl', () => click('warrior'))),
      'choose brave; choose warrior',
      'chosen brave+warrior',
    ],
    'let go': [() => (click('brave'), click(away, RIGHT)), 'choose brave; let go', 'nothing'],
    'let go, key': [() => (click('brave'), key('Shift+Escape')), 'choose brave; let go', 'nothing'],
    'a box': [() => drag([-5, 10], [1, 13]), 'box', 'chosen preacher+spy+warrior'],
    'a box with Shift': [
      () => (click('brave'), holding('Shift', () => drag([-3.5, 10], [1, 13]))),
      'choose brave; box',
      'chosen spy',
    ],
    'a box with Ctrl': [
      () => (click('brave'), holding('Ctrl', () => drag([-3.5, 10], [1, 13]))),
      'choose brave; one more box',
      'chosen brave+spy',
    ],
    'all in a hut': [
      withKey('Shift', () => click('full hut')),
      'choose all in full hut',
      'nothing',
    ],
    'crew off board': [
      withKey('Shift', () => click('full balloon')),
      'leave full balloon',
      'nothing',
    ],
    groups: [
      () => {
        click('brave')
        keep()
        click(away, RIGHT)
        each('1 2 3 4 5 6')()
      },
      `choose brave; ${inGroups('keep')}; let go; ${inGroups('choose')}`,
      'chosen brave; groups brave',
    ],
    'a second group with Ctrl': [
      () => {
        click('brave')
        key('Shift+1')
        click('warrior')
        each('Shift+2 1 Ctrl+2')()
      },
      'choose brave; keep group 1; choose warrior; keep group 2; choose group 1; choose group 2',
      'chosen brave+warrior; groups brave+warrior; panel warrior',
    ],
    'look at groups': [
      () => {
        click('brave')
        keep()
        each('Alt+1 Alt+2 Alt+3 Alt+4 Alt+5 Alt+6')()
      },
      `choose brave; ${inGroups('keep')}; ${inGroups('choose')}`,
      'chosen brave; groups brave; panel brave; camera',
    ],
    'the last ones again': [
      () => {
        send('brave', ground)()
        click(away, RIGHT)
        key('Shift+Backspace')
      },
      'choose brave; walk to 2,16; let go; choose group 0',
      'chosen brave',
    ],
    'find people': [() => key('T'), 'nothing', 'camera'],
    'only near people, key': [() => key('L'), 'only near 1', 'near'],
    'let go after an order, key': [() => key('Shift+L'), 'nothing', 'options'],

    // Spells
    ...Object.fromEntries(
      SPELLS.filter(one => one !== NO_BUTTON).map((one): [string, Act] => [
        `cast ${one}`,
        [cast(one, [4, 12]), `${one === FAR ? '' : 'walk and '}cast ${one} at 4,12`, 'nothing'],
      ])
    ),
    'cast on a man': [cast(2, 'foe'), 'walk and cast 2 at 10,19', 'nothing'],
    'cast on own people': [cast(17, 'warrior'), 'cast 17 at -3,12', 'nothing'],
    'cast on a hut': [cast(2, 'his hut'), 'walk and cast 2 at his hut', 'nothing'],
    'cast far away': [cast(2, [8, 20]), 'walk and cast 2 at 8,20', 'nothing'],
    'cast near the Shaman, again and again': [
      () => {
        key('H')
        run(1300)
        spell(2)
        holding('Ctrl', () => click([2, 1]))
        run(700)
        click([3, 1])
      },
      'cast 2 at 2,1; cast 2 at 3,1',
      'camera',
    ],
    'a spell put away': [() => (spell(2), click(away, RIGHT)), 'nothing', 'nothing'],
    'a spell put away by the menu': [
      () => (spell(2), each('Escape Escape')()),
      'nothing',
      'nothing',
    ],
    'spell, key 7': [() => key('7'), 'nothing', 'hand a spell'],
    'spell, key 8': [() => key('8'), 'nothing', 'hand a spell'],
    'spell, key 9': [() => key('9'), 'nothing', 'hand a spell'],
    'spell, key 0': [() => key('0'), 'nothing', 'hand a spell'],
    'a spell stops charging': [() => spell(3, RIGHT), 'spell 3 does not charge', 'nothing'],
    'only one spell charges': [
      withKey('Ctrl', () => spell(3, RIGHT)),
      'only spell 3 charges',
      'nothing',
    ],
    'all spells stop charging': [
      withKey('Shift', () => spell(3, RIGHT)),
      'no spell charges',
      'nothing',
    ],

    // Buildings
    'a hut': [() => (take(HUT), click(site(0))), 'building in hand; build 1 at -7,10', 'tab'],
    'a hut, turned': [
      () => (take(HUT), key('Space'), click(site(0))),
      'building in hand; build 257 at -7,10',
      'tab',
    ],
    'two huts': [
      () => (take(HUT), holding('Ctrl', () => click(site(0))), click(site(1))),
      'building in hand; build 1 at -7,10; build 1 at -1,12',
      'tab',
    ],
    'a hut in place of a plan': [
      () => (take(HUT), click('plan')),
      'building in hand; clear the way at plan',
      'hand a building; tab; gone plan',
    ],
    'a hut put away': [() => (take(HUT), click(site(0), RIGHT)), 'building in hand', 'tab'],
    'a hut put away by the menu': [
      () => (take(HUT), each('Escape Escape')()),
      'building in hand',
      'tab',
    ],
    'a guard post': [
      () => (take(POST), click([3, 11])),
      'building in hand; guard post at 3,11',
      'tab',
    ],
    'a plan taken away': [
      withKey('Shift', () => click('plan', RIGHT)),
      'take away plan',
      'gone plan',
    ],
    'a guard post taken away': [
      withKey('Shift', () => click('post', RIGHT)),
      'nothing',
      'gone post',
    ],
    'a swamp taken away': [
      withKey('Shift', () => click('swamp', RIGHT)),
      'take away swamp',
      'gone swamp',
    ],

    // Info panels
    'panel of a man': [() => open('brave'), 'nothing', 'panel brave'],
    'panel of a hut: one': [
      () => (open('full hut'), entry('full hut', 0)),
      'choose in panel inside',
      'chosen inside; panel full hut',
    ],
    'panel of a hut: all': [
      () => (open('full hut'), holding('Shift', () => entry('full hut', 0))),
      'choose all in panel of full hut',
      'chosen inside',
    ],
    'panel of a hut: look': [
      () => (open('full hut'), entry('full hut', 0, RIGHT)),
      'nothing',
      'panel full hut+inside; camera',
    ],
    'panel of a hut: tear down': [
      () => (open('full hut'), entry('full hut', -1)),
      'tear down full hut',
      'panel full hut',
    ],
    'panel of a balloon: unload': [
      () => (open('full balloon'), entry('full balloon', -2)),
      'leave full balloon',
      'panel full balloon',
    ],
    'panel of a guard post': [
      () => (open('post'), entry('post', hand.things.guard!)),
      'choose at post',
      'chosen guard; panel post',
    ],
    'panel of a stone head': [
      () => (open('other head'), holding('Shift', () => entry('other head', 0))),
      'choose who prays at other head',
      'chosen worshipper',
    ],
    'panel of a hut that is raided': [
      () => (open('raided hut'), entry('raided hut', hand.things.raider!)),
      'choose who raids raided hut',
      'chosen raider; panel raided hut',
    ],
    'the pointer rests on a foe': [() => (point('foe'), run(1500)), 'look at foe', 'nothing'],
    'the pointer rests on a hut': [() => (point('hut'), run(1500)), 'nothing', 'panel hut'],

    // The control panel
    'followers: one': [
      people('click_all_followers_button'),
      'choose one of kind 0 with task 0',
      'chosen worshipper; tab',
    ],
    'followers: some': [
      withKey('Ctrl', people('click_all_followers_button')),
      'choose some of kind 0 with task 0',
      'chosen brave+guard+pilot+warrior+worshipper; tab',
    ],
    'followers: all': [
      withKey('Shift', people('click_all_followers_button')),
      'choose everybody',
      'chosen brave+firewarrior+ghost+guard+inside+others+pilot+preacher+raider+sailor+spy+warrior+worshipper; tab',
    ],
    'followers: look': [
      people('click_all_followers_button', undefined, RIGHT),
      'nothing',
      'panel worshipper; tab; camera',
    ],
    'one kind: one': [
      people('click_follower_button', BRAVES),
      'choose one of kind 2 with task 0',
      'chosen worshipper; tab',
    ],
    'one kind: some': [
      withKey('Ctrl', people('click_follower_button', BRAVES)),
      'choose some of kind 2 with task 0',
      'chosen brave+others+pilot+sailor+worshipper; tab',
    ],
    'one kind: all': [
      withKey('Shift', people('click_follower_button', BRAVES)),
      'choose all of kind 2',
      'chosen brave+ghost+inside+others+pilot+sailor+worshipper; tab',
    ],
    'one kind: look': [
      people('click_follower_button', BRAVES, RIGHT),
      'nothing',
      'panel worshipper; tab; camera',
    ],
    'one task: one': [
      people('click_task_button', WAITS),
      'choose one of kind 0 with task 2',
      'chosen brave; tab',
    ],
    'one task: some': [
      withKey('Ctrl', people('click_task_button', WAITS)),
      'choose some of kind 0 with task 2',
      'chosen brave+firewarrior+preacher+spy+warrior; tab',
    ],
    'one task: all': [
      withKey('Shift', people('click_task_button', WAITS)),
      'choose all with task 2',
      'chosen brave+firewarrior+ghost+preacher+spy+warrior; tab',
    ],
    'one task: look': [
      people('click_task_button', WAITS, RIGHT),
      'nothing',
      'panel brave; tab; camera',
    ],
    'one task of a kind: one': [
      people('click_task_button', 5 * BRAVES + WAITS),
      'choose one of kind 2 with task 2',
      'chosen brave; tab',
    ],
    'one task of a kind: some': [
      withKey('Ctrl', people('click_task_button', 5 * BRAVES + WAITS)),
      'choose some of kind 2 with task 2',
      'chosen brave; tab',
    ],
    'one task of a kind: all': [
      withKey('Shift', people('click_task_button', 5 * BRAVES + WAITS)),
      'choose all of kind 2 with task 2',
      'chosen brave+ghost; tab',
    ],
    'one task of a kind: look': [
      people('click_task_button', 5 * BRAVES + WAITS, RIGHT),
      'nothing',
      'panel brave; tab; camera',
    ],
    'crews: one': [
      people('click_passenger_button', BOATS),
      'choose one crew of kind 1',
      'chosen sailor; tab',
    ],
    'crews: some': [
      withKey('Ctrl', people('click_passenger_button', BOATS)),
      'choose some crews of kind 1',
      'chosen sailor; tab',
    ],
    'crews: all': [
      withKey('Shift', people('click_passenger_button', BOATS)),
      'choose all crews of kind 1',
      'chosen sailor; tab',
    ],
    'crews: look': [
      people('click_passenger_button', BOATS, RIGHT),
      'nothing',
      'panel full boat; tab; camera',
    ],
    'the Shaman': [
      people('click_follower_button', SHAMAN),
      'choose one of kind 7 with task 0',
      'chosen shaman',
    ],
    'the Shaman: look': [
      people('click_follower_button', SHAMAN, RIGHT),
      'nothing',
      'panel shaman; tab; camera',
    ],
    'buildings: look': [
      () => (key('Insert'), button('click_building_button', HUT, RIGHT)),
      'nothing',
      'panel full hut; tab; camera',
    ],
    'only near people': [() => button('toggle_nearby_count'), 'only near 1', 'near'],
    'the tabs, keys': [each('Insert Home PageUp'), 'nothing', 'tab'],
    'the tabs': [() => (hand.tab(0), hand.tab(1), hand.tab(2)), 'nothing', 'tab'],
    'the map': [() => hand.clickMap(60, 40), 'nothing', 'camera'],
    'the map, right': [
      () => (hand.clickMap(60, 40, RIGHT), run(1300)),
      'nothing',
      'angle; zoom; world',
    ],
    help: [() => (button('click_help_button'), click('hut')), 'nothing', 'hand the encyclopaedia'],
    'help, right': [
      () => button('click_help_button', undefined, RIGHT),
      'nothing',
      'hand the encyclopaedia',
    ],
    'help put away': [
      () => (button('click_help_button'), click(away, RIGHT)),
      'nothing',
      'nothing',
    ],
    'an alliance, there is none': [
      withKey('Shift', () => button('click_tribe_icon')),
      'nothing',
      'nothing',
    ],

    // The camera
    'arrow keys': [each('ArrowUp ArrowLeft Delete', 250), 'nothing', 'camera; angle'],
    'arrow keys, back': [each('ArrowDown ArrowRight PageDown', 250), 'nothing', 'camera; angle'],
    'W, A and Q': [each('W A Q', 250), 'nothing', 'camera; angle'],
    'S, D and E': [each('S D E', 250), 'nothing', 'camera; angle'],
    'drag the land': [() => drag([0, 12], [3, 12], MIDDLE), 'nothing', 'camera'],
    'the wheel': [() => (hand.wheel(-200), run(400)), 'nothing', 'zoom'],
    'nearer, key': [() => (key('NumpadAdd'), run(400)), 'nothing', 'zoom'],
    'farther, key': [() => (key('NumpadSubtract'), run(400)), 'nothing', 'zoom'],
    'to the holy ground': [() => (key('H'), run(1300)), 'nothing', 'camera'],
    'to the Shaman': [() => (key('Period'), run(1300)), 'nothing', 'camera'],
    'north is up': [() => (key('ArrowLeft', 300), key('Numpad0'), run(800)), 'nothing', 'angle'],
    'four places': [
      () => {
        for (const one of ['Z', 'X', 'C', 'V']) {
          key(`Shift+${one}`)
          key('ArrowUp', 150)
        }
        for (const one of ['Z', 'X', 'C', 'V']) {
          key(one)
          run(300)
        }
      },
      'nothing',
      'camera; places',
    ],
    'follow a man': [
      () => (click('brave'), key('Backslash'), run(800)),
      'choose brave',
      'chosen brave; panel brave; camera',
    ],
    'follow an Angel, there is none': [() => key('Shift+Backslash'), 'nothing', 'nothing'],
    'the whole world': [
      () => {
        key('Enter')
        run(1500)
        hold(down => mouse(down, MIDDLE))
        click([0, 12])
      },
      'nothing',
      'angle; zoom; world',
    ],
    'the whole world, and back': [
      () => (key('Enter'), run(1500), key('Ctrl+Enter'), run(300)),
      'nothing',
      'nothing',
    ],
    'the whole world at once': [() => key('Shift+Enter'), 'nothing', 'angle; zoom; world'],

    // Windows
    pause: [() => key('P'), 'pause', 'paused'],
    'pause, and go on': [each('P P'), 'pause; pause', 'nothing'],
    statistics: [() => key('I'), 'nothing', 'statistics'],
    'statistics, and away': [each('I I'), 'nothing', 'nothing'],
    encyclopaedia: [
      () => (click('brave'), key('F1')),
      'choose brave',
      'chosen brave; hand the encyclopaedia',
    ],
    'encyclopaedia, and away': [
      () => (spell(2), key('F1'), key('Escape')),
      'nothing',
      'hand a spell',
    ],
    menu: [() => (click('brave'), key('Escape')), 'choose brave', 'chosen brave; menu'],
    'menu, and back': [
      () => (click('brave'), key('Escape'), run(300), key('Escape'), run(300)),
      'choose brave',
      'chosen brave',
    ],
    'a message': [() => hand.clickMessage(), 'nothing', 'message'],
    'a message, and away': [
      () => (hand.clickMessage(), run(300), key('Enter')),
      'nothing',
      'nothing',
    ],
    'the last message': [
      () => (hand.clickMessage(), run(300), key('Enter'), run(300), key('Backspace')),
      'nothing',
      'message',
    ],
    'a gift flies to the panel': [() => (hand.gift(), run(500)), 'nothing', 'gift'],
    'a gift, and the space bar': [() => (hand.gift(), each('Space Space')()), 'nothing', 'nothing'],
    'M, the page has its own chat': [() => key('M'), 'nothing', 'nothing'],
    'quick save and load, not in a match': [each('F8 F9 Shift+F8 Shift+F9'), 'nothing', 'nothing'],
    'speed of the game, not in a match': [
      each('Shift+NumpadAdd Shift+NumpadSubtract'),
      'nothing',
      'nothing',
    ],
  }
}

/** The orders of a row: the last one of them has its own command. */
function rowOf(count: number): string {
  const ways = Array.from({ length: count - 1 }, (_, i) => `${i + 1}. walk to ${i - 3},17`)
  return ['choose brave', ...ways, `${count}., the last: walk to 5,17`].join('; ')
}

const inGroups = (what: string) => [1, 2, 3, 4, 5, 6].map(i => `${what} group ${i}`).join('; ')
