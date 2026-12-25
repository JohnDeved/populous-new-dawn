/**
 * Packs the files of the original game for the browser.
 *
 *     node tools/pack.ts [GAME_FOLDER] [PACK_FOLDER]      default: .tools/game packs
 *
 * Each file must have the hash given in files.json. A pack is a few files one after the other,
 * gzipped. Its name holds a hash of its content, so browsers may keep it for good. index.json
 * says where each file lies, and which packs a mission needs.
 */
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { TABLES } from '../game/boot.ts'
import { writeImage } from '../game/image.ts'
import type { PackIndex } from '../app/files/files.ts'
import wantedFiles from './files.json' with { type: 'json' }

const PROGRAM = 'd3dpoptb.exe'
const PROGRAM_HASH = '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
/** Sections of the program that hold tables and texts. */
const SECTIONS = ['.rdata', '.data']
/** Two tables between the program's code, and the end of each: for isqrt and calc_angle. */
const LOOSE_TABLES = [
  [0x586034, 0x586074],
  [0x5861b4, 0x5863c0],
] as const

/** The second bank of models. The other one is in `core`. */
const OWN_MODELS = 6

const hash = (content: Uint8Array) => createHash('sha256').update(content).digest('hex')

/** The tables of the program with their addresses. Nothing of its code. */
function tables(program: Buffer): Uint8Array {
  const header = program.readUInt32LE(60)
  const base = program.readUInt32LE(header + 52)
  const first = header + 24 + program.readUInt16LE(header + 20)
  const sections = Array.from({ length: program.readUInt16LE(header + 6) }, (_, i) => {
    const at = first + 40 * i
    return {
      name: program.toString('latin1', at, at + 8).replace(/\0+$/, ''),
      address: base + program.readUInt32LE(at + 12),
      size: program.readUInt32LE(at + 16),
      place: program.readUInt32LE(at + 20),
    }
  })
  const image = sections
    .filter(({ name }) => SECTIONS.includes(name))
    .map(({ address, size, place }) => ({
      address,
      content: program.subarray(place, place + size),
    }))
  for (const [start, end] of LOOSE_TABLES) {
    const { address, place } = sections.findLast(section => section.address <= start)!
    const content = program.subarray(place + start - address, place + end - address)
    image.push({ address: start, content })
  }
  return writeImage({ image, milliseconds: 0 })
}

/** The character of a landscape in its file names. */
const bank = (number: number) => number.toString(36)

function main(folder = '.tools/game', target = 'packs') {
  if (!existsSync(folder)) throw new Error(`No game in ${folder}, see judge/get_game.py`)
  const names = new Map(
    readdirSync(folder, { recursive: true, encoding: 'utf8' }).map(name => [
      name.toLowerCase().replaceAll('\\', '/'),
      name,
    ])
  )
  const read = (name: string, wanted: string) => {
    const content = readFileSync(join(folder, names.get(name) ?? name))
    if (hash(content) !== wanted) throw new Error(`${name} is not the file of the original game`)
    return content
  }

  mkdirSync(target, { recursive: true })
  const index: PackIndex = { packs: {}, missions: {} }
  for (const [pack, wanted] of Object.entries<Record<string, string>>(wantedFiles)) {
    const contents = Object.entries(wanted).map(([name, sum]) => [name, read(name, sum)] as const)
    if (pack === 'core') contents.push([TABLES, Buffer.from(tables(read(PROGRAM, PROGRAM_HASH)))])
    const whole = Buffer.concat(contents.map(([, content]) => content))
    const file = `${pack.replaceAll(' ', '-')}.${hash(whole).slice(0, 12)}.gz`
    if (!existsSync(join(target, file))) {
      // Under its name only when complete: a name that exists is never written again
      writeFileSync(join(target, 'new'), gzipSync(whole))
      renameSync(join(target, 'new'), join(target, file))
    }
    index.packs[pack] = { file, files: {} }
    let at = 0
    for (const [name, { length }] of contents) {
      index.packs[pack].files[name] = [at, length]
      at += length
      const mission = name.match(/levl2(\d+)\.hdr$/)?.[1]
      if (!mission) continue
      const header = whole.subarray(at - length, at)
      const packs = ['levels', `land ${bank(header[0x60]!)}`]
      if (header[0x61] === OWN_MODELS) packs.push(`models ${OWN_MODELS}`)
      index.missions[Number(mission)] = packs
    }
  }
  writeFileSync(join(target, 'index.json'), JSON.stringify(index))
  const kept = new Set(['index.json', ...Object.values(index.packs).map(({ file }) => file)])
  for (const old of readdirSync(target)) if (!kept.has(old)) rmSync(join(target, old))
}

main(...process.argv.slice(2))
