import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { inflateSync } from 'node:zlib'
import {
  campaignPopupLayout,
  fitCampaignPopup,
  popupGlyph,
  popupPanelTile,
  popupTextWidth,
  wrapPopupText,
} from '../app/campaign-popup-layout.ts'
import { messageText } from '../app/messages.ts'
import art from '../app/original-campaign-popup.json' with { type: 'json' }
import result from '../app/original-result-ui.json' with { type: 'json' }
const sha = data => createHash('sha256').update(data).digest('hex')
test('native F00T3 advances, source wrap, quantized panel and both buttons have fixed golden geometry', () => {
  const layout = campaignPopupLayout(messageText(641), 544, 480, 3, ['OK', 'Delete'])
  assert.equal(popupTextWidth('OK', 3), 24)
  assert.equal(popupGlyph('A', 3).h, 19)
  assert.equal(popupGlyph('A', 4).h, 10)
  assert.deepEqual(layout, {
    font: 3,
    lines: [
      'Now we must face the Matak Tribe. I',
      'sense many Warriors ready to stand',
      'against us. In my vision we are aided',
      'by magic from a Stone Head. There',
      'must be a way to reach it...',
    ],
    wrapWidth: 340,
    panelWidth: 400,
    panelHeight: 208,
    x: 72,
    y: 15,
    textX: 30,
    textY: 26,
    lineHeight: 19,
    buttons: [
      { label: 'OK', x: 30, y: 168, width: 64, height: 26, labelX: 20, labelY: 3 },
      { label: 'Delete', x: 277, y: 168, width: 93, height: 26, labelX: 20, labelY: 3 },
    ],
  })
  assert.equal(
    campaignPopupLayout(messageText(641), 544, 480, 3).buttons[0].x,
    30,
    'Single OK is left-aligned, not centered'
  )
})

test('Western wrapper preserves end spaces, punctuation and consumed overflowing glyph', () => {
  assert.deepEqual(wrapPopupText('AB CD ', 1000, 3), ['AB CD '])
  assert.deepEqual(wrapPopupText('AB CD', popupTextWidth('AB ', 3), 3), ['AB', 'CD'])
  assert.deepEqual(wrapPopupText('AB-CD', popupTextWidth('AB-', 3), 3), ['AB-', 'CD'])
  assert.deepEqual(wrapPopupText('ABCDEF', popupTextWidth('AB', 3) + 1, 3), ['ABC', 'DEF'])
  assert.equal(wrapPopupText('a'.repeat(600), 100000, 3)[0].length, 511)
  assert.deepEqual(wrapPopupText('', 340, 3), [])
})

