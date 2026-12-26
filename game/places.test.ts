import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Places } from './places.ts'

test('a place can be hooked, replaced and given back', () => {
  const errors: string[] = []
  const places = new Places<(count: number) => string[]>((_, name) => errors.push(name))
  places.add('box', count => Array(count).fill('ours'), { instead: ['draw_box'] })
  assert.deepEqual(places.stands.get('draw_box'), ['box'])

  const undo = places.hook('box', { after: call => void call.result.push('mod') })
  assert.deepEqual(places.get('box')!(1), ['ours', 'mod'])
  const back = places.add('box', () => ['theirs'])
  assert.deepEqual(places.get('box')!(1), ['theirs', 'mod'])
  back()
  undo()
  // Once more takes nothing else away
  back()
  undo()
  assert.deepEqual(places.get('box')!(1), ['ours'])

  places.hook('box', {
    before() {
      throw new Error('broken')
    },
  })
  assert.deepEqual(places.get('box')!(1), ['ours'])
  assert.deepEqual(places.get('box')!(1), ['ours'])
  assert.deepEqual(errors, ['box'], 'a broken hook runs only once')
  assert.equal(places.get('other'), undefined)
  assert.deepEqual(places.names(), ['box'])
})
