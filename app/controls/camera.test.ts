// What the display shows between ticks. tests/original/camera.ts compares the ticks with the original.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Clock, SHOW_TURN } from '../../bridge/clock.ts'
import type { Game } from '../../bridge/game.ts'
import type { Camera, Screen } from '../parts.ts'
import { CameraMan } from './camera.ts'

const RATES = [[25], [1000 / 60], [1000 / 144], [3, 40, 11, 90]]
const WORLD = 0x10000
const near = (way: number, whole = WORLD) => way - whole * Math.round(way / whole)

/** As much of the engine as the camera touches. */
function pretend() {
  const hooks: Record<string, { before(): void; after?(): void }> = {}
  const player = {
    camera_x: 0,
    camera_y: 0,
    camera_angle: 0,
    camera_scale: 40_786,
    camera_pitch: 1932,
  }
  const globals = {
    draw_mode: 0,
    globe_flat: 256,
    scroll_speed: 4,
    extra_turns: 0,
    level_flags_2: 0x400,
    vconfig_index_start: 0,
    view_change_left: 0,
    world_view_step: 0,
    camera_glides: 0,
  }
  const person = { x: 0, y: 0, velocity_x: 83, velocity_y: 0, flags2: 0 }
  const state = { portrait_person: 7, camera_follows: 0 }
  const records: Record<string, object> = {
    view_settings: {
      curvature: 46_000,
      scale: 40_786,
      pitch: 1932,
      centre_offset_x: 0,
      centre_offset_y: 16,
      horizon_row: 195,
    },
    tex_struct_1: { x: 0, y: 0 },
  }
  const view = records.view_settings as { curvature: number; pitch: number }
  const asides = new Map<number, { x: number; y: number }>()
  const game = {
    asides,
    player,
    globals,
    state,
    engine: { address: () => 0 },
    view: (record: string) => records[record],
    object: () => person,
    mod: () => ({
      hook: (name: string, hook: { before(): void }) => void (hooks[name] = hook),
    }),
  }
  const camera = new CameraMan(game as unknown as Game)
  /** One tick: the hands' movement goes in, then the engine does its own. */
  const tick = (engine: () => void, left?: number) => {
    camera.before()
    hooks.step_camera_input!.before()
    hooks.step_camera_input!.after!()
    engine()
    player.camera_x &= WORLD - 1
    player.camera_y &= WORLD - 1
    player.camera_angle &= 2047
    camera.after(left)
  }
  return { asides, camera, tick, player, globals, state, person, view }
}
type Pretended = ReturnType<typeof pretend>

/** Two seconds of the main loop. Gives what each picture shows, with its time. `hurries`: see Clock. */
function show(
  { camera, tick }: Pretended,
  lengths: number[],
  engine: (tick: number, turn: boolean) => void,
  bits = 0,
  hurries = (_time: number) => false
) {
  const clock = new Clock()
  const shown: (Camera & { time: number })[] = []
  let ticks = 0
  camera.at(1, 1)
  for (let now = 0, i = 0; now < 2000; now += lengths[i++ % lengths.length]!) {
    const dt = i ? lengths[(i - 1) % lengths.length]! / 1000 : 0
    camera.move(dt, bits)
    const all = clock.advance(
      now,
      () => 25,
      () => hurries(now)
    )
    for (const due of all) {
      if (due === SHOW_TURN) camera.turn()
      else tick(() => engine(ticks++, due.turn), clock.left)
    }
    shown.push({ ...camera.at(clock.tickPart, clock.turnPart), time: now })
  }
  return shown
}

/** The ways from picture to picture, per millisecond. */
const speeds = (shown: { time: number }[], place: (picture: Camera) => number, whole = WORLD) =>
  shown
    .slice(1)
    .map((picture, i) => ({
      time: picture.time,
      speed:
        near(place(picture as Camera & { time: number }) - place(shown[i] as never), whole) /
        (picture.time - shown[i]!.time),
    }))
    .filter(({ time }) => time > 200)

