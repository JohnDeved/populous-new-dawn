import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import {
  selectorArt,
  selectorTitle,
  selectorTooltip,
  selectorWorld,
} from '../app/world-selector-art.ts'
import { campaignMissions, selectorWorlds } from '../app/world-selector-data.ts'

const read = path => JSON.parse(readFileSync(path, 'utf8'))
const sha = path => createHash('sha256').update(readFileSync(path)).digest('hex')
const manifestPath = 'app/original-world-selector.json'
const sourcesPath = 'decomp/research/world-selector-manifest/sources.json'
const root = 'public/original/world-selector/native/'
const manifest = read(manifestPath)
const provenance = read(root + 'provenance.json')
const text = read('public/original/world-selector/text/provenance.json')

test('all-world selector art keeps its recorded sources, bytes and dimensions', () => {
  const { inputs } = read(sourcesPath)
  assert.equal(manifest.sourceManifestSha256, sha(sourcesPath))
  assert.equal(provenance.sourceManifestSha256, sha(manifestPath))
  assert.deepEqual(provenance.inputs, inputs)
  assert.deepEqual(manifest.decoderFunctionsSha256, text.decoderFunctionsSha256)
  for (const [url, asset] of Object.entries(provenance.assets)) {
    const png = readFileSync(`public${url}`)
    assert.equal(sha(`public${url}`), asset.outputSha256, url)
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [asset.width, asset.height], url)
  }
  for (const name of readdirSync(root).filter(name => name.endsWith('.png')))
    assert.ok(`/original/world-selector/native/${name}` in provenance.assets, name)
})

test('every world uses its original body, panel socket, title and palette art', () => {
  const rows = read('decomp/research/world-selector-panel/panel-data.json').raw_rows
  assert.deepEqual(
    manifest.worlds.map(world => world.mission),
    campaignMissions
  )
  for (const mission of campaignMissions) {
    const { body, panel, title } = selectorWorld(mission)
    const art = selectorArt(mission)
    const [kind, x, y] = rows[mission - 1]
    assert.deepEqual(
      body,
      selectorWorlds.find(world => world.mission === mission)
    )
    assert.deepEqual(panel.localXY, [x - 1 - Number(kind === 2), y - 1 - Number(kind === 2)])
    assert.equal(panel.availableFrame, [5, 3, 1][kind])
    for (const frame of [panel.availableFrame, panel.completedFrame]) {
      const { width, height } = provenance.assets[art.panel[frame]]
      assert.deepEqual([width, height], [panel.width, panel.height])
    }
    const { src } = selectorTitle(mission)
    assert.equal(provenance.assets[src].rgbaSha256, title.rgbaSha256)
    for (const id of ['978', '979', '980']) {
      const { file, width, height } = selectorTooltip(mission, id)
      const asset = provenance.assets[file]
      assert.deepEqual([asset.width, asset.height], [width, height])
    }
  }
  assert.equal(selectorWorld(25).body.index, 0, 'the last world is the sun')
  assert.throws(() => selectorWorld(26), RangeError)
})

test('selector importers reject missing or changed inputs and never replace different output', () => {
  const result = spawnSync('python3', ['-B', '-'], {
    encoding: 'utf8',
    input: `
import importlib.util
from pathlib import Path
import tempfile
def load(name):
    spec = importlib.util.spec_from_file_location(name, f'scripts/import-world-selector-{name}.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module
def rejects(error, call, *args):
    try:
        call(*args)
    except error:
        return
    raise AssertionError('Invalid import accepted')
manifest, art = load('manifest'), load('art')
with tempfile.TemporaryDirectory() as directory:
    root = Path(directory)
    rejects(FileNotFoundError, manifest.read_inputs, root, root / 'd3dpoptb.exe', root)
    (root / 'd3dpoptb.exe').write_bytes(b'wrong source')
    rejects(ValueError, manifest.read_inputs, root, root / 'd3dpoptb.exe', root)
    (root / 'b.png').write_bytes(b'preserve')
    rejects(ValueError, art.write_outputs, {'a.png': b'new', 'b.png': b'different'}, root)
    assert not (root / 'a.png').exists()
    assert (root / 'b.png').read_bytes() == b'preserve'
`,
  })
  assert.equal(result.status, 0, result.stderr)
})
