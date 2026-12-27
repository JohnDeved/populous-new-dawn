import { readdirSync, readFileSync } from 'node:fs'

/** GAME names another folder, for demo.py. */
const FOLDER = process.env.GAME ?? '.tools/game'
/** The names on the disc mix upper and lower case. */
const names = new Map(
  readdirSync(FOLDER, { recursive: true, encoding: 'utf8' }).map(name => [name.toLowerCase(), name])
)
const contents = new Map<string, Uint8Array>()

/** A file of the original game, by its lower case name such as `data/hfx0-0.dat`. */
export function readGameFile(path: string): Uint8Array | undefined {
  const name = names.get(path)
  if (name && !contents.has(path)) contents.set(path, readFileSync(`${FOLDER}/${name}`))
  return contents.get(path)
}
