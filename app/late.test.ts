import assert from 'node:assert/strict'
import { test } from 'node:test'
import { late } from './late.ts'

test('a program file that did not come is asked for again, and only over a line that works', async () => {
  let [works, asked, tries] = [false, 0, 0]
  const file = late(
    async () => {
      if (++tries === 1) throw new TypeError('it did not come')
      return 'file'
    },
    async () => {
      asked++
      if (!works) throw new TypeError('no line')
    }
  )
  await assert.rejects(file(), /no line/)
  assert.deepEqual([tries, asked], [0, 1], 'nobody asks for it: the browser would remember it')
  works = true
  await assert.rejects(file(), /did not come/)
  assert.deepEqual(await Promise.all([file(), file()]), ['file', 'file'])
  assert.equal(await file(), 'file')
  assert.deepEqual([tries, asked], [2, 3], 'once it is there nothing is asked for')
})
