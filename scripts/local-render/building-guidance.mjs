import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  bindGame,
  showAllMissions,
  settleOpeningMessages,
  collapseCampaignMessages,
} from '../browser-game.mjs'

// 0044a2f0 via check-native-tooltip-layout.py --hud-buildings, 1024×768.
const references = [
  [
    'Hut: {}select. |}zoom to Huts.',
    158,
    38,
    '8bbfbcc52064cfda3dee6a5809ad70fdbf92df5b8da26f65d9d0789d812efd53',
  ],
  [
    'Guard Tower: {}select. |}zoom to Guard Towers.',
    252,
    38,
    'f8a475959c71ffe9738c3571838af6bcdf052a35343f3f3a3f73489617bef990',
  ],
  [
    'Warrior Training Hut: {}select. |}zoom to Warrior Training Huts.',
    323,
    38,
    '9bd38c7c490270708e2f17ed45fadc0cc4eb9cfec8bd19fd240d756776a6d296',
  ],
  [
    'Temple: {}select. |}zoom to Temples.',
    188,
    38,
    '91f0734742788cf6adb8217c17d970c57e387a57c2ffcc5ddbd86ed48f6ad6e2',
  ],
  [
    'Spy Training Hut: {}select. |}zoom to Spy Training Huts.',
    279,
    38,
    '17b6534bc5d402e0f61efcc40b1d07841fca31f2a3b5cc046af49e57891dcb27',
  ],
  [
    'Firewarrior Training Hut: {}select. |}zoom to Firewarrior Training Huts.',
    353,
    38,
    'ceaa337b58288ac6de6a180875d989ca59175709da99b413aa8ccdbef24bc3f9',
  ],
  [
    'Boat House: {}select. |}zoom to Boat Houses.',
    235,
    38,
    '1c02723dd0f022959788b0162b88ba4f658212fe96c96e24c7d9b106abd8bc75',
  ],
  [
    'Balloon Hut: {}select. |}zoom to Balloon Huts.',
    244,
    38,
    'e08e74aaa03dfde08745d0381b58dfbc8de18f0d97024979435f025423bd478b',
  ],
  [
    'Guard Post: {}select. |}zoom to Guard Posts.',
    236,
    38,
    '90d284aef67ae0294a0ca12cdbf92a4002118619c3f5940040a44c4729f0d4ba',
  ],
]

async function checkHelp(page, cards, output, rows) {
  for (const [index, [text, width, height, hash]] of references.entries()) {
    const card = cards.nth(index)
    assert(await card.isEnabled())
    assert.equal(await card.getAttribute('title'), null)
    await card.hover()
    await page.waitForFunction(expected => {
      const s = globalThis.testScene
      return (
        s.tooltipController.output?.kind === 'hud' &&
        !s.tooltipElement.hidden &&
        s.tooltip.text === expected
      )
    }, text)
    const sample = await card.evaluate(async el => {
      const s = globalThis.testScene,
        canvas = s.tooltipCanvas,
        box = canvas.getBoundingClientRect()
      const bytes = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
      return {
        label: el.getAttribute('aria-label'),
        help: document.getElementById(el.getAttribute('aria-describedby'))?.textContent,
        spoken: s.tooltipElement.getAttribute('aria-label'),
        pointer: s.tooltipController.output.pointer,
        rect: [box.x, box.y, box.width, box.height],
        pixels: Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b =>
          b.toString(16).padStart(2, '0')
        ).join(''),
      }
    })
    rows.push(sample)
    writeFileSync(join(output, 'help.json'), JSON.stringify(rows, null, 2))
    await page.screenshot({ path: join(output, `help-${index}.png`) })
    assert(sample.label.startsWith(`${text.split(':')[0]},`))
    assert.match(sample.help, /Right-click to focus/)
    if (index !== 8) assert.match(sample.help, /Space rotates the plan/)
    assert.equal(sample.spoken, text.replace('{}', 'Left-click ').replace('|}', 'Right-click '))
    const x = Math.trunc(sample.pointer.clientX) + 8 - (width >> 1)
    const y = Math.trunc(sample.pointer.clientY) + 20
    assert.deepEqual(sample.rect, [
      Math.max(0, Math.min(x, 1024 - width)),
      Math.min(y, 768 - height),
      width,
      height,
    ])
    assert.equal(sample.pixels, hash)
    await page.mouse.move(640, 280)
    await page.waitForFunction(() => globalThis.testScene.tooltipElement.hidden)
  }
}

function towers({ camera, targets }) {
  const distance = ({ x, y }) =>
    Math.floor(Math.hypot(((x - camera.x) << 16) >> 16, ((y - camera.y) << 16) >> 16))
  return targets.filter(b => b.kind === 'tower').toSorted((a, b) => distance(a) - distance(b))
}

