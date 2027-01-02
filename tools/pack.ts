/**
 * Packs the files of the original game for the browser.
 *
 *     node tools/pack.ts [GAME_FOLDER] [PACK_FOLDER]      default: .tools/game packs
 *
 * Each file must have the hash given in files.json. A pack is a few files one after the other,
 * gzipped. Its name holds a hash of its content, so browsers may keep it for good. index.json
 * says where each file lies, and which packs a mission needs. The effects and the drones come apart,
 * one file for each sample such as `sound/effects/46`, so that nobody loads the sounds of another
 * land, and no pack is too large for a host. The films are no packs, but come in a few files that are
 * played while they load. The icon of the program lies beside them.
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
import { TABLES } from '../bridge/boot.ts'
import { writeImage } from '../bridge/image.ts'
import type { PackIndex } from '../app/files/files.ts'
import wantedFiles from './files.json' with { type: 'json' }
import { cutFilm } from './films.ts'
import { iconsOf } from './icons.ts'

const PROGRAM = 'd3dpoptb.exe'
const PROGRAM_HASH = '3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f'
/** Sections of the program that hold tables and texts. */
const SECTIONS = ['.rdata', '.data']
/** Two tables between the program's code, and the end of each: for isqrt and calc_angle. */
const LOOSE_TABLES = [
  [0x586034, 0x586074],
  [0x5861b4, 0x5863c0],
] as const

/** The table of cues in the program: rows, bytes of a row, and where its first sample, their number and their file are. */
const CUES = { address: 0x5acf60, rows: 229, size: 12, count: 5, bank: 11 }
/** Packs of ambience by cue: in every land, in the world view, and in the lands g, m and u. The rest is `effects`. */
const AMBIENCE: Record<string, number[]> = {
  ambience: [0x1c, 0x1d, 0x1e, 0x1f, 0x20, 0x50],
  space: [0x21, 0x54],
  'ambience g': [0xd5],
  'ambience m': [0xc2],
  'ambience u': [0xc6, 0xc7, 0xc8, 0xc9, 0xca],
}

/** The levels of the original for several players, and what their pictures need. All others are in `levels`. */
const MAPS = 'maps'
/**
 * A land for the small pictures of the maps: its palette, and the colour of flat ground at each height. That is one
 * column of `bigf0`, which has 256 in a row. The whole land would be a hundred times as large.
 */
const [ROW, PLAIN] = [256, 64]
/**
 * Folders of the expansion and of the demo. The numbers of their levels are free in `levels`, where the program looks. The
 * expansion's other files there are not: 16 of them have the name of another one of the base game.
 */
const OTHERS = /^(levluw\/(?=levl)|demo\/)/

const hash = (content: Uint8Array) => createHash('sha256').update(content).digest('hex')
/** The name of a file that never changes. */
const nameOf = (name: string, content: Uint8Array, kind: string) =>
  `${name.replaceAll(' ', '-')}.${hash(content).slice(0, 12)}.${kind}`

type Contents = [name: string, content: Buffer][]

/** The sections of the program: where they are in memory and in the file. */
function sectionsOf(program: Buffer) {
  const header = program.readUInt32LE(60)
  const base = program.readUInt32LE(header + 52)
  const first = header + 24 + program.readUInt16LE(header + 20)
  return Array.from({ length: program.readUInt16LE(header + 6) }, (_, i) => {
    const at = first + 40 * i
    return {
      name: program.toString('latin1', at, at + 8).replace(/\0+$/, ''),
      address: base + program.readUInt32LE(at + 12),
      size: program.readUInt32LE(at + 16),
      place: program.readUInt32LE(at + 20),
    }
  })
}

/** A piece of the program's memory. */
function piece(program: Buffer, start: number, end: number): Buffer {
  const { address, place } = sectionsOf(program).findLast(section => section.address <= start)!
  return program.subarray(place + start - address, place + end - address)
}

/** The tables of the program with their addresses. Nothing of its code. */
function tables(program: Buffer): Uint8Array {
  const parts = [
    ...sectionsOf(program)
      .filter(({ name }) => SECTIONS.includes(name))
      .map(({ address, size }) => [address, address + size] as const),
    ...LOOSE_TABLES,
  ]
  const image = parts.map(([start, end]) => ({
    address: start,
    content: piece(program, start, end),
  }))
  return writeImage({ image, milliseconds: 0 })
}

/** The pack of each sample of the effects that is not in `effects`. */
function ambience(program: Buffer): Map<number, string> {
  const { address, rows, size, count, bank } = CUES
  const cues = piece(program, address, address + rows * size)
  const packs = new Map<number, string>()
  for (const [pack, numbers] of Object.entries(AMBIENCE)) {
    for (const cue of numbers.map(number => cues.subarray(number * size, (number + 1) * size))) {
      if (cue[bank]) throw new Error('An ambient sound from another file')
      for (let i = 0; i < cue[count]!; i++) packs.set(cue.readInt16LE() + i, pack)
    }
  }
  return packs
}

/** A file of sounds as one file for each sample. */
function* samples(folder: string, bank: Buffer): Generator<Contents[number]> {
  // They count from 1. Each has 40 bytes of its own before the sound
  for (let sample = 1; sample <= bank.readUInt32LE(); sample++) {
    const at = bank.readUInt32LE(4 * sample)
    yield [`${folder}/${sample}`, bank.subarray(at, at + 40 + bank.readUInt32LE(at + 4))]
  }
}

