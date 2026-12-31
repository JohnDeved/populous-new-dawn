/**
 * Who watches a match with the eyes of a player sees what that player sees. Two real pages play and two watch, with
 * 2D-HD and with the views of the original, through the real server and with their own pictures and hands. Needs the
 * built engine and the packs.
 */
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { CameraMan } from '../app/controls/camera.ts'
import { createControls } from '../app/controls/controls.ts'
import { pretendPage } from '../app/controls/pretend.ts'
import { createFlow } from '../app/flow.ts'
import { type Line, openLine } from '../app/match/line.ts'
import { createRoom } from '../app/match/room.ts'
import type { Interface, Moment, Picture, Screen, Sound } from '../app/parts.ts'
import { landAt } from '../app/picture/view.ts'
import { createSettings } from '../app/settings.ts'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { Game } from '../bridge/game.ts'
import { GLOBE, MULTIPLAYER } from '../bridge/situation.ts'
import { apart, CELL, CIRCLE, jerk, type Seen, way, WORLD } from './match-looks.ts'
import { net, own, pass } from './match-net.ts'
import { type Plan, stage } from './match-play.ts'
import { packedFiles } from './packs.ts'

const skip = !isBuilt() || !isPacked()
const SCREEN = { ratio: 1, scale: 1, seen: 1, width: 640, height: 480, panel: 100 } as Screen
/** Action of the button for the world view. */
const WORLD_VIEW = 0x15
/** The wheel in the views of the original. */
const [NEARER, HIGHER] = [0x2a, 0x2b]

/** In this turn the end begins for all, after all that the tests do. */
const STAGED = { people: 0, armageddon: 700 } as Plan
let href = 'https://stonehead.app/'
const location = {
  get href() {
    return href
  },
  origin: 'https://stonehead.app',
  pathname: '/',
}
const lines: Line[] = []
afterEach(() => {
  lines.splice(0).forEach(line => line.close())
  net.isOld = net.isCut = false
  net.delay = 10
})

/** A whole page, but for the picture. `every`: milliseconds between two pictures. `late`: those until the map comes. */
async function page(name: string, isFree: boolean, every: number, late = 0) {
  const packed = packedFiles()
  const files = {
    ...packed,
    async load(...names: string[]) {
      await packed.load(...names)
      const isMap = names.some(one => one.startsWith('mission'))
      if (late && isMap) await new Promise(resolve => setTimeout(resolve, late))
    },
  }
  const events = pretendPage()
  Object.assign(globalThis, {
    removeEventListener() {},
    location,
    history: { replaceState: (_: null, __: '', to: URL) => (href = to.href) },
  })
  const errors: unknown[] = []
  const game = new Game(readProgram(), {
    readFile: files.read,
    complain: error => void errors.push(error),
  })
  stage(game, STAGED)
  const camera = new CameraMan(game)
  camera.landAt = landAt
  const controls = createControls(
    game,
    {
      pick: () => ({}),
      project: () => undefined,
      through: (x: number, y: number) => ({ x, y }),
    } as unknown as Picture,
    {
      ownRow: { takesKey: () => false },
      pressOwnRow: () => false,
      at: (x: number) => (x < 100 ? 'panel.map' : undefined),
      inPanel: () => undefined,
      under: () => ({}),
      near: () => undefined,
      touch() {},
      movePage: () => false,
      wheel: () => false,
    } as unknown as Interface,
    camera
  )
  /** So often this page has said where its player looks. */
  const line = { cameras: 0 }
  const room = createRoom({
    game,
    files: { ...files, keep: async () => {} },
    settings: createSettings(),
    sound: { play() {}, draw() {} } as Partial<Sound> as Sound,
    line(where, tells) {
      const mine = openLine(where, tells, own)
      lines.push(mine)
      return {
        ...mine,
        get open() {
          return mine.open
        },
        send(bytes) {
          line.cameras += Number(bytes.length === 76)
          mine.send(bytes)
        },
      }
    },
    now: own.now,
    play: setUp => void flow.change(async () => (await flow.boot(), await setUp())),
    menu: () => void flow.title(MULTIPLAYER),
    rest: () => true,
    updateFor: () => undefined,
    stands: () => flow.ready,
    reach: () => Promise.resolve(),
    look: () => camera.look,
    opens: () => camera.opens,
  })
  /** The turn on the screen. */
  let shown = 0
  const flow = createFlow({
    game,
    files: { ...files, keep: async () => {} },
    parts: [controls, room, { mission: () => void (shown = 0), turn: () => void (shown = now()) }],
    controls,
    camera,
    leaves: room.stop,
    fail: error => void (error && errors.push(error)),
    rescue(error) {
      throw error
    },
  })
  const now = () => room.match?.turn ?? 0
  room.name(name)
  await flow.title(MULTIPLAYER)
  let time = 0
  const seen: Seen[] = []
  /** The picture needs so long for its files when the match begins. Nothing moves until then. */
  const picture = { late: 0 }
  function draw() {
    if (room.state === 'plays' && (picture.late -= every) > 0) return
    const dt = every / 1000
    time += every
    controls.move(dt)
    flow.run(room.time(time))
    if (!flow.ready) return
    const { tickPart, turnPart } = flow.clock
    const guide = room.guide(turnPart)
    camera.follow(guide?.look, guide?.seat)
    camera.isFree = isFree
    const moment = {
      dt,
      tickPart,
      turnPart,
      camera: camera.at(tickPart, turnPart),
      screen: SCREEN,
    } as Moment
    if (isFree) camera.free(dt, SCREEN)
    controls.draw?.(moment)
    room.draw?.(moment)
    if (room.state === 'plays') seen.push({ ...camera.look, time: shown - 1 + turnPart })
  }
  return { game, room, flow, camera, events, errors, line, seen, draw, every, late, picture }
}
type Page = Awaited<ReturnType<typeof page>>

