import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { promisify } from 'node:util'

const DAY = 24 * 3600_000
/** What it has kept. */
const list = (folder: string) =>
  Object.keys(JSON.parse(readFileSync(join(folder, 'kept.json'), 'utf8')))

test('a release keeps the files of the last ones for two days', async context => {
  const root = mkdtempSync(join(tmpdir(), 'keep-'))
  /** The last release. The server gives it as it is. */
  let site = ''
  const server = createServer(({ url }, response) => {
    const file = join(site, url!)
    if (url === '/assets/lost-1.js' || !existsSync(file)) return response.writeHead(404).end()
    response.end(readFileSync(file))
  }).listen(0)
  context.after(() => {
    server.close()
    rmSync(root, { recursive: true })
  })
  function build(name: string, files: string[]): string {
    const folder = join(root, name)
    mkdirSync(join(folder, 'assets'), { recursive: true })
    for (const file of ['index.html', ...files])
      writeFileSync(join(folder, file), `${file} ${name}`)
    writeFileSync(join(folder, 'release.json'), JSON.stringify({ name, files }))
    return folder
  }
  async function follow(folder: string) {
    const { port } = server.address() as AddressInfo
    const { stdout } = await promisify(execFile)(process.execPath, [
      'tools/keep.ts',
      folder,
      `http://localhost:${port}`,
    ])
    site = folder
    return stdout
  }

  site = build('one', ['assets/index-1.js', 'assets/same.js', 'assets/lost-1.js'])
  // Nothing but our own files, whatever the list says
  const { files } = JSON.parse(readFileSync(join(site, 'release.json'), 'utf8'))
  files.push('index.html', '../index.html', 'assets/../index.html')
  writeFileSync(join(site, 'release.json'), JSON.stringify({ name: 'one', files }))

  const two = build('two', ['assets/index-2.js', 'assets/same.js'])
  const said = await follow(two)
  assert.match(said, /lost-1\.js.*404/)
  assert.deepEqual(list(two), ['assets/index-1.js'])
  assert.equal(readFileSync(join(two, 'assets/index-1.js'), 'utf8'), 'assets/index-1.js one')
  assert.equal(readFileSync(join(two, 'assets/same.js'), 'utf8'), 'assets/same.js two')
  assert.equal(readFileSync(join(two, 'index.html'), 'utf8'), 'index.html two')

  // The first one is too old by now
  writeFileSync(
    join(two, 'kept.json'),
    JSON.stringify({ 'assets/index-1.js': Date.now() - 2 * DAY })
  )
  const three = build('three', ['assets/index-3.js'])
  await follow(three)
  assert.deepEqual(list(three).toSorted(), ['assets/index-2.js', 'assets/same.js'])

  // Back to the files of an old one
  const four = build('four', ['assets/index-2.js'])
  await follow(four)
  assert.deepEqual(list(four).toSorted(), ['assets/index-3.js', 'assets/same.js'])
  const kept = JSON.parse(readFileSync(join(four, 'kept.json'), 'utf8'))
  assert.ok(kept['assets/same.js'] < kept['assets/index-3.js'], 'it has been old for longer')
})
