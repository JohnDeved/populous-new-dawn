import assert from 'node:assert/strict'
import { test } from 'node:test'
import { unzip } from '../zip.ts'
import type { Pass, Summary } from './meter.ts'
import { compare } from './speedcompare.ts'
import {
  byDrawer,
  clockIsWrong,
  describe,
  fileOf,
  FORMAT,
  limitOf,
  markdown,
  pack,
  type Scene,
  type SpeedResult,
  untimed,
} from './speedreport.ts'
import { chosen, STATIONS } from './stations.ts'

const pass = (name: string, card: number): Pass => ({ name, card, share: 1, processor: 0.1 })

function scene({ card = 4, work = 1, middle = 8.3, glow = 0.5, noise = 0.02 } = {}): Scene {
  const passes = [
    pass('world 900x489', card - glow),
    pass('film: glow 450x245', glow / 2),
    pass('film: glow 450x245, 2', glow / 2),
  ]
  const live: Summary = {
    pictures: 480,
    perSecond: 1000 / middle,
    middle,
    hundredth: 9,
    worst: 12,
    steady: middle,
    missed: 1,
    work: { name: 'all', average: work, worst: 3 },
    sections: [{ name: '- sorted', average: work / 2, worst: 1 }],
    card: { name: 'card', average: 2 * card, worst: 9 },
  }
  return {
    name: 'HD day',
    about: 'the usual view',
    mission: 10,
    look: '2D-HD',
    hour: 9,
    settings: '2D-HD high',
    resolution: '100 %',
    dressing: 900,
    loading: 400,
    live,
    passes,
    slowest: [{ at: 1, gap: 12, due: 'turn', work: 3, sections: [{ name: '- sorted', time: 1 }] }],
    still: { pictures: 40, work, card, noise, passes, without: [{ name: 'grass', saves: 1 }] },
    calls: 60,
    triangles: 90_000,
    sent: 40_960,
    objects: 131,
    people: 26,
    memory: { card: 68e6 },
    checksum: '0da141a9',
  }
}
const result = (scenes: Scene[], version = 'aaaa'): SpeedResult => ({
  format: FORMAT,
  version,
  date: '2026-12-28T11:18:00.000Z',
  about: 'a browser',
  card: 'a card',
  software: false,
  webgpu: true,
  width: 1800,
  height: 978,
  screen: 120,
  timed: true,
  warnings: [],
  scenes,
  console: [],
})

test('the zip holds the page, the numbers, the pictures of the time and those of the scenes', async () => {
  const given = result([scene()])
  const photo = new Uint8Array([1, 2, 3])
  const file = pack(given, ['scene,at', 'HD day,0'], new Map([[fileOf(given.scenes[0]!), photo]]))
  const files = await unzip(new Uint8Array(await file.arrayBuffer()))
  assert.deepEqual(
    [...files.keys()],
    ['report.md', 'report.json', 'pictures.csv', 'scenes/hd-day.jpg']
  )
  assert.deepEqual(files.get('scenes/hd-day.jpg'), photo)
  assert.deepEqual(JSON.parse(new TextDecoder().decode(files.get('report.json'))), given)
})

test('the page has a line for each scene, the passes together by who draws them, and no holes', () => {
  const page = markdown(result([scene()]))
  assert.match(
    page,
    /\| HD day \| 100 % \| 120\.5 \| 8\.3 \| 9\.0 \| 12\.0 \| 1 \| 1\.00 \| 4\.00 \| 8\.00 \|/
  )
  assert.match(page, /\| film: glow \| 0\.50 \| 0\.50 \|/)
  assert.match(page, /\| grass \| 1\.00 \| 25 % \|/)
  assert.doesNotMatch(page + describe(result([scene()])), /NaN|undefined|Infinity/)
})

test('a browser without a clock of the card leaves no holes either', () => {
  const plain = untimed(scene())
  const { live, passes, slowest, still } = plain
  assert.doesNotMatch(JSON.stringify([live, passes, slowest, still]), /"card":|noise|saves/)
  const given = { ...result([plain]), timed: false }
  assert.doesNotMatch(markdown(given) + describe(given), /NaN|undefined|Infinity/)
})

test('a card that says it worked for longer than there was time has a wrong clock', () => {
  assert.equal(clockIsWrong(scene()), false)
  // Twice as long in the live pictures as in the still one
  assert.equal(clockIsWrong(scene({ card: 4.5 })), false)
  assert.equal(clockIsWrong(scene({ card: 80 })), true)
})

test('what keeps a scene from more pictures', () => {
  assert.equal(limitOf(scene(), 120), 'screen')
  assert.equal(limitOf(scene({ card: 15, middle: 16.6 }), 120), 'card')
  assert.equal(limitOf(scene({ work: 15, middle: 16.6 }), 120), 'processor')
  assert.equal(limitOf(scene({ card: 5, middle: 16.6 }), 120), 'waiting (card)')
})

test('passes of one drawer count together', () => {
  assert.deepEqual(
    [...byDrawer(scene().still.passes)],
    [
      ['world', 3.5],
      ['film: glow', 0.5],
    ]
  )
})

test('two reports: only what has changed by more than the noise shows', () => {
  const [before, after] = [result([scene()]), result([scene({ card: 3.8, glow: 0.3 })], 'bbbb')]
  const text = compare(before, after)
  assert.match(text, /card, still +4\.00 +3\.80 +-5 %/)
  assert.match(text, /card: film: glow +0\.50 +0\.30 +-40 %/)
  assert.doesNotMatch(text, /card: world|cpu: |WARNING/)
  assert.match(compare(before, after, true), /card: world/)
  assert.match(compare(before, { ...after, width: 900 }), /WARNING: another size/)
})

test('the address picks scenes by name or by look, and all have names of their own', () => {
  assert.deepEqual(
    chosen('hd night, Town').map(({ name }) => name),
    ['Town', 'HD night']
  )
  assert.ok(chosen('2D-HD').every(({ look }) => look === '2D-HD'))
  assert.equal(chosen('').length, STATIONS.length)
  assert.equal(new Set(STATIONS.map(fileOf)).size, STATIONS.length)
})
