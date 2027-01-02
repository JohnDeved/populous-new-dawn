import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'
import { test } from 'node:test'

/** The parts of the app never import each other. What they share is in these files. */
const SHARED = [
  'app/parts.ts',
  'app/screen.ts',
  'app/frame.ts',
  'app/full-screen.ts',
  'app/front.ts',
  'app/mouse-keys.ts',
  'app/late.ts',
  'app/zip.ts',
]
/** Files that put the parts together. */
const TOP = ['app/main.tsx', 'app/notes.ts', 'app/parts.ts', 'app/imports.test.ts']
/** And their tests. */
const TESTS = [
  'app/careful.test.ts',
  'app/flow.test.ts',
  'app/frame.test.ts',
  'app/settings.test.ts',
  'app/own-settings.test.ts',
  'app/zip.test.ts',
]
/** Packages and who may use them. */
const PACKAGES: Record<string, string[]> = {
  react: ['app/windows/', 'app/developer/scenes.tsx'],
  three: ['app/picture/'],
}

const part = (path: string) => path.split('/').slice(0, 2).join('/')

test('parts import only bridge/, what is shared, and themselves', () => {
  const files = ['app', 'bridge'].flatMap(folder =>
    readdirSync(folder, { recursive: true, encoding: 'utf8' })
      .filter(name => /\.tsx?$/.test(name))
      .map(name => `${folder}/${name}`)
  )
  const wrong: string[] = []
  for (const file of files) {
    if (TOP.includes(file) || TESTS.includes(file)) continue
    const imports = readFileSync(file, 'utf8').matchAll(
      /^(?:import|export) (?:.*? from )?'(.+?)'/gms
    )
    for (const [, wanted] of imports) {
      const inside = wanted!.startsWith('.')
      const target = inside ? normalize(join(dirname(file), wanted!)) : wanted!
      const allowed = inside
        ? target.startsWith('bridge/') ||
          (file.startsWith('app/') && (SHARED.includes(target) || part(target) === part(file)))
        : target.startsWith('node:') ||
          (PACKAGES[target.split('/')[0]!.replace('react-dom', 'react')] ?? []).some(folder =>
            file.startsWith(folder)
          )
      if (!allowed) wrong.push(`${file} imports ${wanted}`)
    }
  }
  assert.deepEqual(wrong, [])
})
