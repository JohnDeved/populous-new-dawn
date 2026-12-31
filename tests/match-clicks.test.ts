/**
 * Every kind of click and key in a match, by the real controls of the page. The same hand does each act twice:
 * against an enemy who stands still, and against one who orders in every turn, so that the match goes back all the
 * time. Both must give the same orders, and leave the same world and the same screen. match-acts.ts has the acts.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GAME_OPTIONS, MENU_OPEN, PAUSED, STATISTICS_OPEN } from '../bridge/situation.ts'
import { ALLOWED } from '../bridge/match-orders.ts'
import { sumOf } from '../bridge/match-sum.ts'
import { acts } from './match-acts.ts'
import { HEAP } from '../bridge/engine.ts'
import { createHand, DATA, type Hand, SPELLS } from './match-hand.ts'
import { skip } from './match-play.ts'
import { PERSON } from './match-table.ts'

const STATE = 0x89d178
/** Lights on the land, such as that of a guard post. */
const LIGHTS = 50
/** Cells and objects: they are the world, see `sumOf`, or stand on one screen only. */
const WORLD = [STATE + 0x326c, STATE + 0x432b0 + 2000 * 179] as const
/** Of the memory outside of the world, what may be different after the match has gone back. */
const MAY_DIFFER: Record<string, string> = {
  cosmetic_random: 'the random number of the picture',
  secondary_objects_active: 'smoke, light and figures of the panels, which are made anew',
  free_secondary_objects: 'the same',
  secondary_object_count: 'the same',
  creation_args: 'written anew before it is read',
  reward_sparkles: 'a gift that flies sways by the random number of the picture',
  mesh_render_bounds_related_array: 'the last picture',
}
/** Bits of `tribe.flags` of the first tribe: he has opened this and clicked on that. Only a lesson asks. */
const FOR_LESSONS = 0x3c00
/** `tribe.flags`: only people near the pointer. `tribe.flags2`: a place of the camera is kept. */
const [NEAR, PLACES] = [0x80, 0x3c]
const [CHOSEN, GROUPS, WORLD_VIEW] = [0x80, 0x7e, 2]
/** `pointer_tool`. With 12 he has chosen people, and that is told. */
const TOOLS: Record<number, string> = {
  0: '',
  7: 'a building',
  9: 'a box',
  12: '',
  13: 'a spell',
  15: 'a person',
  16: 'the place of an order',
  17: 'the encyclopaedia',
}

/** Orders for people that a click can give, see docs/original/orders.md: where they go, or what they do there. */
const ERRANDS: Record<number, string> = {
  3: 'walk to',
  6: 'build',
  7: 'chop at',
  8: 'go into',
  10: 'tear down',
  11: 'guard',
  13: 'burn',
  15: 'spy in',
  16: 'dress as tribe',
  19: 'attack',
  20: 'go to the stones',
  22: 'board',
  27: 'pray at',
  28: 'fight',
  29: 'wait at',
  30: 'follow',
  33: 'pray in',
  34: 'go into all of kind',
}
/** For these the number of the thing is one of a tribe or a kind. */
const NO_THING = new Set([16, 34])
/**
 * Commands in words, with A and B for the things of the two numbers, a for the number, K and T for its halves, and @ for the cell in
 * the second one.
 */
const COMMANDS: Record<number, string> = {
  0x0e: 'build a at @',
  0x11: 'take away @',
  0x1d: 'pause',
  0x1e: 'let go',
  0x2a: 'choose in panel B',
  0x2b: 'one out of A',
  0x40: 'tear down B',
  0x46: 'keep group a',
  0x47: 'choose group a',
  0x48: 'choose everybody',
  0x4e: 'unmask B',
  0x53: 'choose all of kind K',
  0x54: 'choose all with task T',
  0x55: 'choose all of kind K with task T',
  0x56: 'spell a does not charge',
  0x5f: 'only near a',
  0x61: 'choose all in panel of B',
  0x62: 'guard post at @',
  0x66: 'choose at @',
  0x67: 'choose crew of B',
  0x68: 'release guards',
  0x69: 'clear the way at @',
  0x6d: 'box',
  0x71: 'choose who prays at B',
  0x72: 'choose some of kind K with task T',
  0x74: 'no spell charges',
  0x75: 'only spell a charges',
  0x77: 'choose who raids @',
  0x78: 'take away @',
  0x79: 'one more box',
  0x7a: 'building in hand',
  0x7b: 'choose B',
  0x7c: 'to arms',
  0x7d: 'choose one of kind K with task T',
  0x7e: 'scatter',
  0x7f: 'choose all crews of kind K',
  0x80: 'choose some crews of kind K',
  0x81: 'choose one crew of kind K',
  0x82: 'guard the Shaman',
}

