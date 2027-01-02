/**
 * A player of a match with the mouse, the keys, his fingers and the camera of the page, in a small world that has one of
 * everything. match-clicks.test.ts says what he does there.
 */
import { mock } from 'node:test'
import { Clock, SHOW_TURN } from '../bridge/clock.ts'
import { HEAP } from '../bridge/engine.ts'
import type { Pointed } from '../bridge/input.ts'
import { SHOWS } from '../bridge/match-sum.ts'
import type { Records } from '../bridge/names.ts'
import { connect, PANEL } from './connect.ts'
import {
  BALLOON,
  BOAT,
  BRAVE,
  BUILDING,
  HAS_CHOSEN,
  HELPER,
  PERSON,
  PLAN,
  play,
  POST,
  record,
  SCENERY,
  STONE_HEAD,
  table,
  TREE,
  VEHICLE,
} from './match-table.ts'

type Thing = Records['object']
/** What is under the pointer now: things walk. */
type Place = () => Omit<Pointed, 'screen'>
/** A thing by its name, or a place on the ground in cells from where his tribe has begun. */
type Target = string | Spot | Place
type Spot = readonly [x: number, y: number]

/** With 100 ms to the server and back his orders come in time. */
export interface Line {
  /** What the page takes for the way to the server and back. A longer one, and his orders wait. */
  trip?: number
  /** So many turns after the one that he has seen the server lets an order count. */
  later?: number
}

/** Where the data of the program begins. Below lies the stack of the engine. */
export const DATA = 0x580000
/** Cells are this wide. */
const CELL = 512
const PICTURE = 1000 / 60
/** The server is so many turns behind the player. */
const BEHIND = 3
/** Milliseconds that a button is down, and that the pointer rests before and after. A turn lies in each. */
const [HOLD, REST] = [100, 150]
export const [MIDDLE, RIGHT] = [1, 2]
const LEFT = 0
/** Models of people, and of a building and an effect. */
const [WARRIOR, PREACHER, SPY, FIREWARRIOR, HUT, SWAMP, EFFECT] = [3, 4, 5, 6, 1, 18, 7]
/** All that the game uses: 1 is Burn, which it does not. For the last gift of these the panel has one place. */
export const SPELLS = Array.from({ length: 20 }, (_, i) => i + 2)
const [ARMAGEDDON, BLOODLUST, TELEPORT] = [18, 20, 21]
const GIFTS = new Set([ARMAGEDDON, BLOODLUST, TELEPORT])
/** Class and model of a gift that lies on the ground. */
const [INNER, GIFT] = [6, 2]
/** Orders, and where somebody who is sent goes. */
const [LET_GO, PICK, SEND, BUILD, PLACE_POST] = [0x1e, 0x7b, 0x57, 0x0e, 0x62]
const [ENTER, RAID, PRAY] = [8, 0x13, 0x1b]
/** Of `flags4` of a person: the spell Ghost Army has made him. */
const GHOST = 0x800
/** Of `flags` of a tribe: only such people are chosen, or nobody. */
const ONLY_GHOSTS = 4
/** Of an order for people: it counts at once, and in place of others. */
const NOW = 0x30000
/** The key of the page for each modifier. */
const MODIFIERS: Record<string, string> = {
  Shift: 'ShiftLeft',
  Ctrl: 'ControlLeft',
  Alt: 'AltLeft',
}

const nowhere: Place = () => ({})
const cellOf = ({ x, y }: { x: number; y: number }) => ((x >> 8) & 0xfe) | (y & 0xfe00)

/** The middle of a part of the screen, which has that many pixels. The engine counts in parts of 65536. */
const middle = (from: number, size: number, pixels: number) =>
  Math.round(((from + size / 2) / 65536) * pixels)
/** How many cells one number of a cell is from another, around the world. */
const wayOf = (to: number, from: number) => (((to - from) << 24) >> 24) / 2