const even = (all: { speed: number }[], wanted: number) => {
  for (const { speed } of all) assert.ok(Math.abs(speed - wanted) < 1e-6, `${speed}, not ${wanted}`)
}

/**
 * A walking person and the original's camera behind him. It counts pictures since the turn,
 * 12 turns to 40 pictures, and knows only the last step of the turn.
 */
function follow({ player, person, state, globals }: Pretended, steps: number) {
  let since = 0
  globals.extra_turns = steps - 1
  return (_: number, turn: boolean) => {
    if (turn) person.x = (person.x + 83 * steps) & (WORLD - 1)
    since = turn ? 0 : since + 1
    if (state.camera_follows) {
      player.camera_x = person.x - 83 + Math.trunc((83 * 12 * since) / 40)
    }
  }
}

for (const lengths of RATES) {
  const name = `with pictures of ${lengths.map(length => length.toFixed(1)).join(', ')} ms`

  test(`what the engine moves is even, over the edge of the map too, ${name}`, () => {
    const world = pretend()
    const { player } = world
    player.camera_x = 60_000
    player.camera_y = 500
    const shown = show(world, lengths, () => {
      player.camera_x += 200
      player.camera_y -= 100
      player.camera_angle += 9
    })
    assert.ok(shown.some(({ x }) => x > 64_000) && shown.some(({ x }) => x < 1000))
    assert.ok(shown.every(({ x, y }) => x >= 0 && x < WORLD && y >= 0 && y < WORLD))
    even(
      speeds(shown, ({ x }) => x),
      200 / 25
    )
    even(
      speeds(shown, ({ y }) => y),
      -100 / 25
    )
    even(
      speeds(shown, ({ angle }) => angle, 2048),
      9 / 25
    )
  })

  test(`a held key is even and shown at once, during a flight too, ${name}`, () => {
    const world = pretend()
    world.player.camera_y = 60_000
    const shown = show(world, lengths, () => (world.player.camera_x += 50), 1)
    even(
      speeds(shown, ({ y }) => y),
      7.68
    )
    even(
      speeds(shown, ({ x }) => x),
      50 / 25
    )
    // No picture late: after `time` milliseconds the whole way is done
    for (const { y, time } of shown) assert.ok(Math.abs(near(y - 60_000 - 7.68 * time)) < 1e-6)
    // The engine has it in whole units, and is at most a tick behind
    assert.equal(world.player.camera_y % 1, 0)
  })

  test(`a change of the view is even, ${name}`, () => {
    const world = pretend()
    const shown = show(world, lengths, () => (world.player.camera_scale += 300))
    even(
      speeds(shown, ({ scale }) => scale, 1e9),
      300 / 25
    )
  })

  // The game speed: so many steps of 83 units in a turn
  for (const steps of [1, 2, 3, 4, 5]) {
    test(`a followed person stands still in the picture, ${steps} steps, ${name}`, () => {
      const world = pretend()
      world.person.x = 65_000
      world.state.camera_follows = 1
      const shown = show(world, lengths, follow(world, steps))
      even(
        speeds(shown, ({ x }) => x).filter(({ time }) => time > 1800),
        steps
      )
    })
  }
}

for (const steps of [1, 2, 3, 4, 5]) {
  test(`nothing jumps when following begins and ends, ${steps} steps`, () => {
    const world = pretend()
    const walk = follow(world, steps)
    const shown = show(world, [1000 / 144], (tick, turn) => {
      world.state.camera_follows = Number(tick >= 30 && tick < 60)
      // The original comes nearer by at most this much per tick
      const before = world.player.camera_x
      walk(tick, turn)
      if (!world.state.camera_follows) return
      const way = near(world.player.camera_x - before)
      world.player.camera_x = before + Math.min(192 * steps, way)
    })
    // The camera has to catch up, but not faster than the original, and it slides from there
    const fastest = Math.max(...speeds(shown, ({ x }) => x).map(({ speed }) => Math.abs(speed)))
    assert.ok(fastest < (192 * steps) / 25 + steps, `${fastest} units per millisecond`)
  })
}

