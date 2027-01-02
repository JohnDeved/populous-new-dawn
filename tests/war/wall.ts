/**
 * Loads a mind, if its file keeps to its side: it imports mind.ts and nothing else, and has no word that leads out of
 * it. What it then gets are copies (eyes.ts) and the deeds of a hand, without the hand (`onlyMe`). So it can neither
 * look into the game nor change it.
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Champion } from './mind.ts'

const FORBIDDEN =
  /\b(import\s*\(|import\s*\.|require|process|globalThis|global|window|self|eval|Function|constructor|prototype|__proto__|Reflect|Proxy|Date|performance|crypto|console|fetch|setTimeout|setInterval|queueMicrotask|Atomics|SharedArrayBuffer|WebAssembly|Error|Math\s*\.\s*random|(?:Object|Math|Array|JSON)\s*(?:\.\s*\w+\s*)?=[^=>])/
/** What everybody uses is not his to change, under another name either. */
const CHANGES =
  /\bObject\s*\.\s*(?!keys\b|values\b|entries\b|fromEntries\b)\w*|\b(?:Object|Math|Array|JSON)\b(?!\s*[.(<])|[\w)\]]\[\s*['"`]|\\[ux]/
/** Something that would live on from one match to the next. */
const LIVES_ON = /^(?:export\s+)?(?:(?:let|var)\b|const\b[^=\n]*=\s*(?:new\b|\[\s*\]|\{\s*\}))/m
/** The one file that a mind may import. */
const MIND = fileURLToPath(new URL('mind.ts', import.meta.url))

export interface Loaded extends Champion {
  name: string
  file: string
  /** The first letters of the hash of its code, whatever its comments and spaces are. */
  hash: string
}

const bare = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/.*/g, ' ')

/** What is wrong with it. `folder`: where it lies. */
export function check(source: string, folder: string): string | undefined {
  // A text with these signs could hide something behind what looks like a comment
  if (/(['"`])(?:(?!\1).)*(?:\/\/|\/\*)(?:(?!\1).)*\1/.test(source))
    return 'a comment sign in a text'
  const code = bare(source)
  for (const [, from] of code.matchAll(/\bfrom\s*['"]([^'"]*)['"]/g))
    if (resolve(folder, from!) !== MIND) return `an import of ${from}`
  if (/\bimport\s*['"]/.test(code)) return 'an import'
  const word = code.match(FORBIDDEN) ?? code.match(CHANGES)
  if (word) return `the word "${word[0].trim()}"`
  if (LIVES_ON.test(code)) return 'a variable outside of the mind'
  return undefined
}

/** `side`: both players of a match get their own, also if it is the same file. */
export async function load(path: string, side = 0): Promise<Loaded> {
  const file = resolve(path)
  const source = readFileSync(file, 'utf8')
  const wrong = check(source, dirname(file))
  if (wrong) throw new Error(`${basename(file)} has ${wrong}, and a mind may not have that`)
  const hash = createHash('sha256')
    .update(bare(source).replace(/\s+/g, ''))
    .digest('hex')
    .slice(0, 10)
  const { numbers, mind } = (await import(`${pathToFileURL(file)}?${hash}-${side}`)) as Champion
  return { numbers, mind, file, hash, name: basename(file, '.ts') }
}
