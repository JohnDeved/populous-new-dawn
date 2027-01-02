// What of the drawn letters needs no browser. The rest was compared with the font in real ones.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { wordAround } from './letters-fields.ts'
import { partsOf } from './letters.ts'

test('a line can end in spaces, at the mark that nobody sees and behind a hyphen', () => {
  assert.deepEqual(partsOf('To be  or\nnot'), ['To', ' ', 'be', '  ', 'or', '\n', 'not'])
  assert.deepEqual(partsOf('Shift+\u200bReturn'), ['Shift+', '\u200b', 'Return'])
  assert.deepEqual(partsOf('X-ray - 2--3'), [
    'X-',
    '\u200b',
    'ray',
    ' ',
    '-',
    ' ',
    '2--',
    '\u200b',
    '3',
  ])
  // That space holds them together
  assert.deepEqual(partsOf('38\xa0ms'), ['38\xa0ms'])
  assert.deepEqual(partsOf(''), [])
})

test('a double click takes the whole word, or what stands between two', () => {
  const text = 'Will it fit, Zoë?'
  const word = (at: number) => text.slice(...wordAround(text, at))
  assert.deepEqual([0, 3, 4, 5, 6].map(word), ['Will', 'Will', ' ', 'it', 'it'])
  assert.deepEqual([11, 13, 15, 16, 17].map(word), [',', 'Zoë', 'Zoë', '?', '?'])
  assert.deepEqual(wordAround('', 0), [0, 0])
})