/** The files take real time, and the clock stands meanwhile, unless they are late. */
const isLoading = ({ flow, room, late }: Page) =>
  !late && (flow.loads || (room.state === 'waits' && room.options.map > 0 && !room.loaded))
/** All of them for so long, each at its own times. */
async function play(length: number, ...pages: Page[]) {
  for (let time = 0; time < length; time += 5) {
    pass(5)
    for (const one of pages) if (time % one.every === 0) one.draw()
    if (pages.some(({ late }) => late)) await new Promise(resolve => setImmediate(resolve))
    while (pages.some(isLoading)) await new Promise(resolve => setImmediate(resolve))
  }
}
const until = async (what: () => unknown, ...pages: Page[]) => {
  for (let i = 0; !what(); i++) {
    assert.ok(i < 400, `${what}`)
    await play(50, ...pages)
  }
}

const plays = ({ room }: Page) => room.state === 'plays' && !room.notice
/** Ann plays with 2D-HD, Bob with the views of the original, and two watch in the same way, from the room on or later. `late`: see `picture` in `page`, of each. */
async function watched(fromRoom = false, late: readonly number[] = []) {
  const ann = await page('ann', true, 15)
  ann.room.create()
  await until(() => ann.room.state === 'waits' && ann.room.loaded, ann)
  const { link } = ann.room
  const enter = async (name: string, isFree: boolean, every: number, ...others: Page[]) => {
    const one = await page(name, isFree, every)
    assert.ok(one.room.enter(link))
    await until(() => one.room.loaded && one.room.state !== 'enters', one, ...others)
    return one
  }
  const bob = await enter('bob', false, 10, ann)
  const spectators = async () => {
    const cat = await enter('cat', true, 20, ann, bob)
    return [cat, await enter('dan', false, 25, ann, bob, cat)] as const
  }
  const early = fromRoom ? await spectators() : []
  const there = [ann, bob, ...early]
  for (const [i, one] of there.entries()) one.picture.late = late[i] ?? 0
  bob.room.ready(true)
  await play(200, ...there)
  ann.room.start()
  await until(() => there.every(plays), ...there)
  if (!early.length) {
    await play(8000, ...there)
    // Nobody watches, so nobody hears of it
    assert.deepEqual([ann.line.cameras, bob.line.cameras], [0, 0])
  }
  const [cat, dan] = early.length ? (early as [Page, Page]) : await spectators()
  const all = [ann, bob, cat, dan] as const
  await until(() => all.every(plays), ...all)
  if (!early.length) await play(1500, ...all)
  return {
    ann,
    bob,
    cat,
    dan,
    all,
    /** What was seen from here on, by each. */
    async play(length: number) {
      for (const { seen } of all) seen.length = 0
      await play(length, ...all)
    },
    async press({ events }: Page, code: string, length = 600) {
      events.fire('keydown', { code, key: code })
      await play(length, ...all)
      events.fire('keyup', { code, key: code })
    },
    whole() {
      for (const { errors } of all) assert.deepEqual(errors, [])
    },
  }
}
const isSame = (a: Page, b: Page) => {
  const [one, other] = [a.camera.look, b.camera.look]
  const place = Math.hypot(way(one.x, other.x, WORLD), way(one.y, other.y, WORLD))
  assert.ok(place < 2, `${place} units apart`)
  assert.ok(Math.abs(way(one.angle, other.angle, CIRCLE)) < 1)
  assert.equal(one.view, other.view)
}
/** Cells, degrees, places of the zoom. The pictures of the two are not from the same moments. */
function isNear(player: Page, watcher: Page, zoom = 0.05) {
  const { most, many } = apart(player.seen, watcher.seen)
  assert.ok(many > 50, `${many} pictures at the same time of the match`)
  const words = JSON.stringify(most)
  assert.ok(most.place < 0.15 && most.angle < 1.5 && most.zoom < zoom && most.tilt < 0.5, words)
}

