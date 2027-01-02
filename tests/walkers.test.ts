/** In a crowd the graphics card places the people who are only their picture. It has to put them where the list would. */
import { offsets } from '../bridge/game.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked } from '../bridge/built.ts'
import { CameraMan } from '../app/controls/camera.ts'
import { Hand } from '../app/developer/crowd.ts'
import type { Moment } from '../app/parts.ts'
import { FRAME, PERSON } from '../app/picture/objects.ts'
import { type Pointable, Pointer } from '../app/picture/pick.ts'
import { FINISHED, type Sorted, WHITE } from '../app/picture/sorted.ts'
import { SHRINKS } from '../app/picture/size.ts'
import { Sprites } from '../app/picture/sprites.ts'
import { BIAS, bucketOf, paintOf, STEP, type View } from '../app/picture/view.ts'
import { Walkers } from '../app/picture/walkers.ts'
import { screenOf } from '../app/screen.ts'
import { disturb, manyPeople } from './many-people.ts'

/** Bit of `selection_flags`. */
const SELECTED = 0x80
/** `object.class` of who has fallen. */
const FALLEN = 10
/** Pictures of people reach less than so many texels below their feet. */
const SOLE = 8
/** `Camera.pitch`, 2048 around: straight down. */
const STEEP = 1536
/** Numbers of an entry, and of a walker. */
const [ENTRY, WALKER] = [16, 12]

/** What `Walkers.entry` works out on the card, in numbers. */
function cardEntry(
  walkers: Walkers,
  one: number,
  view: View,
  isLit: boolean,
  unitOf: () => number
): number[] {
  const found = walkers.locate(one, view)
  assert.ok(found)
  const [, , , cell, , , , packed, left, top, width, height] = walkers.data.subarray(
    one * WALKER
  ) as unknown as number[]
  const unit = unitOf()
  const pixel = 2 * walkers.margin.value
  const whole = (place: number) => (isLit ? place : Math.floor(place / pixel + 0.5) * pixel)
  const mirrored = packed! % 2 === 1
  const from = Math.floor(packed! / 2)
  const [aside, above] = [Math.floor(from / 1024) - 512, (from % 1024) - 512]
  const x = whole(found.x) + (mirrored ? -(aside + width!) : aside) * unit
  const y = whole(found.y) + above * unit
  const [right, bottom] = [x + width! * unit, y + height! * unit]
  const [first, last] = mirrored ? [left! + width!, left!] : [left!, left! + width!]
  const paint = paintOf(bucketOf(found.depth, BIAS), cell!, STEP.sprite)
  const places = [x, y, right, y, x, bottom, first, top!, last, top!, first, top! + height!]
  return [...places, paint, 1, WHITE, FINISHED]
}

const entriesOf = ({ buffer }: Sorted) =>
  Array.from({ length: buffer.count }, (_, i) => [
    ...buffer.data.subarray(i * ENTRY, (i + 1) * ENTRY),
  ])

