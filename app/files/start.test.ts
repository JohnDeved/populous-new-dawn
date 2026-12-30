// Needs `python engine/build.py wasm` and the packs of tools/pack.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isBuilt, isPacked, readPack, readProgram } from '../../bridge/built.ts'
import { Game } from '../../bridge/game.ts'
import { createFiles } from './files.ts'

const skip = !isBuilt() || !isPacked()

test('a mission starts only when all its files are there', { skip }, async () => {
  const files = createFiles(async name => new Response(readPack(name)))
  const game = new Game(readProgram(), { readFile: files.read })
  await files.load('core', 'mission 1')
  game.boot()
  game.start(1, 'single')
  assert.throws(() => game.start(26, 'single'), /Mission 26: levels\/levl2026.hdr is not loaded/)
  // The level is there, but not its land and its models
  assert.throws(() => game.start(3, 'single'), /Mission 3: data\/pal0-p.dat is not loaded/)
  await files.load('land p')
  assert.throws(() => game.start(3, 'single'), /Mission 3: objects\/objs0-6.ver is not loaded/)
  await files.load('mission 3')
  game.start(3, 'single')
  for (let turn = 0; turn < 20; turn++) game.turn()
  assert.equal(game.player.people_count, 12)
})
