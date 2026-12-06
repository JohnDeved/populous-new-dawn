// Set POPULOUS_URL to the running local app, e.g. http://127.0.0.1:3000.
// Optional: POPULOUS_BROWSER points to an absolute, sandbox-capable Chrome executable.
import { chromium } from '@playwright/test'
import { browserConfiguration } from './tutorial-browser/browser-config.mjs'
import assert from 'node:assert/strict'
const url = new URL(process.env.POPULOUS_URL ?? 'http://127.0.0.1:3000')
assert(['127.0.0.1','localhost','[::1]'].includes(url.hostname))
const browser = await chromium.launch(browserConfiguration(process.env.POPULOUS_BROWSER).launch)
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 800 } })
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  const button = name => page.getByRole('button', { name, exact: true })
  await page.goto(url.href)
  await button('Skip logo').click({timeout:5000}).catch(()=>{})
  for (const name of ['New Game','No','Browser controls','All missions','Mission 1','Dismiss campaign message'])
    await button(name).click()
  const intro = page.getByRole('button', { name: /^Skip introduction/ })
  await intro.waitFor({state:'visible', timeout:20000})
  await intro.click()
  await intro.waitFor({state:'detached'})
  const dock = page.locator('.command-dock')
  const snapshot = () => dock.evaluate(el => {
    const s = getComputedStyle(el), r = el.getBoundingClientRect()
    return { background:s.backgroundImage,width:s.width,height:s.height,rect:[r.width,r.height] }
  })
  const before = await snapshot()
  // The public tab can be visible before the campaign releases its input mask.
  let attempts = 0
  for (; attempts < 12; attempts++) {
    await button('followers').click()
    if (await page.locator('.followers-dock').waitFor({timeout:1500}).then(()=>true,()=>false)) break
  }
  assert(attempts < 12, 'Followers tab was never accepted by the campaign')
  const after = await snapshot()
  assert.match(before.background, /\/hud-commands\.png/)
  assert.match(after.background, /\/follower-task-panel\.png/)
  assert.deepEqual([after.width,after.height],['100px','277px'])
  assert.deepEqual(after.rect,[150,415.5])
  await dock.evaluate(async e => {
    const image = new Image()
    image.src = JSON.parse(getComputedStyle(e).backgroundImage.slice(4,-1))
    await image.decode()
    if (!image.complete || !image.naturalWidth) throw new Error('Followers asset not decoded')
  })
  if (process.env.POPULOUS_SCREENSHOT) await dock.screenshot({path:process.env.POPULOUS_SCREENSHOT})
  await button('spells').click()
  await page.locator('.followers-dock').waitFor({state:'detached'})
  const back = await snapshot()
  assert.deepEqual(before,back)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({before,after,back,errors,clicksToOpen:attempts+1}))
} finally { await browser.close() }