export async function createHand() {
  const it = await table({ after() {} })
  const { game, match, other, server, order, orders, sent, wait } = it
  const { engine, globals, player } = game
  // Here the random number of the picture decides about an order: from where the shot of a spell comes
  const mod = game.mod('hand')
  mod.hook('sky_shot_start', { before: () => void (globals.cosmetic_random = 1) })
  /** Orders that the engine has carried out since the act has begun, without their turns. */
  const reached = new Set<string>()
  mod.hook('process_tribe_cmd', {
    before: ({ args: [, at] }) => void reached.add(engine.bytes.slice(at! + 4, at! + 15).join(' ')),
  })
  // Until the opening camera has let the input go
  play(it, 125)

  let under: Place = nowhere
  /** What of the interface is there. */
  let cover: string | undefined
  const { page, controls, camera, draw } = connect(
    game,
    () => under(),
    () => cover
  )
  // A finger that rests is one for a timer of the browser
  mock.timers.enable({ apis: ['setTimeout'] })
  let clock = new Clock()
  let [isBusy, later] = [false, 0]
  /** Since the act has begun: the time, orders that the server has told, and how often the match has gone back. */
  let [now, told, back] = [0, 0, 0]
  /** How often it has gone back while a button or a key was down, for each time. */
  let whileDown: number[] = []
  const replace = match['replace'].bind(match)
  match['replace'] = isBare => (back++, replace(isBare))

  /** The server closes a turn, and tells orders as late as it can. Nobody has foreseen that of the busy enemy. */
  function news() {
    const closed = match.turn - BEHIND
    const own: Uint8Array[] = []
    for (let one; (one = orders()[told]); told++) {
      const turn = new DataView(one.buffer).getUint32(0, true)
      if (turn > closed + 1) break
      own.push(record(turn + later, 0, one))
    }
    server(closed, ...own, ...(isBusy ? [other(closed, 1, LET_GO, 0, 0)] : []))
  }

  /** The page goes on for so many milliseconds, as app/flow.ts lets it. */
  function run(time: number) {
    for (const end = now + time; now < end;) {
      now += PICTURE
      wait(PICTURE)
      mock.timers.tick(PICTURE)
      controls.move!(PICTURE / 1000)
      const hurries = () => controls.hurries === true
      for (const due of clock.advance(now, () => game.tickLength, hurries)) {
        if (due === SHOW_TURN) continue
        camera.before()
        const turn = controls.aim!() ?? due.turn
        game.tick({ turn, controls: () => controls.deliver() })
        camera.after(clock.left)
        if (turn) news()
      }
      camera.at(clock.tickPart, 1)
      controls.hear!()
      draw()
    }
  }

  // The world

  const { start_x: startX, start_y: startY } = player
  const at = ([x, y]: readonly [number, number]) => ({
    x: (startX + x * CELL) & 0xffff,
    y: (startY + y * CELL) & 0xffff,
  })
  const things: Record<string, number> = {}
  const named = (name: string) => game.object(things[name]!) as Thing
  /** Whether it is still there. A new thing can have its number, and soon if they only show something. */
  const kinds: Record<string, string> = {}
  function kindOf(name: string) {
    const { id, address, class: kind, model, x, y } = named(name)
    if (id < SHOWS) return `${kind} ${model}`
    return address === globals.guard_post_preview ? '' : `${kind} ${model} ${x} ${y}`
  }
  const isThere = (name: string) => kindOf(name) === kinds[name]

  /** Where huts fit, far enough from each other. */
  const sites: { x: number; y: number }[] = []
  function findSites() {
    for (let i = 0; sites.length < 3; i++) {
      const cell = cellOf(at([(i % 20) - 10, 6 + Math.floor(i / 20)]))
      const place = { x: ((cell & 0xfe) << 8) + CELL / 2, y: (cell & 0xfe00) + CELL / 2 }
      const isNear = sites.some(({ x, y }) => Math.hypot(x - place.x, y - place.y) < 6 * CELL)
      if (!isNear && engine.call('can_place_building', cell, HUT, 0, 0)) sites.push(place)
    }
  }

  function createThings() {
    for (const spell of SPELLS) {
      engine.call('enable_spell', spell, 0)
      engine.call('set_spell_stock', 0, spell, 4)
    }
    game.view('tribe_profile', game.state.profiles).buildings = -1
    const create = (kind: number, model: number, x: number, y: number, seat = 0) => {
      const from = game.tribe(seat)
      const [right, down] = [startX - from.start_x + x * CELL, startY - from.start_y + y * CELL]
      return it.create(kind, model, seat, right, down)
    }
    const nearest = (model: number) => {
      const all: Thing[] = []
      game.each(one => void (one.model === model && all.push(one)), SCENERY)
      const way = ({ x, y }: Thing) =>
        Math.hypot(((x - startX) << 16) >> 16, ((y - startY) << 16) >> 16)
      return all.toSorted((a, b) => way(a) - way(b)) as [Thing, Thing]
    }
    const [head, otherHead] = nearest(STONE_HEAD)
    const made = {
      brave: create(PERSON, BRAVE, -4, 12),
      warrior: create(PERSON, WARRIOR, -3, 12),
      preacher: create(PERSON, PREACHER, -2, 12),
      spy: create(PERSON, SPY, -1, 12),
      firewarrior: create(PERSON, FIREWARRIOR, 0, 12),
      ghost: create(PERSON, BRAVE, 1, 12),
      inside: create(PERSON, BRAVE, -3, 10),
      pilot: create(PERSON, BRAVE, 4, 16),
      sailor: create(PERSON, BRAVE, -10, 16),
      guard: create(PERSON, WARRIOR, -8, 14),
      worshipper: create(PERSON, BRAVE, 22, 52),
      raider: create(PERSON, WARRIOR, 13, 13),
      shaman: game.view('object', player.shaman),
      foe: create(PERSON, BRAVE, 10, 19, 1),
      'his spy': create(PERSON, SPY, 13, 19, 1),
      hut: create(BUILDING, HUT, 3, 8),
      'full hut': create(BUILDING, HUT, -3, 8),
      'his hut': create(BUILDING, HUT, 9, 14, 1),
      'raided hut': create(BUILDING, HUT, 13, 14, 1),
      balloon: create(VEHICLE, BALLOON, 1, 14),
      'full balloon': create(VEHICLE, BALLOON, 4, 16),
      'full boat': create(VEHICLE, BOAT, -10, 16),
      gift: create(INNER, GIFT, 1, 20),
      swamp: create(EFFECT, SWAMP, -12, 19),
      tree: nearest(TREE)[1],
      head,
      'other head': otherHead,
    }
    for (const [name, { id }] of Object.entries(made)) things[name] = id
    game.view('person', made.ghost.address).flags4 |= GHOST
    // He looks like one of tribe 0
    game.view('person', made['his spy'].address).disguise = 0
    engine.call('board_vehicle', made.pilot.address, made['full balloon'].address)
    engine.call('board_vehicle', made.sailor.address, made['full boat'].address)
    // Only the Shaman may use it
    const trigger = engine.call('vault_trigger', head.address)
    engine.bytes.set([3], trigger + 0x68)
    engine.bytes.set([1], trigger + 0x6d)
  }

  function send(who: string, kind: number, to: string) {
    order(LET_GO, 0, 0)
    run(200)
    order(PICK, 0, things[who]!)
    run(200)
    order(SEND, kind | (things[to]! << 16), cellOf(named(to)) | NOW)
    run(200)
  }
  /** Some orders in advance: a guard post, a plan, and people who are busy. */
  function begins() {
    order(PICK, 0, things.guard!)
    run(200)
    order(PLACE_POST, 0x11, cellOf(at([-8, 14])))
    order(BUILD, 1, cellOf(sites[2]!))
    run(200)
    send('inside', ENTER, 'full hut')
    send('worshipper', PRAY, 'other head')
    send('raider', RAID, 'raided hut')
    order(LET_GO, 0, 0)
    run(15000)
    game.each(({ id, tribe }) => void (tribe === 0 && (things.plan = id)), PLAN)
    game.each(({ id, model }) => void (model === POST && (things.post = id)), HELPER)
    engine.call('add_message', 1)
    engine.call('set_message_text', globals.newest_message, 0x300)
    run(3000)
    // As on a new page: he has never chosen anybody
    globals.load_level_flags &= ~HAS_CHOSEN
    player.flags &= ~ONLY_GHOSTS
  }

  /** This turn is certain, as it is in memory. The match knows nothing of what was before. */
  function certify(turn = match.turn) {
    match.certainTurn = match.closed = turn
    match.orders.clear()
    match['shown'] = {
      turn,
      done: new Map(),
      sums: new Map(),
      wrong: false,
      struck: 0,
      held: new Set(),
      tells: [],
    }
    match['redone'] = undefined
    match['given'] = []
    match['later'] = []
    match['vain'] = match['paused'] = match['over'] = match['lastTurn'] = match['castTurn'] = 0
    match['lateSince'] = Infinity
    match['choice'].isEarly = false
    match['glide']['asides'].clear()
    for (const list of ['freed', 'starts', 'trips'] as const) match[list].length = 0
    match['heard'].clean(Infinity)
    match['ticks'].clear()
    match['copies'].certain.take()
    sent.length = told = 0
  }

  // The hand

  const move = (x: number, y: number) => page.fire('pointermove', { clientX: x, clientY: y })
  /** The picture says that this is under the pointer. */
  function find(to: Target) {
    if (typeof to === 'function') under = to
    else if (typeof to === 'string') under = on(to)
    else under = () => ({ ground: at(to) })
    cover = undefined
  }
  function point(to: Target, x = 300, y = 200) {
    find(to)
    move(x, y)
  }
  function on(name: string): Place {
    let last: ReturnType<Place> = {}
    return () => {
      const { id, x, y, class: kind } = named(name)
      // Somebody may just have taken it away
      if (!isThere(name)) return { ground: last.ground }
      const what = kind === PERSON || kind === INNER ? 'person' : 'thing'
      return (last = { [what]: id, ground: { x, y } })
    }
  }
  let [altKey, detail] = [false, 1]
  const mouse = (down: boolean, button = LEFT) =>
    page.fire(down ? 'mousedown' : 'mouseup', { button, altKey, detail })
  function fire(key: string, down: boolean) {
    const code = key.length > 1 ? key : /\d/.test(key) ? `Digit${key}` : `Key${key}`
    page.fire(down ? 'keydown' : 'keyup', { code: MODIFIERS[key] ?? code, key })
  }
  /** Something is down meanwhile. */
  function hold(turn: (down: boolean) => void, meanwhile = () => run(HOLD)) {
    const before = back
    turn(true)
    meanwhile()
    whileDown.push(back - before)
    turn(false)
    run(REST)
  }
  const press = (button = LEFT, time = HOLD) =>
    hold(
      down => mouse(down, button),
      () => run(time)
    )
  /** Keys that are down while he does this, such as 'Ctrl+Alt'. */
  function holding(keys: string, act: () => void) {
    const all = keys.split('+')
    for (const key of all) fire(key, true)
    altKey = all.includes('Alt')
    act()
    altKey = false
    for (const key of all) fire(key, false)
    run(REST)
  }
  /** 'Shift+1', and how long it is down. */
  function pressKeys(what: string, time = HOLD) {
    const keys = what.split('+')
    const last = keys.pop()!
    const pressIt = () =>
      hold(
        down => fire(last, down),
        () => run(time)
      )
    if (keys.length) holding(keys.join('+'), pressIt)
    else pressIt()
  }
  function click(to: Target, button = LEFT) {
    point(to)
    run(REST)
    press(button)
  }
  /** On the control panel. */
  function clickPanel(x: number, y: number, button = LEFT, time = HOLD) {
    point(nowhere, x, y)
    cover = PANEL
    run(REST)
    press(button, time)
  }
  /** What a click on each button of the control panel that he has used calls. */
  const used = new Set<number>()
  const buttons = () =>
    game.list('buttons', 'button').filter(({ alive, visible }) => alive && visible)
  function clickButton(one: Records['button'], button = LEFT) {
    used.add(button === RIGHT ? one.on_right : one.on_left)
    // Left, top, width and height
    const [x, y, width, height] = [0, 1, 2, 3].map(i =>
      engine.data.getInt32(one.address + 0x3f + 4 * i, true)
    ) as [number, number, number, number]
    clickPanel(middle(x, width, 640), middle(y, height, 480), button)
  }
  /** One of his fingers. */
  const finger = (what: 'down' | 'move' | 'up', pointerId = 1, x = 300, y = 200) =>
    page.fire(`pointer${what}`, {
      pointerType: 'touch',
      pointerId,
      clientX: x,
      clientY: y,
      timeStamp: now,
    })
  const touch = (meanwhile?: () => void) => hold(down => finger(down ? 'down' : 'up'), meanwhile)
  /** Over the ground, and to the right and down on the screen. */
  function slide([fromX, fromY]: Spot, [toX, toY]: Spot, go: (x: number, y: number) => void) {
    for (let part = 1 / 8; part <= 1; part += 1 / 8) {
      find([fromX + (toX - fromX) * part, fromY + (toY - fromY) * part])
      go(200 + 160 * part, 200 + 112 * part)
      run(40)
    }
  }
  let wheels = 0

  createThings()
  findSites()
  certify()
  begins()
  for (const name of Object.keys(things)) kinds[name] = kindOf(name)
  certify()
  const [saved, first] = [engine.bytes.slice(DATA, HEAP), match.turn]
  /** The world is as at first, and an act begins. */
  function begin(busy: boolean, line: Line = {}) {
    engine.bytes.set(saved, DATA)
    certify(first)
    match.trip = line.trip ?? 100
    later = line.later ?? 0
    controls.mission!()
    point(nowhere)
    clock = new Clock()
    whileDown = []
    reached.clear()
    now = back = 0
    isBusy = busy
    // The first order of the busy enemy has to come
    run(300)
  }

  return {
    game,
    actions: controls.actions!,
    things,
    isThere,
    orders,
    reached,
    begin,
    get back() {
      return back
    },
    get whileDown() {
      return whileDown
    },
    /** The thing on a cell, or where that is from the one in which his tribe has begun. */
    where(cell: number): string {
      const wayFrom = (place: { x: number; y: number }) =>
        [0, 8].map(bit => wayOf((cell >> bit) & 0xfe, (cellOf(place) >> bit) & 0xfe))
      const isOn = (name: string, most: number) =>
        wayFrom(named(name)).every(way => Math.abs(way) <= most)
      const still = Object.keys(things).filter(
        name => ![PERSON, VEHICLE].includes(named(name).class)
      )
      const thing =
        still.find(name => isOn(name, 0)) ??
        still.find(name => named(name).class === BUILDING && isOn(name, 1))
      return thing ?? wayFrom({ x: startX, y: startY }).join()
    },
    buttons,
    used,

    run,
    point,
    hold,
    mouse,
    holding,
    click,
    /** A click of six ticks does nothing there, as in the original. This is longer. */
    clickMap(x: number, y: number, button = LEFT) {
      const map = engine.description.functions
      used.add(map[button === RIGHT ? 'right_click_map' : 'click_map']!.address)
      clickPanel(x, y, button, 175)
    },
    key: pressKeys,
    /** What has no key of its own gets J, and he presses that. */
    ownKey: (action: string) => {
      // Some share a key
      for (const one of controls.ownKeys!.list())
        if (one.key === 'J') controls.ownKeys!.clear(one.action)
      controls.ownKeys!.change(action, { code: 'KeyJ', key: 'j' } as KeyboardEvent)
      pressKeys('J')
    },
    /** The second click of a double click, where he is. */
    again() {
      detail = 2
      press()
      detail = 1
    },
    /** A button of the control panel, by the function that a click on it calls. */
    button(call: string, key?: number, button = LEFT) {
      const { address } = engine.description.functions[call]!
      const one = buttons().find(
        all => all.on_left === address && (key === undefined || all.key === key)
      )
      if (!one) throw new Error(`no button ${call} ${key}`)
      clickButton(one, button)
    },
    /** Followers, buildings, spells. */
    tab(i: number) {
      const { address } = engine.description.functions.click_tab!
      clickButton(buttons().filter(({ on_left }) => on_left === address)[i]!)
    },
    spell(spell: number, button = LEFT) {
      if (GIFTS.has(spell)) engine.call('set_special_spell', spell)
      clickButton(game.view('button', engine.call('spell_button', spell)), button)
    },
    /** He keeps the right button down there until the info panel is open. */
    open(name: string) {
      point(name)
      run(REST)
      press(RIGHT, 400)
    },
    /** An entry of that panel. */
    entry: (name: string, number: number, button = LEFT) =>
      click(() => ({ entry: { object: things[name]!, number }, panel: true }), button),
    site:
      (i: number): Place =>
      () => ({ ground: sites[i]! }),
    /** The tab of a message at the side of the screen. */
    clickMessage() {
      const { y, height } = game.list('messages', 'message').find(({ kind }) => kind)!
      point(nowhere, 116, middle(y, height, 480))
      run(REST)
      press()
    },
    /** The Shaman has prayed, and what she gets flies to the control panel. */
    gift: () => engine.call('start_reward_sparkles', named('shaman').address),
    wheel: (way: number) => page.fire('wheel', { deltaY: way, timeStamp: (wheels += 1000) }),
    /** The pointer goes over the ground while the button is down. */
    drag(from: Spot, to: Spot, button = LEFT) {
      point(from, 200, 200)
      run(REST)
      hold(
        down => mouse(down, button),
        () => slide(from, to, move)
      )
    },

    // The same with fingers

    /** One that stays for 350 ms is the right button. */
    tap(to: Target, time = HOLD) {
      find(to)
      touch(() => run(time))
    },
    /** One of the buttons that only fingers have. */
    tapButton(name: string) {
      cover = name
      touch()
    },
    tapTwice() {
      find(nowhere)
      touch(() => {
        finger('down', 2, 340)
        run(HOLD)
        finger('up', 2)
      })
    },
    /** `rests`: so long before it goes. */
    slideFinger(from: Spot, to: Spot, rests: number) {
      find(from)
      touch(() => {
        run(rests)
        slide(from, to, (x, y) => finger('move', 1, x, y))
      })
    },
  }
}
export type Hand = Awaited<ReturnType<typeof createHand>>
