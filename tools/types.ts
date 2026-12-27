/**
 * Writes game/names.ts: the names of original/names.json as types, so that a wrong name in
 * our code or in a mod is an error in the editor. `pnpm run check` and `pnpm run dev` call it.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

interface Item {
  name?: string
  type?: string
  purpose?: string
  params?: string[]
}
interface Names {
  structs: Record<string, { fields: [offset: string, type: string, name: string, note?: string][] }>
  globals: Record<string, Item>
  functions: Record<string, Item>
}

const here = (path: string) => new URL(`../${path}`, import.meta.url)
const { structs, globals, functions } = JSON.parse(
  readFileSync(here('original/names.json'), 'utf8')
) as Names

/** A C file holds one function and is named like it, a C++ file holds several. */
const converted = new Set(
  readdirSync(here('original'), { recursive: true, encoding: 'utf8' })
    .filter(path => !path.startsWith('out'))
    .flatMap(path => {
      if (path.endsWith('.c')) return path.split('/').at(-1)!.slice(0, -2)
      if (!path.endsWith('.cpp')) return []
      const text = readFileSync(here(`original/${path}`), 'utf8')
      return [...text.matchAll(/^GAME_FUNCTION .*?(\w+)\(/gm)].map(match => match[1]!)
    })
)
const known = Object.values(functions).filter(({ name }) => name && converted.has(name))

const comment = (text?: string) => (text ? `  /** ${text.replaceAll('*/', '* /')} */\n` : '')
const key = (name: string) => (/^[a-z_$][\w$]*$/i.test(name) ? name : JSON.stringify(name))
/** `person * target` as a field of a call: the record, or a number. */
const parameter = (text: string) => {
  const [, type, name] = text.match(/^(.*?)(?: \*)* (\w+)$/) ?? []
  if (!name || name.startsWith('param_')) return ''
  const record = text.includes('* ') && Object.hasOwn(structs, type!)
  return ` ${name}: ${record ? `Records['${type}']` : 'number'};`
}

const lines = [
  '// Made by tools/types.ts from original/names.json. Do not edit.',
  '',
  '/** Numbers are read and written in place. Arrays, texts and inner records give their address. */',
  'export interface Records {',
  ...Object.entries(structs).map(
    ([record, { fields }]) =>
      `  ${key(record)}: {\n    readonly address: number\n${fields
        .map(([, , name, note]) => `${comment(note)}  ${key(name)}: number\n`)
        .join('')}  }`
  ),
  '}',
  'export type RecordName = keyof Records',
  '',
  'export interface Globals {',
  '  readonly address: number',
  ...Object.values(globals)
    .filter(({ name }) => name)
    .map(({ name, type, purpose }) => {
      const about = [type, purpose].filter(Boolean).join(': ')
      return `${comment(about)}  ${key(name!)}: number`
    }),
  '}',
  "export type GlobalName = Exclude<keyof Globals, 'address'>",
  '',
  '/** The functions of the rules, with the parameters whose names are known. */',
  'export interface Functions {',
  ...known.map(
    ({ name, params = [], purpose }) =>
      `${comment(purpose)}  ${name}: {${params.map(parameter).join('')} }`
  ),
  // Converted functions without a name in names.json
  ...[...converted]
    .filter(name => name !== 'runtime' && !known.some(other => other.name === name))
    .map(name => `  ${name}: {}`),
  '}',
  'export type FunctionName = keyof Functions',
  '',
]
writeFileSync(here('game/names.ts'), lines.join('\n'))