const [CAST, WALK_AND_CAST] = [0x51, 0x6e]
/** The option Autocast Spell: she also casts when she is there. */
const AUTOCAST = 0x80
/** `key_binding.gate`: only with cheats. */
const CHEAT = 2
/** What no act can do, and why. The first are commands, the last ones actions of keys. */
const NO_ORDER: Record<number, string> = {
  0x1f: 'its key works only with cheats',
  0x27: 'no key and no button has its action',
  0x3e: 'the eighth order of a row always ends it, and then it is 0x5e',
}
const NO_ERRAND: Record<number, string> = {
  20: 'needs scenery that stands on no map of a match',
  33: 'the same click as at a stone head, but this map has no Vault',
}
const NO_KEY: Record<number, string> = {
  0x46: 'the network window of the original, which the page never opens',
  0x5b: 'the match is over',
  0x9c: 'yes, but only quick save and load ask, and not in a match',
  0x9d: 'no, the same',
  0xaa: 'cheats',
  0xab: 'cheats',
  0xc2: 'land is shaped, which no match has',
  0xc3: 'the same',
  0xc4: 'the same',
}

/** What the player sees, in words. The memory has all of it exactly. */
function look({ game, isThere, things }: Hand): Record<string, string> {
  const { globals, player, state } = game
  const nameOf = (id: number) => Object.keys(things).find(name => things[name] === id) ?? 'others'
  const [chosen, groups] = [new Set<string>(), new Set<string>()]
  game.each(({ id, address }) => {
    const { selection_flags } = game.view('person', address)
    if (selection_flags & CHOSEN) chosen.add(nameOf(id))
    if (selection_flags & GROUPS) groups.add(nameOf(id))
  }, PERSON)
  const panels = game.list('info_panels', 'info_panel').filter(({ used }) => used)
  const gone = Object.keys(things).filter(name => !isThere(name))
  const { level_flags_1, session_flags } = globals
  return {
    chosen: [...chosen].toSorted().join('+'),
    groups: [...groups].toSorted().join('+'),
    hand: TOOLS[globals.pointer_tool] ?? `tool ${globals.pointer_tool}`,
    panel: panels.map(({ object }) => nameOf(object)).join('+'),
    tab: String(game.list('buttons', 'button').findIndex(one => one.toggled && one.on_left)),
    gone: gone.join('+'),
    options: String(globals.level_flags & GAME_OPTIONS),
    camera: `${player.camera_x} ${player.camera_y}`,
    angle: String(player.camera_angle),
    zoom: String(globals.vconfig_index_start),
    world: globals.draw_mode === WORLD_VIEW ? 'open' : '',
    places: String(player.flags2 & PLACES),
    follows: String(state.camera_follows || ''),
    near: String(player.flags & NEAR),
    gift: game.engine.call('reward_flying') ? 'flies' : '',
    menu: level_flags_1 & MENU_OPEN ? 'open' : '',
    statistics: level_flags_1 & STATISTICS_OPEN ? 'open' : '',
    message: globals.message_box_state ? 'open' : '',
    paused: session_flags & PAUSED ? 'yes' : '',
    disguise: game.engine.call('shown_tribe', game.object(things['his spy']!)!.address) ? '' : 'on',
  }
}
/** What has changed: of lists what is new, of numbers only the name. */
function changesOf(before: Record<string, string>, now: Record<string, string>): string {
  const lists = new Set(['chosen', 'groups', 'gone', 'hand', 'panel'])
  return Object.keys(now)
    .filter(what => now[what] !== before[what])
    .map(what => {
      const old = new Set(before[what]!.split('+'))
      const fresh = now[what]!.split('+').filter(one => !old.has(one))
      return lists.has(what) ? `${what} ${fresh.join('+')}` : what
    })
    .join('; ')
}