test('with the eyes of a player he sees what that player sees', { skip }, async () => {
  const { ann, bob, cat, dan, all, play: go, press, whole } = await watched()
  const [WHEEL_OUT, WHEEL_IN] = [500, -700]
  assert.deepEqual([cat.room.eyes, dan.room.eyes], [0, 0])
  // Ann flies over the land, turns, and goes out and in with the wheel
  for (const { seen } of all) seen.length = 0
  for (const code of ['ArrowUp', 'KeyE', 'ArrowLeft']) {
    await press(ann, code)
    ann.events.fire('wheel', { deltaY: code === 'KeyE' ? WHEEL_IN : WHEEL_OUT })
    await play(400, ...all)
  }
  await play(1200, ...all)
  isNear(ann, cat)
  // Between two views the zoom of the original is on its way
  isNear(ann, dan, 1)
  for (const watcher of [cat, dan]) {
    isSame(ann, watcher)
    const [his, theirs] = [jerk(ann.seen), jerk(watcher.seen)]
    assert.ok(theirs < 0.2 + his * 2, `${theirs}, and that of the player ${his}`)
  }

  // Out to the whole world and back
  const near = ann.camera.look
  assert.equal(near.view, 2)
  ann.camera.leap()
  await go(2500)
  for (const one of [cat, dan]) isSame(ann, one)
  assert.equal(ann.camera.look.view, 3)
  assert.equal(dan.game.globals.draw_mode, GLOBE)
  isNear(ann, cat)
  ann.camera.leap()
  await go(3500)
  for (const one of [cat, dan]) isSame(ann, one)
  assert.equal(dan.camera.look.view, 2)

  // The eyes of the other one, at once
  for (const { room } of [cat, dan]) room.watch(1)
  await play(100, ...all)
  for (const one of [cat, dan]) isSame(bob, one)
  for (const { seen } of all) seen.length = 0
  for (const code of ['ArrowDown', 'KeyQ']) await press(bob, code)
  for (const action of [WORLD_VIEW, WORLD_VIEW, HIGHER, NEARER, NEARER]) {
    bob.game.action(action)
    await play(3000, ...all)
    for (const one of [cat, dan]) isSame(bob, one)
  }
  isNear(bob, cat)
  isNear(bob, dan, 0.2)

  // He rests, so nothing more is said
  await play(500, ...all)
  const { cameras } = bob.line
  await play(5000, ...all)
  assert.equal(bob.line.cameras, cameras)
  // And in a room nobody hears where somebody looks who only watches
  assert.deepEqual([cat.line.cameras, dan.line.cameras], [0, 0])
  whole()
})