for (const lengths of RATES) {
  test(`a followed person who is moved is not overshot, pictures of ${lengths}`, () => {
    // The original may reach him before or after his new place is shown
    for (const flight of [1, 2, 3, 4, 5]) {
      const world = pretend()
      const { person, player, state } = world
      state.camera_follows = 1
      const walk = follow(world, 1)
      let moved = Infinity
      const shown = show(world, lengths, (tick, turn) => {
        const before = player.camera_x
        walk(tick, turn)
        if (turn && tick > 40 && moved === Infinity) {
          moved = tick
          person.x += 4000
        }
        const left = moved + flight - tick
        if (left > 0) player.camera_x = before + Math.trunc((person.x - before) / (left + 1))
      })
      // Neither past him nor back towards his old place, but for a step
      const ways = shown.map(({ x }, i) => (i ? x - shown[i - 1]!.x : 0))
      assert.ok(Math.min(...ways) > -83, `back by ${Math.min(...ways)}`)
    }
  })
}

test('a followed person who glides after a correction of a match takes the camera along', () => {
  const world = pretend()
  const { asides, person, state } = world
  state.camera_follows = 1
  const walk = follow(world, 1)
  let left = 0
  const shown = show(world, [1000 / 144], (tick, turn) => {
    if (turn && tick > 40 && !left) person.x += left = 400
    if (turn && left) asides.set(7, { x: (left *= -0.75), y: 0 })
    if (turn) left = Math.abs(left)
    walk(tick, turn)
  })
  // A quarter of the mistake in the first turn, and never a jump
  for (const { speed } of speeds(shown, ({ x }) => x))
    assert.ok(speed > 0 && speed < (83 + 101) / 83, `${speed}`)
})

/** About every third picture brings a click, and its tick comes early. */
const often = (now: number) => (now * 0.6180339887) % 1 < 0.3

for (const lengths of RATES) {
  test(`clicks do not disturb a flight or a followed person, pictures of ${lengths}`, () => {
    const world = pretend()
    const fly = () => {
      world.player.camera_x += 200
      world.player.camera_angle += 9
    }
    const flown = show(world, lengths, fly, 0, often)
    even(
      speeds(flown, ({ x }) => x),
      200 / 25
    )
    even(
      speeds(flown, ({ angle }) => angle, 2048),
      9 / 25
    )
    const walk = pretend()
    walk.state.camera_follows = 1
    const followed = show(walk, lengths, follow(walk, 1), 0, often)
    even(
      speeds(followed, ({ x }) => x).filter(({ time }) => time > 1800),
      1
    )
  })

  test(`a click that begins a flight shows at once, pictures of ${lengths}`, () => {
    for (let click = 500; click < 525; click += 3) {
      const { player, ...world } = pretend()
      let began = Infinity
      const hurries = (now: number) => {
        if (now < click || began < now) return false
        began = now
        return true
      }
      const fly = () => void (player.camera_x += began < Infinity ? 200 : 0)
      const shown = show({ player, ...world }, lengths, fly, 0, hurries)
      for (const { time, speed } of speeds(shown, ({ x }) => x)) {
        // It may have only begun in the picture with the tick. Then it never stands, and is never too fast
        const least = time < began ? 0 : time === began ? -1e-6 : 1
        const most = time < began ? 0 : 200 / 25 + 1e-6
        assert.ok(speed >= least && speed <= most, `${speed} at ${time}, begun at ${began}`)
      }
      assert.ok(began < click + Math.max(...lengths))
    }
  })
}

test('a jump is not blended', () => {
  const world = pretend()
  const shown = show(world, [1000 / 144], tick => {
    if (tick !== 40) return
    world.player.camera_x = 30_000
    world.player.camera_angle = 900
    world.view.curvature = 0
  })
  for (const { x, angle, curvature } of shown) {
    assert.ok(x === 0 ? angle === 0 && curvature === 46_000 : x === 30_000 && angle === 900)
    assert.ok(x === 0 || curvature === 0)
  }
})

