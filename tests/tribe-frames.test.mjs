import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

test('ordinary tribe frames retain the pixels submitted by 0049d2a0 and 004a1f50', () => {
  const file = fileURLToPath(new URL('../public/original/hud-tribes.png', import.meta.url))
  const pixels = execFileSync('python3', [
    '-B',
    '-c',
    `import sys
from PIL import Image
with Image.open(sys.argv[1]) as image:
    assert image.size == (20, 35)
    sys.stdout.buffer.write(image.convert('RGBA').tobytes())`,
    file,
  ])
  // Independent of PNG compression. Pinned by scripts/check-native-tribe-frames.py.
  assert.equal(
    createHash('sha256').update(pixels).digest('hex'),
    '1637dcf52a6db22dbbe19fe6533ac08a4b6b7c4512b7946b82306bf82677c15e'
  )
})
