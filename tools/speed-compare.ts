/**
 * Puts two reports of the speed test side by side, such as before and after a change.
 *
 *     node tools/speed-compare.ts before.zip after.zip [--all]
 *
 * Both have to come from the same machine, browser and window. It shows what has changed by more than the noise
 * of both measurements, `--all` shows everything. Milliseconds, and less is better.
 */
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { compare } from '../app/developer/speedcompare.ts'
import { FORMAT, type SpeedResult } from '../app/developer/speedreport.ts'
import { isZip, unzip } from '../app/zip.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { all: { type: 'boolean', default: false } },
})
const [before, after] = positionals
if (!before || !after) throw new Error('Two reports are needed: before.zip after.zip')

/** A zip file, or the `report.json` that lies in it. */
async function read(path: string): Promise<SpeedResult> {
  const content = new Uint8Array(readFileSync(path))
  const report = isZip(content) ? (await unzip(content)).get('report.json') : content
  if (!report) throw new Error(`${path} has no report.json`)
  const result = JSON.parse(new TextDecoder().decode(report)) as SpeedResult
  if (result.format !== FORMAT) throw new Error(`${path} comes from another version of the test`)
  return result
}

console.log(compare(await read(before), await read(after), values.all))