test('nor is one in a tick that comes early, in the middle of a flight', () => {
  const world = pretend()
  const { player } = world
  const fly = () => {
    if (player.camera_y || player.camera_x > 2000) player.camera_y = 30_000
    else player.camera_x += 200
  }
  const shown = show(world, [1000 / 144], fly, 0, () => true)
  const { x } = shown.at(-1)!
  assert.ok(shown.every(at => at.y === 0 || (at.y === 30_000 && at.x === x)))
})

const SCREEN = { seen: 1, width: 640, height: 480, panel: 100 } as Screen

/** The free zoom needs the records of all views. Here the near one is twice as large, the high one looks down. */
function pretendFree() {
  const world = pretend()
  const { camera } = world
  camera.isFree = true
  const record = { curvature: 46_000, pitch: 1932, centreY: 16, horizon: 195, seen: 1 }
  const views = [
    { ...record, scale: 81_572, pitch: 1988 },
    { ...record, scale: 40_786 },
    { ...record, scale: 39_250, pitch: 1732 },
  ]
  Object.assign(camera, { views: { normal: () => views[1], forget() {} } })
  const { player, globals } = world
  Object.assign(globals, {
    globe_rolls: 0,
    globe_recentre_left: 0,
    globe_flat_goal: 0,
    load_level_flags: 0,
  })
  let before = 0
  /** Over the sea, by the place along x. */
  const land = { height: (_x: number) => 0 }
  Object.assign(camera['game'], {
    // Into the world view and back, where the engine looks north
    action() {
      const out = globals.draw_mode !== 2
      globals.draw_mode = out ? 2 : 0
      if (out) before = player.camera_angle
      player.camera_angle = out ? 0 : before
    },
  })
  Object.assign(camera['game'].engine, {
    call(name: string, x: number, preset: number) {
      if (name === 'calc_point_height') return land.height(x)
      globals.vconfig_index_start = preset
      world.view.pitch = views[[3, 0, 2].indexOf(preset)]!.pitch
    },
  })
  const picture = (dt = 0.02) => {
    const shown = camera.at(1, 1)
    camera.free(dt, SCREEN)
    return shown
  }
  camera.mission()
  picture()
  return { ...world, picture, land }
}

test('the engine leads the free zoom when it changes the view, but not when it gets one from us', () => {
  const { camera, picture, view } = pretendFree()
  view.pitch = 1988
  for (let i = 0; i < 200; i++) picture()
  assert.equal(camera.zoom.z, -1)
  camera.zoom.go(0.8, 0)
  for (let i = 0; i < 20; i++) picture()
  camera.due!()
  assert.equal(view.pitch, 1732)
  picture()
  assert.equal(camera.zoom.target, 0.8)
  assert.equal(camera.due, undefined)
})

test('the zoom goes out to the whole world and back to where it was, by the key, the engine and a click', () => {
  const { camera, picture, globals } = pretendFree()
  const rest = () => {
    for (let i = 0; i < 300; i++) picture()
    return camera.zoom.z
  }
  camera.zoom.go(-0.3, 0)
  camera.leap()
  const most = rest()
  assert.ok(most > 2.5 && most < 3.2 && camera.isFar)
  camera.leap()
  assert.equal(rest(), -0.3)
  // The engine goes there with a script or a button, and comes back
  globals.world_view_step = 0xb
  assert.equal(rest(), most)
  Object.assign(globals, { draw_mode: 2, world_view_step: 0, globe_flat_goal: 0 })
  assert.equal(rest(), most)
  assert.equal(camera.due, undefined)
  Object.assign(globals, { globe_flat_goal: 256 })
  assert.equal(rest(), -0.3)
  Object.assign(globals, { draw_mode: 0, globe_flat_goal: 0 })
  camera.leap()
  rest()
  camera.visit({ x: 65_000, y: 700 })
  assert.equal(rest(), -0.3)
  const { x, y } = picture()
  assert.ok(Math.abs(near(x - 65_000)) < 20 && Math.abs(near(y - 700)) < 20)
})

