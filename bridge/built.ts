// Reads what engine/build.py has built, for tests and tools that run in Node.
import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import type { Program } from './game.ts'

const built = (name: string) => new URL(`../engine/out/wasm/${name}`, import.meta.url)

/** False until `python engine/build.py wasm` has run. */
export const isBuilt = () => existsSync(built('engine.wasm'))

export const readProgram = (): Program => ({
  module: new WebAssembly.Module(readFileSync(built('engine.wasm'))),
  description: JSON.parse(readFileSync(built('engine.json'), 'utf8')),
})

const pack = (name: string) => new URL(`../packs/${name}`, import.meta.url)

/** False until `node tools/pack.ts` has run. */
export const isPacked = () => existsSync(pack('index.json'))

/**
 * What changes the game: the engine, this folder and the files of the game. Players of a match need the same, but
 * not the same page, which changes many times a day.
 */
export const gameVersion = () =>
  execSync('git rev-parse HEAD:engine HEAD:bridge HEAD:tools/files.json || echo unknown', {
    cwd: import.meta.dirname,
    encoding: 'utf8',
  }).replace(/(.{1,8}).*\n/g, '$1')

export const readPack = (name: string) => readFileSync(pack(name))
