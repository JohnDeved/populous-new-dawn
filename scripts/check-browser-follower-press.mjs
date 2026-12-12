// Trusted physical press through a public world transition (#60). Never
// click an opening message with the mouse while the press is outstanding.
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { bindGame, openGame, settleOpeningMessages } from './browser-game.mjs'

async function activate(page, name, backwards = false) {
  const button = page.getByRole('button', { name, exact: true })
  await button.waitFor({ state: 'visible' })
  for (let n = 0; n < 40; n++) {
    if (await button.evaluate(b => b === document.activeElement)) {
      await page.keyboard.press('Enter')
      return
    }
    await page.keyboard.press(backwards ? 'Shift+Tab' : 'Tab')
  }
  throw Error('Unable to tab to ' + name)
}

async function settle(page) {
  await bindGame(page)
  for (let i = 0; i < 8; i++) {
    await page.waitForFunction(
      () => {
        const s = window.testScene,
          w = s.world
        return (
          s.messageModal || (!w.inputMask && !w.messages.slots.some(m => m && m.flags & 0x20002))
        )
      },
      undefined,
      { timeout: 45000 }
    )
    if (!(await page.evaluate(() => window.testScene.messageModal))) return
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => !window.testScene.messageModal)
  }
  throw Error('Opening messages did not settle')
}

async function observe(target) {
  await target.evaluate(button => {
    const scene = window.testScene,
      store = window.testStore,
      events = []
    window.pressObservation = () => ({
      selected: [...store.getWorld().selected],
      turn: store.getWorld().turn,
      retained: button.isConnected,
      disposed: scene.disposed,
      replaced: window.testSceneRef.current !== scene && store.getWorld() !== scene.world,
      owned: window.testSceneRef.current?.world === store.getWorld(),
      loading: !!document.querySelector('.loading-world'),
      events,
    })
    for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'click']) {
      window.addEventListener(
        type,
        event => {
          events.push({
            type,
            trusted: event.isTrusted,
            primary: event.button === 0,
            ctrl: event.ctrlKey,
            target: event.target.closest('button')?.getAttribute('aria-label'),
            same: button.contains(event.target),
            loading: !!document.querySelector('.loading-world'),
            disposed: scene.disposed,
            replacement: window.testSceneRef.current !== scene && store.getWorld() !== scene.world,
            owned: window.testSceneRef.current?.world === store.getWorld(),
          })
        },
        true
      )
    }
  })
}

async function run(browser, load, during) {
  const { page, errors } = await openGame(browser, 2)
  const button = name => page.getByRole('button', { name, exact: true })
  const name = during ? 'Select follower' : 'Select brave'
  const target = button(name)
  const read = () => page.evaluate(() => window.pressObservation())
  try {
    await settleOpeningMessages(page)
    if (await button('Resume game').isVisible()) await button('Resume game').click()
    await page.keyboard.press('Escape')
    if (load) {
      await button('Menu').click()
      await button('Save Game').click()
      await button('Save checkpoint').click()
      await page.waitForFunction(() => window.testStore.hasCheckpoint())
      await button('Back').click()
      await button('Continue Game').click()
      await page.getByRole('dialog', { name: 'Game menu' }).waitFor({ state: 'hidden' })
    }
    await observe(target)
    const point = await target.boundingBox()
    await page.mouse.move(point.x + point.width / 2, point.y + point.height / 2)
    await page.keyboard.down('Control')
    await page.mouse.down()
    await page.keyboard.up('Control')
    const held = await read()
    assert.deepEqual(held.selected, [])
    await activate(page, 'Menu', true)
    const actions = load ? ['Load Game', 'Load checkpoint'] : ['Restart Level', 'Yes']
    for (const action of actions) await activate(page, action)
    if (!during) await settle(page)
    const before = await read()
    await page.keyboard.down('Control')
    await page.mouse.up()
    await page.keyboard.up('Control')
    const after = await read()
    console.log(JSON.stringify({ name, load, during, before: before.selected, after }))
    assert.equal(before.loading, during)
    assert.ok(after.retained && after.disposed && after.replaced)
    assert.deepEqual(after.selected, before.selected)
    const pointer = after.events.filter(e => e.type.startsWith('pointer'))
    assert.deepEqual(
      pointer.map(e => e.type),
      ['pointerdown', 'pointerup']
    )
    assert.ok(after.events.every(e => e.trusted))
    assert.ok(pointer.every(e => e.ctrl && e.primary))
    const [down, up] = pointer
    assert.ok(down.same && down.owned && !down.disposed && !down.loading)
    assert.equal(up.loading, during)
    assert.ok(up.disposed && up.replacement)
    if (!during) assert.ok(up.same && up.owned)
    assert.deepEqual(
      after.events.filter(e => e.type === 'click' && e.target !== name).map(e => e.target),
      ['Menu', ...actions]
    )
    if (during) await settle(page)
    const ready = await read()
    assert.ok(ready.owned && !ready.loading && ready.retained)
    assert.deepEqual(ready.selected, after.selected)
    assert.equal(ready.selected.length, load ? 0 : 1)
    await target.click({ modifiers: ['Control'] })
    const fresh = await read()
    assert.equal(fresh.selected.filter(id => !ready.selected.includes(id)).length, 5)
    // A press dragged to the other class must not add anything on release.
    const other = button(during ? 'Select brave' : 'Select follower')
    await page.keyboard.down('Control')
    await target.hover()
    await page.mouse.down()
    await other.hover()
    await page.mouse.up()
    await page.keyboard.up('Control')
    assert.deepEqual((await read()).selected, fresh.selected)
    await page.keyboard.press('Escape')
    await target.click()
    assert.equal((await read()).selected.length, 1)
    assert.deepEqual(errors, [])
    console.log(JSON.stringify({ name, load, during, fresh: fresh.selected }))
  } finally {
    await page.context().close()
  }
}
const browser = await chromium.launch()
try {
  for (const load of [false, true])
    for (const during of [false, true]) await run(browser, load, during)
} finally {
  await browser.close()
}