for (const isLit of [false, true])
  test(
    `the card places a crowd as the list does ${isLit ? 'in 2D-HD' : 'in the original look'}`,
    { skip: !isBuilt() || !isPacked() },
    async () => {
      const { game, things, view, create } = await manyPeople(isLit, 2000)
      const { player } = game
      const walkers = new Walkers()
      walkers.isReady = true
      const [card, list] = [{ ...create(), walkers }, create()]
      // The same places of the same pictures, and no limit for how many are painted at once
      const finished = (list.sorted.finished = card.sorted.finished!)
      Object.assign(finished, { begin() {}, more: Infinity })
      const [short, long] = [new Sprites(card), new Sprites(list)]
      const camera = new CameraMan(game)
      const screen = screenOf({ width: 1280, height: 720, ratio: 1 }, { panel: 100 })
      const flags = offsets(game, 'person').selection_flags!
      let [seen, lists, somebody, fallen] = [0, 0, 0, 0]
      // Some stand on towers or in boats
      const raise = () => {
        const { support_height } = offsets(game, 'person')
        for (let i = 0; i < things.count; i += 7)
          if (things.kind[i] === PERSON)
            game.engine.data.setInt16(things.address[i]! + support_height!, 40 + (i & 63), true)
      }
      const { finish } = walkers
      walkers.finish = function (...given) {
        lists++
        finish.apply(this, given)
      }
      for (let picture = 0; picture < 130; picture++) {
        if (picture % 10 === 9) {
          game.turn()
          disturb(game, things)
          raise()
          things.turn()
        }
        if (picture % 10 === 1 || picture % 10 === 4) {
          game.engine.call('step_animations')
          things.tick()
        }
        // Once all go a step, and nothing else is new. The game itself does not see it
        if (picture % 10 === 7) {
          const { x } = offsets(game, 'object')
          const push = (by: number) => {
            for (let i = 0; i < things.count; i++) {
              const at = things.address[i]! + x!
              const { data } = game.engine
              if (things.kind[i] === PERSON) data.setUint16(at, data.getUint16(at, true) + by, true)
            }
          }
          push(30)
          game.state.turn++
          things.turn()
          game.state.turn--
          push(-30)
        }
        // Between two ticks the player selects some, and lets go of them
        if (picture % 10 === 2)
          for (let i = 0; i < things.count; i += 9) {
            if (things.kind[i] !== PERSON) continue
            const at = things.address[i]! + flags
            game.engine.bytes[at] = game.engine.bytes[at]! ^ SELECTED
          }
        if (picture === 95) finished.forget()
        // It stands at first, then it turns, and then it flies
        if (picture > 80) player.camera_angle = (player.camera_angle + 23) % 2048
        if (picture > 105) player.camera_x = (player.camera_x + 150) % 65_536
        const turnPart = (picture % 10) / 10
        const moment: Moment = {
          dt: 0.1,
          tickPart: 1,
          turnPart,
          camera: camera.at(1, turnPart),
          screen,
        }
        // Somebody looks from farther away for a moment, and nobody has moved on
        if (picture % 20 === 15)
          moment.camera = { ...moment.camera, scale: moment.camera.scale / 3 }
        // He looks down from close above and goes on a little, so that people come in at the upper edge
        const steps = (picture % 20) - 12
        if (steps >= 0 && steps < 3) {
          if (!steps) somebody = things.id[things.count >> 1]!
          const { angle, scale } = moment.camera
          const turned = (angle * Math.PI) / 1024
          const x = things.x[somebody]! + 60 * steps * Math.sin(turned)
          const y = things.y[somebody]! + 60 * steps * Math.cos(turned)
          moment.camera = { ...moment.camera, x, y, pitch: STEEP, scale: 4 * scale }
        }
        view.look(moment)
        things.gather(view.cell.value.x, view.cell.value.y)
        things.follow(0.1)
        const [mine, all] = ([short, long] as const).map((sprites, i) => {
          const { sorted } = [card, list][i]!
          things.clear()
          sorted.clear()
          sprites.draw(moment)
          sorted.finish()
          return { entries: entriesOf(sorted), frame: things.frame.slice(0, FRAME * things.count) }
        }) as [Shot, Shot]
        // So many pictures until it is a crowd
        if (things.crowd < 1) continue
        if (walkers.isSeen && walkers.count > 200) seen++
        for (let i = 0; i < things.count; i++) {
          const [own, other] = [mine, all].map(({ frame }) => [
            ...frame.subarray(FRAME * i, FRAME * (i + 1)),
          ])
          const [left, top, width, height] = other as [number, number, number, number]
          const isInside = !isBeside([left, top, left + width, 0, 0, top + height])
          if (isInside) assert.deepEqual(own, other, `frame ${i} of picture ${picture}`)
        }
        // In the original look they get smaller far away
        const unitOf = () => {
          if (isLit) return view.found.size * walkers.texel.value
          const far = Math.max(bucketOf(view.found.depth, BIAS) - SHRINKS.from, 0)
          return walkers.near.value * (1 - (SHRINKS.by * far) / SHRINKS.over)
        }
        const placed = Array.from({ length: walkers.isSeen ? walkers.count : 0 }, (_, one) => {
          const entry = cardEntry(walkers, one, view, isLit, unitOf)
          // Who has fallen has no such flags: there the byte means something else
          const who = game.object(things.id[walkers.thing[one]!]!)!
          const isSelected = game.engine.bytes[who.address + flags]! & SELECTED
          fallen += Number(who.class === FALLEN)
          assert.ok(who.class === FALLEN || !isSelected, `${who.id}`)
          return entry
        })
        const both = groupsOf([...mine.entries, ...placed])
        const known = groupsOf(all.entries)
        for (const entry of all.entries)
          assert.ok(isBeside(entry) || isIn(both, entry), `picture ${picture}: ${entry}`)
        for (const entry of mine.entries) assert.ok(isIn(known, entry), `nobody has ${entry}`)
        // Between two lists some of the card's can have left the picture. And it also draws those whose feet are above it
        const more = placed.filter(entry => !isIn(known, entry))
        assert.ok(
          more.every(entry => isBeside(entry) || entry[5]! < SOLE * unitIn(entry)),
          `${more.length} too many`
        )
      }
      assert.ok(fallen > 500, `only ${fallen} times somebody who has fallen`)
      assert.ok(seen > 60, `only ${seen} pictures with the card`)
      // Not for each picture: only when somebody moved on, was selected, or the camera turned
      assert.ok(lists < 100, `${lists} lists`)

      function isBeside(entry: number[]) {
        const [left, top, right, , , bottom] = entry as [number, number, number, 0, 0, number]
        return right < screen.panel || left > screen.width || top > screen.height || bottom < 0
      }
    }
  )

