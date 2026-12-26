// Reads what original/build.py has built, for tests and tools that run in Node.
import { existsSync, readFileSync } from 'node:fs'
import type { Program } from './game.ts'

const built = (name: string) => new URL(`../original/out/wasm/${name}`, import.meta.url)

/** False until `python original/build.py wasm` has run. */
export const isBuilt = () => existsSync(built('rules.wasm'))

export const readProgram = (): Program => ({
  module: new WebAssembly.Module(readFileSync(built('rules.wasm'))),
  description: JSON.parse(readFileSync(built('rules.json'), 'utf8')),
})

const pack = (name: string) => new URL(`../packs/${name}`, import.meta.url)

/** False until `node tools/pack.ts` has run. */
export const isPacked = () => existsSync(pack('index.json'))

export const readPack = (name: string) => readFileSync(pack(name))
