import type { ModInfo } from '../parts.ts'

/** The connection to the game. It counts up only when mods for the last one do not work any more. */
export const GAME = 1
/** The module of a mod, if mod.json names no other. */
export const MAIN = 'main.js'

const isText = (value: unknown) => typeof value === 'string'
const isList = (value: unknown) => Array.isArray(value) && value.every(isText)
const isTable = (value: unknown) =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every(isText)
/** What mod.json can have besides, and what it has to be. */
const MORE = {
  by: [isText, 'a text'],
  about: [isText, 'a text'],
  main: [isText, 'a text'],
  needs: [isTable, 'names with texts, such as { "boats": "1.2" }'],
  after: [isList, 'a list of texts'],
  missions: [isTable, 'numbers with texts, such as { "200": "The Ring" }'],
  files: [isList, 'a list of texts'],
} as const

/** Checks mod.json. Throws if something of it is missing or wrong. */
export function readInfo(content: unknown): ModInfo {
  const info = content as Partial<ModInfo> | null
  if (!info || typeof info !== 'object') throw new Error('mod.json is no list of names and values')
  for (const name of ['id', 'name', 'version'] as const)
    if (typeof info[name] !== 'string' || !info[name]) throw new Error(`mod.json has no ${name}`)
  if (!/^[a-z0-9-]+$/.test(info.id!))
    throw new Error('In mod.json `id` may only have small letters, digits and -')
  if (typeof info.game !== 'number') throw new Error('mod.json has no `game`, the number is now 1')
  for (const [name, [isRight, what]] of Object.entries(MORE)) {
    const value = info[name as keyof typeof MORE]
    if (value !== undefined && !isRight(value))
      throw new Error(`In mod.json \`${name}\` has to be ${what}`)
  }
  return info as ModInfo
}

/** -1, 0 or 1: numbers with dots between them, as many as they have. */
export function compare(one: string, two: string): number {
  const [a, b] = [one, two].map(version => version.split('.').map(Number)) as [number[], number[]]
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const way = Math.sign((a[i] ?? 0) - (b[i] ?? 0))
    if (way) return way
  }
  return 0
}

/**
 * In which order mods start: by their ids, but each behind those that it needs or wants before it. So the
 * same mods always come in the same order. Those that cannot start are in `problems`, with the reason.
 */
export function order(infos: readonly ModInfo[]) {
  const all = new Map(infos.map(info => [info.id, info]))
  const sorted: ModInfo[] = []
  const problems = new Map<string, string>()
  const open = new Set<string>()

  /** Whether it can start. */
  function visit(info: ModInfo): boolean {
    const { id, needs = {}, after = [] } = info
    if (problems.has(id)) return false
    if (sorted.includes(info)) return true
    open.add(id)
    const problem = missing(info) ?? before(needs)
    if (!problem)
      for (const other of after) {
        const one = all.get(other)
        // In a circle of wishes the first one goes first
        if (one && !open.has(other)) visit(one)
      }
    open.delete(id)
    if (problem) problems.set(id, problem)
    else sorted.push(info)
    return !problem
  }
  function missing({ game }: ModInfo): string | undefined {
    return game === GAME ? undefined : `It is made for connection ${game}, and this one is ${GAME}`
  }
  function before(needs: Record<string, string>): string | undefined {
    for (const [other, version] of Object.entries(needs)) {
      const one = all.get(other)
      if (!one) return `It needs ${other} ${version}, which is not on`
      if (compare(one.version, version) < 0)
        return `It needs ${one.name} ${version}, and this is ${one.version}`
      if (open.has(other)) return `It and ${one.name} need each other`
      if (!visit(one)) return `It needs ${one.name}, which does not start`
    }
    return undefined
  }

  for (const id of [...all.keys()].toSorted()) visit(all.get(id)!)
  return { sorted, problems }
}
