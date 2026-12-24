import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/postcss'

// Use the PostCSS installation that belongs to the pinned Tailwind plugin.
const postcss = createRequire(import.meta.resolve('@tailwindcss/postcss'))('postcss')
const root = fileURLToPath(new URL('../', import.meta.url))

test('Tailwind skips only generated level data and still builds the screen-reader utility', async () => {
  const registry = JSON.parse(
    readFileSync(resolve(root, 'engineering/generated-files.json'), 'utf8')
  )
  const levels = registry.owners
    .flatMap(owner => owner.outputs)
    .filter(output => output.producer === 'scripts/import-level.py')
    .map(output => resolve(root, output.path))
    .toSorted()
  assert.ok(levels.length > 0)

  const app = resolve(root, 'app')
  const from = resolve(app, 'globals.css')
  const result = await postcss([tailwindcss({ base: root, optimize: false })]).process(
    readFileSync(from, 'utf8'),
    { from, map: false }
  )
  const scanned = new Set(
    result.messages.filter(message => message.type === 'dependency').map(message => message.file)
  )
  const omitted = readdirSync(app, { recursive: true })
    .filter(file => /\.(?:tsx?|json)$/.test(file))
    .map(file => resolve(app, file))
    .filter(file => !scanned.has(file))
    .toSorted()

  assert.deepEqual(omitted, levels)
  assert.match(result.css, /\.sr-only\s*\{/)
})
