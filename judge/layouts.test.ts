// Needs `python original/build.py wasm` and the packs of tools/pack.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readPack, readProgram } from '../game/built.ts'
import { Game } from '../game/game.ts'
import { createFiles } from '../app/files/files.ts'
import { allLayouts } from '../app/interface/layouts.ts'
import { readPicturesFrom } from '../app/interface/pictures.ts'
import { screenOf } from '../app/screen.ts'

const skip = !isBuilt() || !isPacked()

test('a hook that moves the items of the panel does it once per tick', { skip }, async () => {
  const files = createFiles(async name => new Response(readPack(name)))
  await files.load('core', 'mission 1')
  const game = new Game(readProgram(), { readFile: files.read })
  readPicturesFrom(files.read)
  game.boot()
  game.start(1, 'single')
  game.tick()
  const screen = screenOf({ width: 640, height: 480, ratio: 1 })
  const layouts = allLayouts()
  const names = layouts.names().filter(name => name.startsWith('panel.'))
  const lists = () => names.map(name => structuredClone(layouts.get(name)!(game, screen)))
  const before = lists()
  for (const name of names)
    layouts.hook(name, {
      after({ result }) {
        for (const item of result) if (item.kind !== 'triangles') item.x += 5
      },
    })
  const moved = lists()
  assert.notDeepEqual(moved, before)
  assert.deepEqual(lists(), moved)
  for (const list of before) for (const item of list) if (item.kind !== 'triangles') item.x += 5
  assert.deepEqual(moved, before)
})