interface Shot {
  entries: number[][]
  frame: Float32Array
}

/** By all that is a whole number: its place in the store, and its kind. */
const groupOf = (entry: number[]) => [...entry.slice(6, 12), entry[15]].join(' ')
const groupsOf = (entries: number[][]) => Map.groupBy(entries, groupOf)
/** Size of a texel of it. */
const unitIn = (entry: number[]) => (entry[5]! - entry[1]!) / (entry[11]! - entry[7]!)
/** One of them is at the same place, to less than one sees, and has the same depth. */
const isIn = (groups: Map<string, number[][]>, entry: number[]) =>
  groups
    .get(groupOf(entry))
    ?.some(other => other.every((n, i) => Math.abs(n - entry[i]!) < (i < 12 ? 0.05 : 1e-7))) ===
  true

test(
  'the list of things says whether anybody moved',
  { skip: !isBuilt() || !isPacked() },
  async () => {
    const { game, things, view } = await manyPeople(true, 400)
    const { x, y } = view.cell.value
    const gather = (column = x) => {
      const { moves, version } = things
      things.gather(column, y)
      return { isNew: things.version !== version, hasMoved: things.moves !== moves }
    }
    gather()
    assert.deepEqual(gather(), { isNew: false, hasMoved: false })
    things.tick()
    assert.deepEqual(gather(), { isNew: true, hasMoved: false })
    assert.deepEqual(gather(x + 1), { isNew: true, hasMoved: true })
    game.turn()
    things.turn()
    assert.deepEqual(gather(x + 1), { isNew: true, hasMoved: true })
    // Somebody is not drawn any more, the first one or the last
    const { render_flags } = offsets(game, 'object')
    for (const i of [0, things.count - 2]) {
      game.engine.data.setUint16(things.address[i]! + render_flags!, 0x10, true)
      things.tick()
      assert.deepEqual(gather(x + 1), { isNew: true, hasMoved: true })
    }
  }
)

test(
  'in a crowd who goes is nothing at once, and who comes is there after the turn',
  { skip: !isBuilt() || !isPacked() },
  async () => {
    const { game, things, view, create } = await manyPeople(true, 2000)
    const walkers = new Walkers()
    walkers.isReady = true
    const stage = { ...create(), walkers }
    const sprites = new Sprites(stage)
    const screen = screenOf({ width: 1280, height: 720, ratio: 1 }, { panel: 100 })
    // Not in the world view, where nobody is pointed at
    const camera = { ...new CameraMan(game).at(1, 0.1), globe: 0 }
    const moment: Moment = { dt: 1, tickPart: 1, turnPart: 0.1, camera, screen }
    const draw = () => {
      view.look(moment)
      things.gather(view.cell.value.x, view.cell.value.y)
      things.follow(1)
      things.clear()
      stage.sorted.clear()
      sprites.draw(moment)
    }
    // Only so many are painted for each picture
    for (let i = 0; i < 20; i++) {
      game.turn()
      things.tick()
      things.turn()
      draw()
    }
    assert.equal(things.crowd, 1)
    assert.ok(walkers.count > 1000, `${walkers.count} walkers`)
    const ground = { cornerAt: () => 0, bitsAt: () => 0, isSea: () => false }
    const pointer = new Pointer({ ...stage, ground, records: { count: 0 } } as unknown as Pointable)
    pointer.look(moment)
    const foundAt = (i: number) => {
      const [left, top, width, height] = things.frame.subarray(FRAME * i) as unknown as Box
      return pointer.pick(left + width / 2, top + height / 2).person
    }
    const one = walkers.thing.subarray(0, walkers.count).find(i => foundAt(i) === things.id[i])!
    assert.ok(one, 'the pointer finds nobody')
    const { count, moves } = things
    const [id, address, drawn] = [things.id[one]!, things.address[one]!, walkers.count]
    game.engine.call('delete_object', address)
    game.turn()
    // Something else uses what was his record
    game.engine.bytes[address + offsets(game, 'person').selection_flags!] = SELECTED
    things.tick()
    draw()
    // The engine is a turn ahead: nobody has a new place, and nobody reads what is left of him
    assert.deepEqual([things.count, things.moves, walkers.count], [count, moves, drawn])
    assert.equal(things.kind[one], 0)
    assert.notEqual(foundAt(one), id)
    things.turn()
    draw()
    assert.equal(things.moves, moves + 1)
    assert.ok(!things.address.subarray(0, things.count).includes(address))

    // What a click makes between two turns is there at once
    things.tick()
    draw()
    const before = things.version
    new Hand(game).create(2, 0, things.x[id]! / 512, things.y[id]! / 512)
    things.tick()
    draw()
    assert.equal(things.version, before + 1)
    assert.equal(things.moves, moves + 2)
  }
)

type Box = [left: number, top: number, width: number, height: number]