test('out of the world view of the engine the player still looks where he looked', () => {
  const { camera, picture, globals, player, tick } = pretendFree()
  player.camera_angle = 700
  tick(() => {})
  Object.assign(globals, { load_level_flags: 0x4000000 })
  camera.zoom.go(2.5, 0)
  const angles: number[] = []
  const see = () => angles.push(Math.round(picture().angle))
  see()
  tick(() => camera.due!())
  assert.equal(globals.draw_mode, 2)
  assert.equal(player.camera_angle, 0)
  see()
  tick(() => {})
  see()
  camera.zoom.go(0, 0)
  tick(() => camera.due!())
  assert.equal(globals.draw_mode, 0)
  see()
  assert.deepEqual(angles, [700, 700, 700, 700])
})

/** Where the eye of a picture is: on the map, how high over the sea, and how steeply it looks down from level there. */
function eyeOf({ x, y, angle, pitch, back, radius, raise }: Camera) {
  const down = ((2048 - pitch) / 1024) * Math.PI
  const [along, up] = [back! * Math.cos(down), radius! + raise! + back! * Math.sin(down)]
  const around = Math.atan2(along, up)
  const [turn, way] = [(angle * Math.PI) / 1024, 2 * radius! * around]
  return {
    x: near(x - way * Math.sin(turn)),
    y: near(y - way * Math.cos(turn)),
    high: Math.hypot(along, up) - radius!,
    look: ((down + around) * 180) / Math.PI,
  }
}
const same = (now: object, then: object, room: number) => {
  for (const [name, value] of Object.entries(now)) {
    const wanted = Reflect.get(then, name)
    assert.ok(Math.abs(near(value - wanted)) < room, `${name}: ${value}, not ${wanted}`)
  }
}
/** `move` of the camera: forward, a key that turns, and the mouse that turns. */
const [FORWARD, TURN_RIGHT, TURNS] = [1, 32, 2] as const

test('a free flight begins and ends where the camera is', () => {
  for (const z of [-0.8, 0, 0.6, 1.4, 2.5]) {
    const { camera, picture, land } = pretendFree()
    land.height = () => 300
    camera.zoom.go(z, 0)
    for (let i = 0; i < 300; i++) picture()
    // What he has done before is no part of the flight
    for (let i = 0; i < 30; i++) {
      camera.move(0.02, FORWARD | TURN_RIGHT)
      picture()
    }
    camera.move(0.02, 0, TURNS, 0, z < 1 ? -50 : 0)
    const before = { ...picture(0) }
    camera.flies = true
    const { x, y, angle, pitch, back } = picture(0)
    // Farther out the ball is a little smaller, so there it is not exact
    same({ x, y, angle, pitch, back }, before, z < 1 ? 0.02 : 60)
    // Up into the sky or straight down, back to the eyes of a player, and once more
    for (const [down, tilts] of [
      [-9, 1],
      [15, 1],
      [-9, 0],
    ] as const) {
      camera.flies = true
      picture(0)
      for (let i = 0; i < 40; i++) {
        camera.move(0.02, 0, TURNS, 5, down)
        picture()
      }
      const last = eyeOf(picture(0))
      camera.flies = false
      const { z: now } = camera.zoom
      const landed = eyeOf(picture(0))
      if (now < 1) same(landed, last, now < 0.5 ? 0.02 : 80)
      // His own hand does not make it jump either
      if (tilts) camera.zoom.tilt(0.1)
      if (now < 1) same(eyeOf(picture(0)), landed, 60)
    }
    for (let i = 0; i < 300; i++) picture()
    const { pitch: tilt } = picture()
    const usual = pretendFree()
    usual.camera.zoom.go(camera.zoom.z, 0)
    assert.ok(Math.abs(tilt - usual.picture().pitch) < 0.1, `tilt ${tilt} at ${z}`)
    assert.ok(camera.zoom.z >= -1 && camera.zoom.tilted < 0.02)
    assert.equal(picture().scale, 40_786)
  }
})

test('in a free flight the eye stays where it is while the mouse looks around, up to the sky', () => {
  const { camera, picture } = pretendFree()
  camera.flies = true
  picture()
  const before = eyeOf(picture())
  for (let i = 0; i < 300; i++) {
    camera.move(0.02, 0, TURNS, 11, i < 100 ? -4 : i < 200 ? 4 : -2)
    const { x, y, high } = eyeOf(picture())
    same({ x, y, high }, before, 1)
    if (i === 99) assert.ok(eyeOf(picture()).look < before.look - 30)
  }
})

