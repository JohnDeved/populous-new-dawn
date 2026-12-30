/**
 * Our half of tests/original/films.py: writes the wanted pictures and pieces of sound of a film.
 *
 *     node tests/original/films.ts FILM '[[pictures], [pieces of sound]]'
 */
import { readFileSync, writeSync } from 'node:fs'
import { readSound, samplesOf } from '../../app/interface/film/adpcm.ts'
import { Tqi } from '../../app/interface/film/tqi.ts'

const [path, wanted] = process.argv.slice(2) as [string, string]
const [pictures, sounds] = JSON.parse(wanted) as [number[], number[]]
const film = readFileSync(path)
const found: Record<string, Uint8Array[]> = { pIQT: [], SCDl: [] }
for (let at = 0; at < film.length;) {
  const length = film.readUInt32LE(at + 4)
  found[film.toString('latin1', at, at + 4)]?.push(film.subarray(at + 8, at + length))
  at += length
}

function write(content: Uint8Array) {
  for (let at = 0; at < content.length;) at += writeSync(1, content, at)
}

const tqi = new Tqi()
for (const i of pictures) write(tqi.decode(found.pIQT![i]!).pixels as unknown as Uint8Array)
for (const i of sounds) {
  const { buffer, byteOffset, length } = found.SCDl![i]!
  const file = new DataView(buffer, byteOffset, length)
  const count = samplesOf(file)
  const sides = [new Float32Array(count), new Float32Array(count)]
  readSound(file, sides, 0)
  const samples = Int16Array.from({ length: 2 * count }, (_, k) => 32768 * sides[k & 1]![k >> 1]!)
  write(new Uint8Array(samples.buffer))
}