/** The landscape of a recorded demo, a byte of `game_state`. */
const DEMO_LAND = 0xd1958

/** The character of a landscape in its file names. */
const bank = (number: number) => number.toString(36)

function main(folder = '.tools/game', target = 'packs') {
  if (!existsSync(folder)) throw new Error(`No game in ${folder}, see tests/original/get_game.py`)
  const names = new Map(
    readdirSync(folder, { recursive: true, encoding: 'utf8' }).map(name => [
      name.toLowerCase().replaceAll('\\', '/'),
      name,
    ])
  )
  const read = (name: string, wanted: string) => {
    const path = names.get(name)
    if (!path)
      throw new Error(
        `${name} is not in ${folder}. Delete the folder, and fetch it again with tests/original/get_game.py`
      )
    const content = readFileSync(join(folder, path))
    if (hash(content) !== wanted) throw new Error(`${name} is not the file of the original game`)
    return content
  }

  const program = read(PROGRAM, PROGRAM_HASH)
  const packs = new Map<string, Contents>()
  const films = new Map<string, Buffer[]>()
  const add = (pack: string, one: Contents[number]) => {
    if (!packs.has(pack)) packs.set(pack, [])
    packs.get(pack)!.push(one)
  }
  const ambient = ambience(program)
  for (const [pack, wanted] of Object.entries<Record<string, string>>(wantedFiles)) {
    for (const [name, sum] of Object.entries(wanted)) {
      const content = read(name, sum)
      if (pack === 'effects') {
        let sample = 0
        for (const one of samples('sound/effects', content)) add(ambient.get(++sample) ?? pack, one)
      } else if (pack === 'drones') {
        let sample = 0
        for (const one of samples('sound/drones', content)) add(`drone ${++sample}`, one)
      } else if (pack === 'films') films.set(name.match(/(\w+)\.tgq$/)![1]!, cutFilm(content))
      else add(pack, [name.replace(OTHERS, 'levels/'), content])
    }
  }
  const all = new Map([...packs.values()].flat())
  for (const [name, palette] of all) {
    const land = name.match(/^data\/pal0-(\w)\.dat$/)?.[1]
    const heights = all.get(`data/bigf0-${land}.dat`)
    // Not that of the world view
    if (!heights) continue
    const plain = heights.filter((_, i) => i % ROW === PLAIN)
    add(MAPS, [`ground ${land}`, Buffer.concat([palette, plain])])
  }
  add('core', [TABLES, Buffer.from(tables(program))])

  mkdirSync(target, { recursive: true })
  const index: PackIndex = { packs: {}, missions: {}, demos: {}, sounds: {}, films: {} }
  const write = (file: string, content: () => Uint8Array) => {
    if (existsSync(join(target, file))) return
    // Under its name only when complete: a name that exists is never written again
    writeFileSync(join(target, 'new'), content())
    renameSync(join(target, 'new'), join(target, file))
  }
  for (const [pack, contents] of packs) {
    const whole = Buffer.concat(contents.map(([, content]) => content))
    // Some hosts unpack what ends in .gz themselves
    const file = nameOf(pack, whole, 'pack')
    write(file, () => gzipSync(whole))
    index.packs[pack] = { file, files: {} }
    let at = 0
    for (const [name, { length }] of contents) {
      index.packs[pack].files[name] = [at, length]
      at += length
      const land = name.match(/^data\/pal0-(\w)\.dat$/)?.[1]
      if (land)
        index.sounds[land] = [
          'effects',
          'fights',
          'ambience',
          'space',
          ...(packs.has(`ambience ${land}`) ? [`ambience ${land}`] : []),
        ]
      const demo = name.match(/rd(\d+)gm\.dat$/)?.[1]
      if (demo) index.demos[Number(demo)] = [pack, `land ${bank(whole[at - length + DEMO_LAND]!)}`]
      const mission = name.match(/levl2(\d+)\.hdr$/)?.[1]
      if (!mission) continue
      const header = whole.subarray(at - length, at)
      index.missions[Number(mission)] = [
        // One header lies in `core`, because the program starts with it
        pack === 'core' ? 'levels' : pack,
        `land ${bank(header[0x60]!)}`,
        // Most have the models that are in `core`
        ...(packs.has(`models ${header[0x61]}`) ? [`models ${header[0x61]}`] : []),
      ]
    }
  }
  for (const [film, files] of films) {
    index.films[film] = files.map((content, i) => {
      const file = nameOf(`${film}-${i + 1}`, content, 'film')
      write(file, () => content)
      return file
    })
  }
  writeFileSync(join(target, 'index.json'), JSON.stringify(index))
  const { address, place, size } = sectionsOf(program).find(({ name }) => name === '.rsrc')!
  const base = program.readUInt32LE(program.readUInt32LE(60) + 52)
  const icons = Object.entries(iconsOf(program.subarray(place, place + size), address - base))
  for (const [name, content] of icons) writeFileSync(join(target, name), content)
  const kept = new Set([
    'index.json',
    ...icons.map(([name]) => name),
    ...Object.values(index.packs).map(({ file }) => file),
    ...Object.values(index.films).flat(),
  ])
  for (const old of readdirSync(target)) if (!kept.has(old)) rmSync(join(target, old))
}

main(...process.argv.slice(2))