test('his own hands move only a camera of his own', { skip }, async () => {
  const { ann, bob, cat, dan, all, play: go, press, whole } = await watched()
  const { game } = dan
  for (const watcher of [cat, dan]) {
    const { camera, events } = watcher
    for (const code of ['ArrowUp', 'KeyE', 'Home', 'Backspace']) await press(watcher, code, 200)
    events.fire('wheel', { deltaY: 900 })
    // At the edge of the window
    events.fire('pointermove', { clientX: 320, clientY: 0 })
    game.engine.call('go_to_map_point', 0x1234, 0x5678)
    camera.leap()
    camera.visit({ x: 5, y: 5 })
    await play(600, ...all)
    isSame(ann, watcher)
    for (const action of [WORLD_VIEW, HIGHER]) watcher.game.action(action)
    await play(1500, ...all)
    isSame(ann, watcher)
    events.fire('pointermove', { clientX: 320, clientY: 240 })
  }

  // "Free" begins where he was, and the player goes on alone
  await press(ann, 'ArrowUp')
  await play(1000, ...all)
  const before = ann.camera.look
  for (const { room } of [cat, dan]) room.watch(undefined)
  await press(ann, 'ArrowUp')
  await go(1000)
  for (const watcher of [cat, dan]) {
    assert.ok(Math.hypot(watcher.camera.look.x - before.x, watcher.camera.look.y - before.y) < 2)
    assert.equal(watcher.seen.length > 30 && jerk(watcher.seen), 0)
    const { x, y } = watcher.camera.look
    await press(watcher, 'ArrowUp')
    await play(500, ...all)
    const { look } = watcher.camera
    assert.ok(Math.hypot(way(x, look.x, WORLD), way(y, look.y, WORLD)) > CELL)
  }
  // Back to him, wherever he is meanwhile
  cat.room.watch(0)
  await play(100, ...all)
  isSame(ann, cat)
  // Out of the world view of a player into his own hands
  bob.game.action(WORLD_VIEW)
  dan.room.watch(1)
  await play(3000, ...all)
  isSame(bob, dan)
  dan.room.watch(undefined)
  await play(200, ...all)
  dan.game.action(WORLD_VIEW)
  await play(3000, ...all)
  assert.deepEqual([bob.camera.look.view, dan.camera.look.view], [3, 1])
  whole()
})

/** Each picture of the match from its second one on: turns, cells from the one before, and places of the zoom. */
const steps = ({ seen }: Page) =>
  seen.slice(1).map((one, i) => ({
    time: one.time,
    place: Math.hypot(way(seen[i]!.x, one.x, WORLD), way(seen[i]!.y, one.y, WORLD)) / CELL,
    zoom: one.zoom - seen[i]!.zoom,
  }))
/** One flight to the land. The first picture still has the place of before, and the flight begins at another one. */
function landsOnce(one: Page) {
  const flight = steps(one).slice(2)
  const [place, zoom] = [
    Math.max(...flight.map(step => step.place)),
    Math.max(...flight.map(step => step.zoom)),
  ]
  assert.ok(place < 1 && zoom < 0.03, `${place} cells and ${zoom} of the zoom in a picture`)
  assert.ok(one.seen.at(-1)!.zoom < 0.01)
}
for (const [name, late] of [
  ['at the same time', []],
  ['a player whose pictures come a second late', [1000, 1000]],
  ['a player whose pictures come far too late', [2500, 1500]],
  ['those who watch come late', [0, 0, 2000, 2500]],
] as const)
  test(`one flight to the land at the beginning, ${name}`, { skip }, async () => {
    // Then the players are ahead of those who watch, and so are their flights
    net.delay = 60
    const { ann, cat, dan, all, press, whole } = await watched(true, late)
    await play(8000, ...all)
    for (const watcher of [cat, dan]) {
      landsOnce(watcher)
      isSame(ann, watcher)
    }
    for (const { seen } of all) seen.length = 0
    await press(ann, 'ArrowUp')
    await play(2000, ...all)
    for (const watcher of [cat, dan]) isNear(ann, watcher)
    whole()
  })