/** One of a row, or its last one. */
const isErrand = (command: number) =>
  (command >= 0x37 && command <= 0x3e) || (command >= 0x57 && command <= 0x5e)
/** The cell of a point: x in the lower half, y in the upper one. */
const cellOf = (point: number) => ((point >> 8) & 0xfe) | ((point >> 16) & 0xfe00)

function inWords({ things, where }: Hand, packet: Uint8Array): string {
  const [a, b] = [4, 8].map(at => new DataView(packet.buffer).getUint32(at, true)) as [
    number,
    number,
  ]
  const nameOf = (id: number) => Object.keys(things).find(name => things[name] === id)
  const command = packet[12]!
  if (command === 0x51) return `cast ${a >>> 27} at ${where(cellOf(b))}`
  if (command === 0x6e)
    return `${a & AUTOCAST ? 'walk and' : 'only walk to'} cast ${a & 0x7f} at ${where(cellOf(b))}`
  if (command === 0x60) return `${b ? 'all' : 'one'} out of ${nameOf(a)}`
  const isLast = command >= 0x57
  if (!isErrand(command))
    return (COMMANDS[command] ?? `? ${command.toString(16)}`).replace(
      /\b[ABKTa]\b|@/g,
      one =>
        ({
          A: `${nameOf(a)}`,
          B: `${nameOf(b)}`,
          a: `${a}`,
          K: `${a >>> 16}`,
          T: `${a & 0xffff}`,
          '@': where(b & 0xffff),
        })[one]!
    )
  const [errand, thing, held] = [a & 0xffff, a >>> 16, b >>> 16]
  const to = NO_THING.has(errand) ? thing : (nameOf(thing) ?? where(b & 0xffff))
  const what = `${ERRANDS[errand] ?? errand} ${to}`
  const way = isLast ? command - 0x56 : command - 0x36
  const row = !isLast ? `${way}. ` : way > 1 ? `${way}., the last: ` : ''
  return `${row}${what}${held & 2 ? '' : ', lets go'}${held & 4 ? ', with Shift' : ''}`
}
/** Where two memories differ outside of the world, by the names of the globals. */
function differences({ game }: Hand, one: Uint8Array, other: Uint8Array): string[] {
  const globals = Object.entries(game.engine.description.globals)
  const names = globals.toSorted(([, [a]], [, [b]]) => a - b)
  const found = new Set<string>()
  // Whole pieces first, or it takes seconds
  for (let from = 0; from < one.length; from += PIECE) {
    const [a, b] = [one, other].map(all => all.subarray(from, from + PIECE)) as [Buffer, Buffer]
    if (Buffer.compare(a, b) === 0) continue
    a.forEach((value, i) => {
      const at = DATA + from + i
      if (value === b[i] || (at >= WORLD[0] && at < WORLD[1])) return
      const [name, [start]] = names.findLast(([, [address]]) => address <= at)!
      if (!(name in MAY_DIFFER)) found.add(`${name} + 0x${(at - start).toString(16)}`)
    })
  }
  return [...found]
}
const PIECE = 4096

const none = 'nothing'
/** What each act has left. */
interface Result {
  orders: string
  screen: string
  /** Every byte of the orders but their turns. */
  packets: string[]
  /** Those that the match has not let through to the engine. */
  refused: string[]
  /** Who is chosen and in which groups, of all people. */
  people: string[]
  world: number
  memory: Uint8Array
  back: number
  whileDown: number[]
}
/** The numbers of light, smoke and figures, which are made anew, and what nothing in a match reads. */
function forget({ game }: Hand): void {
  if (game.globals.guard_post_preview) game.globals.guard_post_preview = 1
  game.tribe(0).flags &= ~FOR_LESSONS
  for (const panel of game.list('info_panels', 'info_panel')) panel.panel_object = 0
  for (let i = 0; i < LIGHTS; i++)
    game.view('terrain_light', STATE + 0x9aace + i * game.sizeOf('terrain_light')).object = 0
}
function carryOut(hand: Hand, act: () => void, busy: boolean): Result {
  const { game } = hand
  hand.begin(busy)
  const before = look(hand)
  act()
  const given = hand.orders()
  const packets = given.map(one => one.subarray(4).join(' '))
  const screen = changesOf(before, look(hand))
  // Until his last order is certain
  hand.run(400)
  forget(hand)
  const people: string[] = []
  game.each(({ id, address }) => {
    const { selection_flags } = game.view('person', address)
    if (selection_flags) people.push(`${id}: ${selection_flags.toString(2)}`)
  }, PERSON)
  return {
    orders: given.map(one => inWords(hand, one)).join('; ') || none,
    screen: screen || none,
    packets,
    refused: packets.filter(one => !hand.reached.has(one)),
    people,
    world: sumOf(game.engine),
    memory: game.engine.bytes.slice(DATA, HEAP),
    back: hand.back,
    whileDown: hand.whileDown,
  }
}

