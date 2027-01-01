/** People who are only their picture are listed in a shorter way between two ticks. It has to give the same list. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Game } from '../bridge/game.ts'
import { isBuilt, isPacked, readProgram } from '../bridge/built.ts'
import { CameraMan } from '../app/controls/camera.ts'
import { crowd, Hand } from '../app/developer/crowd.ts'
import type { Moment } from '../app/parts.ts'
import { Banks } from '../app/picture/banks.ts'
import { Colours } from '../app/picture/colours.ts'
import { Finished } from '../app/picture/finished.ts'
import { STANDARD } from '../app/picture/looks.ts'
import { FRAME, Things } from '../app/picture/objects.ts'
import { Sorted } from '../app/picture/sorted.ts'
import { type Painted, Sprites } from '../app/picture/sprites.ts'
import type { Stage } from '../app/picture/stage.ts'
import { View } from '../app/picture/view.ts'
import { screenOf } from '../app/screen.ts'
import { packedFiles } from './packs.ts'

/** Without a graphics card. */
const device = { createTexture: () => ({ destroy() {} }), queue: { writeTexture() {} } }

for (const isLit of [false, true])
  test(
    `the short way lists the same people ${isLit ? 'in 2D-HD' : 'in the original look'}`,
    { skip: !isBuilt() || !isPacked() },
    async () => {
      const files = packedFiles()
      await files.load('core', 'mission 5')
      const game = new Game(readProgram(), { readFile: files.read })
      game.crowd = true
      game.boot()
      game.start(5, 'single')
      for (let i = 0; i < 20; i++) game.turn()
      const { player } = game
      crowd(new Hand(game), 400, player.camera_x / 512, player.camera_y / 512)
      for (let i = 0; i < 5; i++) game.turn()

      const colours = new Colours(game, files)
      colours.mission()
      const banks = new Banks(game, files, colours)
      banks.load()
      const things = new Things(game)
      things.mission()
      const view = new View(false)
      view.isRound = isLit
      const create = () => {
        const sorted = new Sorted(banks)
        sorted.lit = isLit
        sorted.finished = new Finished({ backend: { device } } as never, banks)
        const hd = { lamps: { add() {} }, digs: { hides: () => false } } as unknown as Stage['hd']
        const looks = { ...STANDARD, byDistance: isLit }
        const stage: Painted = {
          game,
          banks,
          things,
          view,
          looks,
          sorted,
          exact: false,
          hd: isLit ? hd : undefined,
        }
        return stage
      }
      const [short, long] = [create(), create()]
      const sprites = new Sprites(short)
      const camera = new CameraMan(game)
      const screen = screenOf({ width: 1280, height: 720, ratio: 1 }, { panel: 100 })
      /** So many were listed in the short way. */
      let again = 0
      const { person } = short.sorted
      short.sorted.person = function (...given) {
        again++
        person.apply(this, given)
      }
      for (let picture = 0; picture < 60; picture++) {
        if (picture % 5 === 4) {
          game.turn()
          things.turn()
        }
        // It stands at first, and turns later
        if (picture > 30) player.camera_angle = (player.camera_angle + 23) % 2048
        const turnPart = (picture % 5) / 5
        const moment: Moment = {
          dt: 0,
          tickPart: 1,
          turnPart,
          camera: camera.at(1, turnPart),
          screen,
        }
        view.look(moment)
        things.gather(view.cell.value.x, view.cell.value.y)
        const frames = [short, long].map(stage => {
          things.clear()
          stage.sorted.clear()
          // One that knows nobody has to look at everybody
          ;(stage === short ? sprites : new Sprites(long)).draw(moment)
          stage.sorted.finish()
          return things.frame.slice(0, FRAME * things.count)
        })
        assert.deepEqual(frames[0], frames[1])
        const [a, b] = [short.sorted.buffer, long.sorted.buffer]
        assert.equal(a.count, b.count)
        assert.ok(a.count > 200, `${a.count} entries`)
        assert.deepEqual(
          a.data.subarray(0, 16 * a.count),
          b.data.subarray(0, 16 * b.count),
          `picture ${picture}`
        )
        assert.deepEqual(a.spots?.subarray(0, 4 * a.count), b.spots?.subarray(0, 4 * b.count))
      }
      assert.ok(again > 60 * 100, `only ${again} in the short way`)
    }
  )