test(
  'who comes sees where a player looks who has not moved, also if his files are late',
  { skip },
  async () => {
    const { ann, cat, all, press, whole } = await watched()
    await press(ann, 'ArrowUp')
    await play(3000, ...all)
    const { link } = ann.room
    for (const isFree of [true, false]) {
      const eve = await page('eve', isFree, 20, 800)
      assert.ok(eve.room.enter(link))
      await until(() => plays(eve), eve, ...all)
      await play(500, eve, ...all)
      isSame(ann, eve)
      assert.ok(eve.camera.isGuided)
      assert.deepEqual(eve.errors, [])
      eve.room.leave()
      await play(100, ...all)
    }
    isSame(ann, cat)
    whole()
  }
)

test('a line that is late, and a player who is out', { skip }, async () => {
  const { ann, bob, cat, dan, all, press, whole } = await watched()
  // For a second nothing comes, and it never will
  await press(ann, 'ArrowUp', 300)
  net.isCut = true
  await press(ann, 'ArrowUp', 1000)
  net.isCut = false
  await play(4000, ...all)
  for (const watcher of [cat, dan]) isSame(ann, watcher)

  // Who has gone is seen no more, and the eyes go on to the next one
  await press(bob, 'KeyQ')
  ann.room.leave()
  const left = [bob, cat, dan] as const
  await play(3000, ...left)
  assert.deepEqual([cat.room.eyes, dan.room.eyes], [1, 1])
  for (const watcher of [cat, dan]) isSame(bob, watcher)
  whole()
})

test(
  'a click on a name in the middle of his own way to another view shows the right one at once',
  { skip },
  async () => {
    const { ann, bob, dan, all, whole } = await watched()
    const { game, room, camera } = dan
    // Ann has the normal view, and Bob that of the world
    bob.game.action(WORLD_VIEW)
    await play(3000, ...all)
    // Whom he watches before, what he does then as "Free", for how long, and whom he takes
    for (const [from, action, length, to] of [
      [0, WORLD_VIEW, 100, 0],
      [0, WORLD_VIEW, 700, 0],
      [0, WORLD_VIEW, 100, 1],
      [0, HIGHER, 100, 0],
      [0, HIGHER, 100, 1],
      [1, WORLD_VIEW, 100, 0],
      [1, WORLD_VIEW, 100, 1],
      [1, WORLD_VIEW, 700, 0],
    ] as const) {
      room.watch(from)
      await play(1500, ...all)
      room.watch(undefined)
      await play(100, ...all)
      game.action(action)
      await play(length, ...all)
      assert.ok(camera['changes'], `${from} ${action} ${length}`)
      room.watch(to)
      await play(100, ...all)
      const player = [ann, bob][to]!
      isSame(player, dan)
      const { draw_mode, vconfig_index_start, world_view_step, globe_rolls } = game.globals
      const there = to ? [GLOBE, 4, 0, 0] : [0, 0, 0, 0]
      assert.deepEqual([draw_mode, vconfig_index_start, world_view_step, globe_rolls], there)
      assert.ok(Math.abs(camera.look.zoom - player.camera.look.zoom) < 0.01)
      await play(500, ...all)
      isSame(player, dan)
    }
    whole()
  }
)

test('with an older server the camera of who watches is his own', { skip }, async () => {
  net.isOld = true
  const { ann, bob, cat, all, press, whole } = await watched()
  await press(ann, 'ArrowUp')
  await play(1000, ...all)
  assert.deepEqual([ann.line.cameras, bob.line.cameras], [0, 0])
  const { x, y } = cat.camera.look
  await press(cat, 'ArrowUp')
  await play(500, ...all)
  const { look } = cat.camera
  assert.ok(Math.hypot(way(x, look.x, WORLD), way(y, look.y, WORLD)) > CELL)
  whole()
})

test('an Armageddon brings all to the same place', { skip }, async () => {
  const { ann, bob, cat, dan, all, play: go, whole } = await watched()
  dan.room.watch(1)
  while (ann.room.match!.turn < STAGED.armageddon! - 5) await play(200, ...all)
  await go(6000)
  isNear(ann, cat)
  isNear(bob, dan, 0.2)
  assert.ok(ann.game.globals.input_lock_owners)
  whole()
})
