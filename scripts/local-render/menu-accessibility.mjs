import assert from 'node:assert/strict'
import { join } from 'node:path'
import { expect } from '@playwright/test'

// The visual tooltip is drawn after a dwell. Its owner must already expose the
// same explanation to assistive technology, even when the row has no action.
async function checkDescriptions(cdp, menu) {
  const tips = await menu
    .locator('[data-menu-tooltip], [aria-disabled="true"], [role="note"], input[type="range"]')
    .evaluateAll(elements =>
      elements.map(el => ({
        name: el.getAttribute('aria-label'),
        role: el.getAttribute('role') ?? (el.tagName === 'INPUT' ? 'slider' : 'button'),
        text: el.dataset.menuTooltip,
      }))
    )
  const { nodes } = await cdp.send('Accessibility.getFullAXTree')
  for (const { name, role, text } of tips) {
    const matches = nodes.filter(
      n => !n.ignored && n.name?.value === name && n.role?.value === role
    )
    assert.equal(matches.length, 1, name)
    assert.ok(text, name)
    assert.equal(matches[0].description?.value, text, name)
  }
  return tips.length
}

// The dialog clips at the viewport edge. Account for the scaled menu frame
// when checking outlines, since they are outside the element's bounding box.
async function outlineFits(target) {
  return target.evaluate(el => {
    const rect = el.getBoundingClientRect()
    const style = getComputedStyle(el)
    const width = parseFloat(style.outlineWidth)
    const outset = ((width + parseFloat(style.outlineOffset)) * rect.width) / el.offsetWidth
    return (
      el.matches(':focus-visible') &&
      width > 0 &&
      rect.left >= outset - 0.1 &&
      rect.top >= outset - 0.1 &&
      rect.right + outset <= innerWidth + 0.1 &&
      rect.bottom + outset <= innerHeight + 0.1
    )
  })
}

export default async function ({ page, context, openMission, output, receipt, signal }) {
  const cdp = await context.newCDPSession(page)
  const button = name => page.getByRole('button', { name, exact: true })
  const options = page.locator('[data-original-options]')
  const press = async (key, target) => {
    signal.throwIfAborted()
    await page.keyboard.press(key)
    await expect(target).toBeFocused()
  }
  const shot = name => page.screenshot({ path: join(output, name + '.png') })
  const descriptions = {}
  const outlines = {}
  async function checkOptions(skin) {
    await press('Enter', button('Back'))
    await expect(options).toHaveAttribute('data-skin', skin)
    outlines[skin] = { back: await outlineFits(button('Back')) }
    const category = name => options.getByRole('heading', { name, exact: true })
    const note = name => options.getByRole('note', { name, exact: true })
    descriptions[skin] = { game: await checkDescriptions(cdp, options) }
    await press('Shift+Tab', button('Graphics'))
    await press('Enter', category('Graphics'))
    descriptions[skin].graphics = await checkDescriptions(cdp, options)
    await press('Tab', button('Direct3D Options'))
    await press('Enter', category('Direct3D Options'))
    descriptions[skin].direct3d = await checkDescriptions(cdp, options)
    await press('Shift+Tab', button('Graphics'))
    await press('Shift+Tab', button('Sound'))
    await press('Shift+Tab', button('Game'))
    await press('Shift+Tab', note('Filtering : <Unavailable>'))
    await press('Tab', button('Game'))
    await press('Enter', category('Game'))
    await press('Shift+Tab', button('Browser compatibility and help'))
    const autocast = note('Autocast Spell : <Unavailable>')
    await press('Shift+Tab', autocast)
    await expect(autocast).toHaveAccessibleDescription(
      'This setting is not available in the browser version.'
    )
    await expect(options.locator('[data-menu-tooltip-visible]')).toBeVisible()
    outlines[skin].note = await outlineFits(autocast)
    await shot(skin + '-note')
    await press('Enter', autocast)
    await press('Space', autocast)
    await press('Shift+Tab', options.locator('[data-option-key="staySelected"]'))
    await press('Tab', autocast)
    await press('Tab', button('Browser compatibility and help'))
    await press('Tab', button('Sound'))
    await press('Enter', category('Sound'))
    descriptions[skin].sound = await checkDescriptions(cdp, options)
    await press('Shift+Tab', button('Game'))
    await press('Shift+Tab', note('Sound quality unavailable'))
    await press('Shift+Tab', options.getByRole('slider', { name: 'Music volume' }))
    const master = options.getByRole('slider', { name: 'Master volume' })
    await press('Shift+Tab', master)
    await expect(master).toHaveAccessibleDescription(/^Master volume also affects music\./)
    await press('Escape', button('Options'))
  }

  try {
    await page.setViewportSize({ width: 960, height: 720 })
    const menu = page.getByRole('dialog', { name: 'Main menu', exact: true })
    await press('Home', button('New Game'))
    // Back must re-arm the recommendation for the next New Game visit.
    for (let visit = 0; visit < 2; visit++) {
      await press('Enter', button('Back'))
      await press('Enter', button('New Game'))
    }
    await press('ArrowDown', button('Tutorial'))
    const load = button('Load Game')
    await press('ArrowDown', load)
    await expect(load).toBeDisabled()
    await expect(load).toHaveAccessibleDescription('No usable saved checkpoint')
    descriptions.main = await checkDescriptions(cdp, menu)
    await expect(menu.locator('[data-menu-tooltip-visible]')).toBeVisible()
    await shot('main-load')
    await press('Enter', load)
    await press('ArrowDown', button('Multiplayer'))
    await press('ArrowDown', button('Options'))
    await checkOptions('frontend')

    await openMission(1, { settleMessages: true })
    await button('Game settings').click()
    await press('Home', button('Continue Game'))
    await press('ArrowDown', button('Save Game'))
    await press('ArrowDown', button('Options'))
    await checkOptions('ingame')
    assert.deepEqual(receipt.errors, [])
    // A preference button that loses both attributes won't match the tooltip
    // selector. Check the expected coverage independently in each menu.
    const categories = { game: 5, graphics: 5, direct3d: 2, sound: 3 }
    assert.deepEqual(descriptions, { main: 5, frontend: categories, ingame: categories })
    assert.deepEqual(outlines, {
      frontend: { back: true, note: true },
      ingame: { back: true, note: true },
    })
    return {
      descriptions,
      outlines,
      limits: 'Chromium accessibility tree and keyboard focus, no screen reader speech test.',
    }
  } finally {
    await cdp.detach()
  }
}