test('consumed native punctuation retains its exact lines and coordinates in an accurately sized DOM text box', () => {
  // Hosted dbb9 M2 at1440x1000: battlefield1240px, preference2,
  // native logical viewport620x500. A consumed period exceeds wrap388.
  const native = campaignPopupLayout(messageText(641), 620, 500, 3, ['OK', 'Delete'])
  assert.deepEqual(native, {
    font: 3,
    lines: [
      'Now we must face the Matak Tribe. I sense',
      'many Warriors ready to stand against us.',
      'In my vision we are aided by magic from',
      'a Stone Head. There must be a way to',
      'reach it...',
    ],
    wrapWidth: 388,
    panelWidth: 448,
    panelHeight: 208,
    x: 86,
    y: 15,
    textX: 30,
    textY: 26,
    lineHeight: 19,
    buttons: [
      { label: 'OK', x: 30, y: 168, width: 64, height: 26, labelX: 20, labelY: 3 },
      { label: 'Delete', x: 325, y: 168, width: 93, height: 26, labelX: 20, labelY: 3 },
    ],
  })
  assert.deepEqual(
    native.lines.map(line => popupTextWidth(line, 3)),
    [385, 391, 371, 347, 84]
  )
  const layout = fitCampaignPopup(messageText(641), 1240, 1000, 1440, 2, ['OK', 'Delete'])
  assert.deepEqual(layout, { ...native, textWidth: 391, scale: 2, x: 172, y: 31 })
  const panelLeft = 200 + layout.x,
    textLeft = panelLeft + layout.textX * layout.scale
  assert.equal(textLeft, 432)
  assert.equal(
    textLeft + layout.wrapWidth * layout.scale,
    1208,
    'Original wrap budget remains unchanged'
  )
  assert.equal(
    textLeft + layout.textWidth * layout.scale,
    1214,
    'DOM extent includes the already drawn final period'
  )
  assert.equal(
    panelLeft + layout.panelWidth * layout.scale,
    1268,
    'No panel enlargement or pixel movement'
  )
  assert.equal(
    popupTextWidth(native.lines[1].slice(0, -1), 3),
    387,
    'The period starts at the original advance'
  )
  assert.ok(
    layout.textX + layout.textWidth < layout.panelWidth,
    'Complete native glyph boxes remain inside panel'
  )
})
test('screen area font switch and browser fit retain all text and reachable native actions', () => {
  assert.equal(fitCampaignPopup('Test', 540, 480, 640).font, 3)
  assert.equal(
    fitCampaignPopup('Test', 828, 360, 900).font,
    3,
    'Font selection uses TOTAL screen area'
  )
  assert.equal(fitCampaignPopup('Test', 800, 300, 900).font, 4)
  assert.equal(
    fitCampaignPopup('Test', 1720, 1080, 1920, 2).scale,
    2,
    'Existing HUD enlargement is preserved'
  )
  assert.equal(
    fitCampaignPopup('Test', 828, 360, 900, 0.72).scale,
    1,
    'No arbitrary font reduction in a fitting compact viewport'
  )
  for (const [w, h, sw, scale] of [
    [544, 480, 640, 1],
    [828, 360, 900, 0.72],
    [1720, 1080, 1920, 2],
    [312, 844, 390, 0.6],
    [400, 260, 480, 1],
  ]) {
    const layout = fitCampaignPopup(messageText(641), w, h, sw, scale, ['OK', 'Delete'])
    assert.ok(layout.x >= 0 && layout.y >= 0)
    assert.ok(layout.x + layout.panelWidth * layout.scale <= w)
    assert.ok(layout.y + layout.panelHeight * layout.scale <= h)
    assert.ok(layout.lines.join(' ').includes('Matak Tribe.'))
    assert.ok(layout.textWidth >= layout.wrapWidth)
    assert.ok(layout.lines.every(line => popupTextWidth(line, layout.font) <= layout.textWidth))
    assert.ok(
      layout.textX + layout.textWidth <= layout.panelWidth,
      'Content extent does not authorize panel escape'
    )
    assert.equal(layout.buttons.length, 2)
  }
})

test('tile atlas pixels match all thirteen independently retained result-panel source frame hashes', () => {
  const png = readFileSync(new URL('../public/original/campaign-popup-tiles.png', import.meta.url))
  assert.equal(sha(png), art.provenance.panelPngSha256)
  let offset = 8,
    width,
    height
  const parts = []
  while (offset < png.length) {
    const length = png.readUInt32BE(offset),
      name = png.toString('ascii', offset + 4, offset + 8),
      data = png.subarray(offset + 8, offset + 8 + length)
    if (name === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
    }
    if (name === 'IDAT') parts.push(data)
    offset += length + 12
  }
  assert.deepEqual([width, height], [208, 16])
  const raw = inflateSync(Buffer.concat(parts)),
    pixels = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y++) {
    assert.equal(raw[y * (width * 4 + 1)], 0)
    raw.copy(pixels, y * width * 4, y * (width * 4 + 1) + 1, (y + 1) * (width * 4 + 1))
  }
  assert.equal(sha(pixels), art.provenance.panelRgbaSha256)
  for (let tile = 1450; tile <= 1462; tile++) {
    const frame = Buffer.alloc(16 * 16 * 4)
    for (let y = 0; y < 16; y++)
      pixels.copy(
        frame,
        y * 64,
        (y * 208 + (tile - 1450) * 16) * 4,
        (y * 208 + (tile - 1450) * 16 + 16) * 4
      )
    assert.equal(sha(frame), result.provenance.panelFrames[tile].rgbaSha256)
    assert.equal(sha(frame), art.rects[tile].rgbaSha256)
  }
  for (const columns of [24, 25]) {
    assert.equal(popupPanelTile(0, 0, columns, 10), 1450)
    assert.equal(popupPanelTile(columns - 1, 9, columns, 10), 1453)
    assert.equal(popupPanelTile(1, 0, columns, 10), 1454)
    assert.equal(popupPanelTile(2, 0, columns, 10), 1455)
    assert.equal(popupPanelTile(0, 1, columns, 10), columns === 24 ? 1458 : 1459)
    assert.equal(popupPanelTile(columns - 1, 1, columns, 10), columns === 24 ? 1460 : 1461)
  }
})