async function checkFocus(page, cards, output, rows) {
  const observe = () =>
    page.evaluate(() => {
      const s = globalThis.testScene,
        w = s.world
      return {
        level: w.outcome.level,
        turn: w.turn,
        camera: { ...s.cameraPosition },
        mask: w.inputMask,
        motion: s.cameraMotion.active,
        mode: w.mode,
        chain: w.guardPostChain,
        panels: [...s.objectPanels.buildingRecords.keys()],
        targets: w.buildings
          .filter(b => b.team === 'blue' && b.hp > 0 && !b.preparation)
          .map(b => ({
            id: b.id,
            kind: b.kind,
            x: Math.round((b.x + 8) * 256) & 65535,
            y: Math.round((-b.z - 8) * 256) & 65535,
          })),
      }
    })
  const turns = async n => {
    const t = await page.evaluate(() => globalThis.testScene.world.turn)
    await page.waitForFunction(end => globalThis.testScene.world.turn >= end, t + n)
  }
  await page.waitForFunction(
    () =>
      !globalThis.testScene.cameraMotion.active &&
      !globalThis.testScene.world.paused &&
      !globalThis.testScene.world.inputMask
  )
  const initial = await observe()
  assert.equal(initial.level, 5)
  async function check(i, target) {
    const card = cards.nth(i)
    assert(await card.isEnabled())
    await card.hover()
    const before = await observe()
    const label = await card.getAttribute('aria-label')
    const expected = { x: target.x, y: target.y, angle: before.camera.angle }
    await page.mouse.down({ button: 'right' })
    try {
      await turns(17)
      const held = await observe()
      rows.push({ label, expected, before, held })
      writeFileSync(join(output, 'right.json'), JSON.stringify(rows, null, 2))
      await page.screenshot({ path: join(output, `${rows.length}.png`) })
      assert.equal(before.mask, 0)
      assert.equal(held.motion, 0)
      assert.deepEqual(held.camera, expected, label)
      if (i === 2 || i === 3) assert(held.panels.includes(target.id), label)
    } finally {
      await page.mouse.up({ button: 'right' })
    }
    await turns(4)
    const after = await observe()
    rows.at(-1).after = after
    writeFileSync(join(output, 'right.json'), JSON.stringify(rows, null, 2))
    assert.deepEqual(after.camera, expected, label)
    assert.deepEqual(after.chain, before.chain)
    assert.equal(after.mode, null)
  }

  const [nearest, next] = towers(initial)
  assert(nearest && next)
  await check(1, nearest)
  await check(
    2,
    initial.targets.find(b => b.kind === 'camp')
  )
  await check(
    3,
    initial.targets.find(b => b.kind === 'temple')
  )
  await check(1, next)
  await check(1, nearest)

  // Keep the document alive. A checkpoint restores the same tower IDs,
  // but the new scene must not inherit the previous scene's cycle cursor.
  const button = name => page.getByRole('button', { name, exact: true })
  await button('Game settings').click()
  await button('Save Game').click()
  await button('Save checkpoint').click()
  await page.getByRole('status').filter({ hasText: 'Checkpoint saved in this browser.' }).waitFor()
  await button('Back').click()
  await button('Load Game').click()
  await button('Load checkpoint').click()
  await page.waitForFunction(() => globalThis.testStore.getWorld() !== globalThis.testScene.world)
  await bindGame(page)
  await settleOpeningMessages(page)
  const resume = button('Resume game')
  if (await resume.isVisible()) await resume.click()
  await button('buildings B').click()
  await page.waitForFunction(
    () => !globalThis.testScene.cameraMotion.active && !globalThis.testScene.world.inputMask
  )
  const restored = await observe()
  assert.equal(restored.level, 5)
  assert.equal(await page.evaluate(() => globalThis.testScene.buildingFocus.tower), undefined)
  const [first, second] = towers(restored)
  assert.deepEqual(
    [first, second].map(b => b.id).toSorted(),
    [nearest, next].map(b => b.id).toSorted()
  )
  await check(1, first)
  await check(1, second)
}

export default async function buildingGuidance({ browser, url, output }) {
  const results = []
  for (const mission of [16, 5]) {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } })
    const page = await ctx.newPage(),
      errors = [],
      rows = []
    page.on('pageerror', e => errors.push(String(e)))
    const button = name => page.getByRole('button', { name, exact: true })
    try {
      await page.goto(url)
      await showAllMissions(page)
      await button(`Mission ${mission}`).focus()
      await page.keyboard.press('Enter')
      await bindGame(page)
      const advisory = page.getByRole('button', { name: /^Continue anyway/ })
      if (await advisory.isVisible()) await advisory.click()
      await page.waitForFunction(
        () =>
          globalThis.testScene.messageModal ||
          !globalThis.testScene.world.inputMask ||
          document.querySelector('.skip-introduction')
      )
      if (await page.evaluate(() => globalThis.testScene.messageModal))
        await collapseCampaignMessages(page)
      await page.evaluate(() => document.querySelector('.skip-introduction')?.click())
      await settleOpeningMessages(page)
      const resume = button('Resume game')
      if (await resume.isVisible()) await resume.click()
      await button('buildings B').click()
      const cards = page.locator('.building-card')
      await button('Guard Post, no wood').waitFor()
      assert.equal(await cards.count(), 9)

      assert.equal(await page.evaluate(() => globalThis.testScene.world.outcome.level), mission)
      if (mission === 16) await checkHelp(page, cards, output, rows)
      else await checkFocus(page, cards, output, rows)
      assert.deepEqual(errors, [])
      results.push([mission, rows.length])
    } finally {
      await ctx.close()
    }
  }
  return results
}
