import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readPicturesFrom } from '../pictures.ts'
import { layOut } from './text.ts'

/** A file of 96 pictures, 10 wide and 1 high, for letters and for what stands in the text. */
const file = new DataView(new ArrayBuffer(8 + 96 * 8 + 12))
file.setUint32(4, 96, true)
for (let i = 0; i < 96; i++) {
  file.setUint16(8 + 8 * i, 10, true)
  file.setUint16(10 + 8 * i, 1, true)
  file.setUint32(12 + 8 * i, 8 + 96 * 8, true)
}
file.setUint8(8 + 96 * 8, 10)

const lines = (text: string, limit: number) => {
  readPicturesFrom(() => new Uint8Array(file.buffer))
  const found: string[] = []
  for (const { x, y, words, link, picture } of layOut(text, limit, number => number).pieces) {
    const line = y / 5
    const looks = picture === undefined ? words : `picture ${picture}`
    found[line] = `${found[line] ?? ''}${x}:${looks}${link < 0 ? '' : `>${link}`}|`
  }
  return found
}

test('a line ends behind the last space that fits, and that space may stand out', () => {
  assert.deepEqual(lines('aaa bbb ccc', 70), ['0:aaa bbb |', '0:ccc|'])
  assert.deepEqual(lines('aaa bbb cc', 69), ['0:aaa |', '0:bbb cc|'])
  assert.deepEqual(lines('aaaaa', 30), ['0:aaa|', '0:aa|'])
})

test('a piece without a break goes to the next line whole', () => {
  assert.deepEqual(lines('aa <a 7>bbb</a> c', 50), ['0:aa |', '0:bbb>7|30: c|'])
  assert.deepEqual(lines('aa <a 7>b bbb</a>', 60), ['0:aa |30:b >7|', '0:bbb>7|'])
})

test('a picture replaces the words before it, and a wrong tag does nothing', () => {
  assert.deepEqual(lines('<a 5>aa<a/>b<r>c<i 3>', 90), ['0:aab>5|', '0:picture 3>5|'])
})
