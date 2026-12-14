import { openCampaignFromMainMenu } from './browser-new-game.mjs'
import assert from 'node:assert/strict'
import { expect } from '@playwright/test'
import { resolve } from 'node:path'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

// Shared with the existing hosted Tutorial path after it opens a fresh campaign.
// Use real key defaults, without injecting progress or launching a world.
export async function checkSelectorKeyboardFocus({ page, output }) {
  const viewport = page.viewportSize()
  const select = mission => page.getByRole('button', {name: `Panel Mission ${mission}`, exact: true})
  const launch = page.getByRole('button', {name: 'Start Mission 1', exact: true})
  const checks = []
  try {
    for (const size of [{width: 640, height: 480}, {width: 1920, height: 1080}]) {
      await page.setViewportSize(size)
      for (const activation of ['Enter', 'Space']) {
        await select(2).click()
        assert.equal(await page.getByRole('button', {name: 'Start Mission 2', exact: true}).isDisabled(), true)
        await page.keyboard.press('ArrowRight')
        await launch.waitFor()
        assert.equal(await select(1).evaluate(button => button === document.activeElement), true)
        await page.keyboard.press(activation)
        assert.equal(await select(1).getAttribute('aria-pressed'), 'true')
        assert.equal(await launch.isEnabled(), true)
        assert.equal(await page.locator('.world-viewport canvas').count(), 0, 'inspection cannot launch a world')
        checks.push({...size, activation, selected: 1, focused: 1})
      }
      await page.screenshot({path: resolve(output, `selector-keyboard-${size.width}x${size.height}.png`)})
      for (const activation of ['Enter', 'Space']) {
        const controls = page.getByRole('button', {name: 'Browser controls', exact: true})
        await controls.click()
        await page.getByRole('button', {name: 'All missions', exact: true}).focus()
        await page.keyboard.press(activation)
        const heading = page.getByRole('heading', {name: 'Choose any playable mission', exact: true})
        assert.equal(await heading.evaluate(element => element === document.activeElement), true)
        await page.keyboard.down(activation)
        await page.keyboard.down(activation)
        await page.keyboard.up(activation)
        assert.equal(await page.locator('.world-viewport canvas').count(), 0, 'held activation cannot launch a direct mission')
        await page.keyboard.press('Tab')
        const firstMission = page.getByRole('button', {name: /^Mission \d+(, completed)?$/}).first()
        assert.equal(await firstMission.evaluate(element => element === document.activeElement), true)
        await page.screenshot({path: resolve(output, `selector-direct-focus-${activation}-${size.width}x${size.height}.png`)})
        checks.push({...size, activation, directHeadingFocus: true, directTabFocus: true, noLaunch: true})
        await controls.click()
        await page.getByRole('button', {name: 'Campaign worlds', exact: true}).click()
        assert.equal(await select(1).getAttribute('aria-pressed'), 'true')
        assert.equal(await select(1).evaluate(button => button === document.activeElement), true)
        // The campaign subtree is already mounted: autoFocus cannot recover a
        // removed compatibility switch on this same-view route.
        await select(2).click()
        await controls.click()
        await page.getByRole('button', {name: 'Campaign worlds', exact: true}).focus()
        await page.keyboard.press(activation)
        assert.equal(await select(2).evaluate(button => button === document.activeElement), true)
        await page.keyboard.press(activation)
        assert.equal(await select(2).getAttribute('aria-pressed'), 'true')
        assert.equal(await page.getByRole('button', {name: 'Start Mission 2', exact: true}).isDisabled(), true)
        assert.equal(await page.locator('.world-viewport canvas').count(), 0, 'same-view activation cannot launch a world')
        const screenshot = `selector-campaign-return-${activation}-${size.width}x${size.height}.png`
        await page.screenshot({path: resolve(output, screenshot)})
        assert.equal(await select(2).evaluate(button => button === document.activeElement), true, 'capture preserves restored focus')
        checks.push({...size, activation, campaignSameViewFocus: 2, lockedInspection: true, noLaunch: true, screenshot})
        await page.keyboard.press('ArrowRight')
        assert.equal(await select(1).evaluate(button => button === document.activeElement), true)
      }
    }
    return checks
  } finally { await page.setViewportSize(viewport) }
}

async function checkBadge(label) {
  const badge = label.locator('xpath=preceding-sibling::*[1]')
  assert.equal(await badge.isVisible(), true)
  const box = await badge.boundingBox()
  assert.deepEqual([box.width, box.height], [10, 12])
  assert.match(
    await badge.evaluate(node => getComputedStyle(node).backgroundImage),
    /\/panel\/1-6\.png/
  )
}