/** Those that nobody has seen, and nobody has a reason for. */
const missing = (all: Iterable<number>, seen: Set<number>, not: Record<number, string>) =>
  [...all].filter(one => !seen.has(one) && !(one in not)).map(one => `0x${one.toString(16)}`)

test('whatever the player does, a busy enemy changes nothing of it', { skip }, async t => {
  const hand = await createHand()
  const { game } = hand
  const used = {
    commands: new Set<number>(),
    errands: new Set<number>(),
    spells: new Set<number>(),
    tools: new Set<number>(),
  }
  const actions = new Set<number>()
  const ownActions = new Set<string>()
  const mod = game.mod('seen')
  for (const name of ['process_cmd', 'move_camera_by_key'] as const)
    mod.hook(name, { before: ({ args }) => void actions.add(args[0]!) })
  const own = hand.actions.names()
  for (const name of own) hand.actions.hook(name, { before: () => void ownActions.add(name) })
  mod.hook('set_pointer_tool', { after: () => void used.tools.add(game.globals.pointer_tool) })

  for (const [name, [act, orders, screen]] of Object.entries(acts(hand)))
    await t.test(name, () => {
      const quiet = carryOut(hand, act, false)
      const given = hand.orders()
      const busy = carryOut(hand, act, true)
      for (const packet of given) {
        used.commands.add(packet[12]!)
        const first = new DataView(packet.buffer).getUint32(4, true)
        if (isErrand(packet[12]!)) used.errands.add(first & 0xffff)
        if (packet[12] === CAST) used.spells.add(first >>> 27)
        if (packet[12] === WALK_AND_CAST) used.spells.add(first & 0x7f)
      }
      assert.deepEqual([quiet.orders, quiet.screen], [orders, screen], 'with a quiet enemy')
      assert.deepEqual([busy.orders, busy.screen], [orders, screen], 'with a busy enemy')
      assert.deepEqual(busy.packets, quiet.packets)
      assert.deepEqual([quiet.refused, busy.refused], [[], []])
      assert.deepEqual(busy.people, quiet.people)
      assert.equal(busy.world, quiet.world)
      assert.deepEqual(differences(hand, quiet.memory, busy.memory), [])
      // The match has gone back all the time, also while each button and key was down
      assert.equal(quiet.back, 0)
      assert.ok(busy.back >= 3, `only ${busy.back} times back`)
      assert.ok(Math.min(1, ...busy.whileDown) === 1, `back while down: ${busy.whileDown}`)
    })

  await t.test('no kind of order, tool, spell, key or button is missing', () => {
    assert.deepEqual(missing(ALLOWED, used.commands, NO_ORDER), [])
    assert.deepEqual(missing(Object.keys(ERRANDS).map(Number), used.errands, NO_ERRAND), [])
    assert.deepEqual(missing(Object.keys(TOOLS).map(Number), used.tools, {}), [])
    assert.deepEqual(missing(SPELLS, used.spells, {}), [])
    const rows = game.list('default_key_bindings', 'key_binding')
    const keys = rows.filter(({ key, gate }) => key && !(gate & CHEAT)).map(one => one.action)
    assert.deepEqual(missing(keys, actions, NO_KEY), [])
    assert.deepEqual(
      own.filter(name => !ownActions.has(name)),
      []
    )
    const calls = ['Home', 'Insert', 'PageUp'].flatMap(tab => {
      hand.begin(false)
      hand.key(tab)
      return hand.buttons().flatMap(one => [one.on_left, one.on_right])
    })
    assert.deepEqual(missing(new Set(calls.filter(Boolean)), hand.used, {}), [])
  })
})