test('it flies along the land as it usually looks, down where one looks down, and never into a hill', () => {
  const ends = [1 / 30, 1 / 60, 1 / 144].map(dt => {
    const { camera, picture, player, land } = pretendFree()
    player.camera_angle = 512
    camera.zoom.go(-0.5, 0)
    picture(0)
    camera.flies = true
    const flies = (seconds: number, bits: number) => {
      for (let time = 0; time < seconds - 1e-9; time += dt) {
        camera.move(dt, bits)
        const { x, high } = eyeOf(picture(dt))
        assert.ok(high > land.height(x) + 60, `${high} at ${x}`)
      }
      return eyeOf(picture(0))
    }
    picture(0)
    const { high, x: from } = flies(0.001, 0)
    const level = flies(1, FORWARD)
    assert.ok(
      Math.abs(level.high - high) < 1 && level.x - from > 3000,
      `${level.high} ${high} ${level.x - from}`
    )
    camera.move(0.001, 0, TURNS, 0, 200)
    const low = flies(2, FORWARD)
    assert.ok(low.high < 0.4 * high && low.high > 180, `${low.high}`)
    const { x } = low
    land.height = at => Math.max(0, 900 - Math.abs(near(at - x - 2500)) / 2)
    const over = flies(2.2, FORWARD)
    assert.ok(over.high > 800, `${over.high}`)
    camera.holdKey(1)
    const up = flies(1, 0)
    camera.holdKey(0)
    assert.ok(up.high > 1.8 * over.high && Math.abs(up.x - over.x) < 700, `${up.x - over.x}`)
    return up
  })
  for (const end of ends) same(end, ends[2]!, 150)
})

test('nothing leads the eye below its floor, or on over the land from there', () => {
  const { camera, picture } = pretendFree()
  camera.flies = true
  let lowest = Infinity
  const rest = (seconds: number) => {
    for (let time = 0; time < seconds; time += 1 / 60) {
      camera.move(1 / 60, 0)
      lowest = Math.min(lowest, eyeOf(picture(1 / 60)).high)
    }
    return eyeOf(picture(0))
  }
  camera.holdKey(-1)
  const floor = rest(4)
  assert.ok(floor.high > 180 && floor.high < 240, `${floor.high}`)
  camera.holdKey(0)
  camera.pinch(-9)
  same(rest(2), floor, 3)
  for (let i = 0; i < 15; i++) {
    camera.turnWheel(-100, false)
    rest(0.05)
  }
  same(rest(1), floor, 3)
  assert.ok(lowest > floor.high - 3, `${lowest}`)
})

const ways = (all: number[]) => all.slice(1).map((one, i) => one - all[i]!)

test('keys for the height start softly and are faster with Shift, and on the way up the view levels out slowly', () => {
  const highs = [false, true].map(fast => {
    const { camera, picture } = pretendFree()
    camera.flies = true
    camera.zoom.tilt(-40)
    const places = [camera.zoom.z]
    const looks = [eyeOf(picture(0)).look]
    camera.fast = fast
    camera.holdKey(1)
    for (let i = 0; i < 120; i++) {
      looks.push(eyeOf(picture(1 / 60)).look)
      places.push(camera.zoom.z)
    }
    const [first, ...climbs] = ways(places.slice(0, 20))
    assert.ok(first! > 0 && first! < 0.2 * climbs.at(-1)!, `${first} ${climbs.at(-1)}`)
    const turns = ways(looks)
    // Nothing begins at once
    const jerk = Math.max(...ways(turns.slice(2)).map(Math.abs))
    assert.ok(looks.at(-1)! > 80 && jerk < 0.3, `${looks.at(-1)} ${jerk}`)
    return places[30]!
  })
  assert.ok(highs[1]! > 1.8 * highs[0]!, `${highs}`)
})