// Scenario for scripts/local-render/harness.mjs. Campaign actions deliberately
// do not use the direct-access openMission helper.
export default async function checkWorldSelector({ page, context, url, root, output, receipt }) {
  const select=mission=>page.getByRole('button',{name:new RegExp(`^Panel Mission ${mission}(, completed)?$`)})
  const showControls=async()=>{const b=page.getByRole('button',{name:'Browser controls',exact:true});if(await b.count() && await b.getAttribute('aria-expanded')==='false')await b.click()}
  const dialog = page.getByRole('dialog', { name: 'Start game', exact: true })
  await openCampaignFromMainMenu(page)
  await dialog.waitFor({ state: 'visible' })
  await page.setViewportSize({width:640,height:480})
  const panel=page.getByLabel('Campaign status panel', {exact:true})
  await panel.locator('img').first().waitFor()
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('[aria-label="Campaign status panel"] img')).every(img=>img.complete&&img.naturalWidth>0))
  const geometry=await panel.boundingBox()
  assert.ok(Math.abs(geometry.x-1)<.02&&Math.abs(geometry.y-419)<.02&&Math.abs(geometry.width-638)<.02)
  const glyph=await page.getByRole('button',{name:'Panel Mission 1',exact:true}).locator('img').boundingBox()
  assert.ok(Math.abs(glyph.x-34)<.02&&Math.abs(glyph.y-445)<.02, JSON.stringify({glyph,geometry,style:await page.getByRole('button',{name:'Panel Mission 1',exact:true}).evaluate(b=>({box:b.getBoundingClientRect().toJSON(),css:getComputedStyle(b).cssText,markup:b.outerHTML}))}))
  assert.equal(await page.getByRole('button',{name:'Panel Mission 2',exact:true}).locator('img').count(),0)
  await page.screenshot({path:resolve(output,'fresh-640x480.png')})
  const panelOne=page.getByRole('button',{name:'Panel Mission 1',exact:true})
  await panelOne.hover();await panelOne.focus()
  assert.equal(await panelOne.evaluate(b=>getComputedStyle(b).backgroundColor),'rgba(0, 0, 0, 0)')
  await page.screenshot({path:resolve(output,'glyph-hover-focus-640x480.png')})
  const launch=page.getByRole('button',{name:'Start Mission 1',exact:true})
  await launch.hover();await launch.focus()
  assert.equal(await launch.evaluate(b=>getComputedStyle(b).backgroundColor),'rgba(0, 0, 0, 0)')
  assert.equal(await launch.locator('img').evaluate(img=>getComputedStyle(img).opacity),'1')
  await page.screenshot({path:resolve(output,'launch-hover-focus-640x480.png')})
  for(let i=0;i<3;i++) {
    await page.keyboard.press('Escape')
    await page.getByRole('dialog',{name:'Main menu',exact:true}).waitFor()
    await openCampaignFromMainMenu(page)
  }
  await select(2).click()
  assert.equal(await page.getByRole('button', { name: 'Start Mission 2', exact: true }).isDisabled(), true)
  await page.screenshot({path:resolve(output,'locked-mission2.png')})
  await checkSelectorKeyboardFocus({ page, output })
  await page.screenshot({ path: resolve(output, 'fresh-campaign.png') })

  for (const viewport of [{width:640,height:480},{width:1024,height:768},{width:390,height:844},{width:1920,height:1080},{width:3440,height:1440}]) {
    await page.setViewportSize(viewport)
    await select(1).click()
    const bounds = await page.getByRole('button', { name: 'Start Mission 1', exact: true }).boundingBox()
    assert.ok(bounds && bounds.width >= 44 && bounds.height >= 44)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
    assert.equal(overflow,false)
    await page.screenshot({path:resolve(output,`fresh-${viewport.width}x${viewport.height}.png`)})
  }
  await page.setViewportSize({width:800,height:600})
  const { showAllMissions } = await import(pathToFileURL(resolve(root,'scripts/browser-game.mjs')).href)
  await showAllMissions(page)
  assert.equal(await page.getByRole('button',{name:/^Mission \d+(, completed)?$/}).count(),23)
  await page.screenshot({path:resolve(output,'all-missions.png')})
  await showControls()
  await page.getByRole('button', { name: 'Campaign worlds', exact: true }).click()
  // A persisted completion fixture isolates restore/selector integration.
  // It is not a claim of naturally winning these missions in this check.
  await page.evaluate(async()=> {
    const database=await new Promise((res,rej)=>{const request=indexedDB.open('populous-new-dawn',1);request.onsuccess=()=>res(request.result);request.onerror=()=>rej(request.error)})
    await new Promise((res,rej)=>{const tx=database.transaction('checkpoints','readwrite');tx.objectStore('checkpoints').put({version:1,completed:[1,2]},'profile');tx.oncomplete=res;tx.onerror=()=>rej(tx.error)})
    database.close()
  })
  await page.goto(url,{waitUntil:'networkidle'})
  await openCampaignFromMainMenu(page)
  await page.getByRole('button',{name:'Start Mission 3',exact:true}).waitFor({state:'visible'})
  assert.equal(await page.getByRole('button',{name:'Start Mission 3',exact:true}).isEnabled(),true)
  await select(3).focus()
  await page.keyboard.press('ArrowLeft')
  await page.getByRole('button',{name:'Replay Mission 2',exact:true}).waitFor()
  assert.equal(await select(2).evaluate(button => button === document.activeElement), true)
  await page.keyboard.press('Enter')
  assert.equal(await select(2).getAttribute('aria-pressed'), 'true')
  await page.keyboard.press('ArrowRight')
  await page.getByRole('button',{name:'Start Mission 3',exact:true}).waitFor()
  assert.equal(await select(3).evaluate(button => button === document.activeElement), true)
  await page.keyboard.press('Space')
  assert.equal(await select(3).getAttribute('aria-pressed'), 'true')
  await page.getByRole('button',{name:'Start Mission 3',exact:true}).focus()
  await page.keyboard.press('ArrowRight')
  const replayOne = page.getByRole('button',{name:'Replay Mission 1',exact:true})
  await replayOne.waitFor()
  assert.equal(await replayOne.evaluate(button => button === document.activeElement), true)
  await select(1).click()
  await page.getByRole('button',{name:'Replay Mission 1',exact:true}).waitFor({state:'visible'})
  await page.screenshot({path:resolve(output,'restored-progress.png')})
  await page.setViewportSize({width:640,height:480})
  await page.getByRole('button',{name:'Panel Mission 2, completed',exact:true}).click()
  await page.getByRole('button',{name:'Replay Mission 2',exact:true}).waitFor()
  assert.ok((await page.getByRole('button',{name:'Panel Mission 1, completed',exact:true}).locator('img').getAttribute('src')).endsWith('2-6.png'))
  await page.screenshot({path:resolve(output,'completed-mission2-640x480.png')})
  await select(3).click()
  await page.screenshot({path:resolve(output,'restored-next-mission3-640x480.png')})
  const cdp=await context.newCDPSession(page)
  await cdp.send('Emulation.setDeviceMetricsOverride',{width:1024,height:768,deviceScaleFactor:2,mobile:false})
  await select(1).click()
  await page.keyboard.press('ArrowRight')
  await page.getByRole('button',{name:'Replay Mission 2',exact:true}).waitFor()
  const shot=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false})
  const png=Buffer.from(shot.data,'base64')
  assert.equal(png.readUInt32BE(16),2048);assert.equal(png.readUInt32BE(20),1536)
  writeFileSync(resolve(output,'selector-dpr2.png'),png)
  // Clearing CDP metrics here reverts to the browser's window despite
  // Playwright still reporting its last 640×480 viewport.
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 640,
    height: 480,
    deviceScaleFactor: 1,
    mobile: false,
  })
  assert.deepEqual(
    await page.evaluate(() => [innerWidth, innerHeight, devicePixelRatio]),
    [640, 480, 1]
  )
  await showAllMissions(page)
  const direct = page.getByRole('region', { name: 'All missions', exact: true })
  const completed = direct.getByRole('button', { name: /^Mission \d+, completed$/ })
  assert.equal(await completed.count(), 2)
  await page.locator('[data-selector-completed="true"]').waitFor()
  const legend = direct.locator('[data-selector-label="Completed"]')
  await legend.waitFor()
  await checkBadge(legend)
  const expected = ['01 : The Journey Begins', '02 : Night Falls', '03 : Crisis of Faith']
  for (const [i, title] of expected.entries()) {
    const name = `Mission ${i + 1}${i < 2 ? ', completed' : ''}`
    const item = direct.getByRole('button', { name, exact: true })
    await expect(item).toHaveAccessibleName(name)
    await expect(item).toHaveAccessibleDescription(title)
    assert.equal(
      await item.evaluate(
        button => document.getElementById(button.getAttribute('aria-describedby'))?.textContent
      ),
      title
    )
    const label = item.locator('[data-selector-label]')
    assert.equal(await label.getAttribute('data-selector-label'), title)
    if (i < 2) await checkBadge(label.locator('..'))
    else assert.equal(await label.locator('..').locator('xpath=preceding-sibling::*').count(), 0)
  }
  await page.screenshot({ path: resolve(output, 'direct-completed-640x480.png') })
  await page.getByRole('button', { name: 'Browser controls', exact: true }).click()
  await page.locator('[data-selector-label="Mission 2, completed"]').waitFor()
  await cdp.send('Emulation.clearDeviceMetricsOverride')
  await cdp.detach()
  assert.deepEqual(receipt.errors, [])
  return {
    renderer: 'Chromium frontend compositor; no battlefield scene initialized',
    geometry,
    checks: [
      'source strip/glyph geometry at640x480',
      'repeated startup Escape and reopen',
      'panel glyph pointer selection',
      'DPR2 keyboard and rendered capture',
      'fresh locked/unlocked state',
      'left/right selection with synchronized focus and Enter/Space activation',
      'Start keeps focus across arrow wrapping',
      'responsive overflow',
      'all23 missions retained',
      'persisted completion restoration and replay',
      'direct mission titles, completed marks and accessible descriptions',
    ],
    limits: [
      'Completion profile fixture; not natural campaign victory',
      'Native strip and source-derived shared GPU scene; browser adaptation, not original GPU pixel parity',
    ],
  }
}
