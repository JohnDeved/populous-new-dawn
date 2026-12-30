import { readdirSync } from 'node:fs'
import { matchesGlob } from 'node:path'

/** Scenes of a folder that have a file with this ending, chosen by patterns such as 'spell-*'. */
export function scenesIn(folder: string, ending: string, patterns: string[]): string[] {
  const all = readdirSync(folder)
    .filter(file => file.endsWith(ending))
    .map(file => file.slice(0, -ending.length))
    .toSorted()
  if (!patterns.length) return all
  for (const pattern of patterns) {
    if (!all.some(name => matchesGlob(name, pattern)))
      throw new Error(`no scene ${pattern} in ${folder}`)
  }
  return all.filter(name => patterns.some(pattern => matchesGlob(name, pattern)))
}
