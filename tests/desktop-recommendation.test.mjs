import test from 'node:test'
import assert from 'node:assert/strict'
import ts from 'typescript'
import { evaluatePage, pageNearby, pageNode, pageSource } from './support/follower-nearby-page.mjs'

const advisory = pageNode(node => ts.isJsxElement(node) &&
  node.openingElement.tagName.getText(pageSource) === 'aside' &&
  node.openingElement.attributes.properties.some(attribute =>
    attribute.name?.getText(pageSource) === 'className' &&
    attribute.initializer?.text === 'desktop-recommendation'))

const screenAdvice = evaluatePage(
  pageNode(node => ts.isVariableDeclaration(node) && node.name.getText(pageSource) === 'screenAdvice')
    .initializer.getText(pageSource), {}
)

function fixture(paused) {
  let world = { paused, inputMask: 0, manaWorld: { gameFlags: 0 }, castingTribes: [{ flags: 0 }] }
  let notice = true
  const scene = { world, cancelNearbyFollowers() {}, setModalSuspended(value) { this.modalSuspended = value } }
  const store = { getWorld: () => world, change: action => action(world) }
  const page = pageNearby(scene, { store })
  const render = (frontendAssets = null) => evaluatePage(advisory.getText(pageSource), {
    store, setDesktopNotice: value => { notice = value },
    AdviceText: 'AdviceText', frontendAssets, screenAdvice,
  })
  const dismiss = () => render().children.find(child => child?.type === 'button').props.onClick()
  return { page, scene, store, render, dismiss, get notice() { return notice }, replace(next) { world = next } }
}

test('screen advice retains its accessible description and uses the prepared in-game font', () => {
  const { render } = fixture(true)
  for (const fonts of [true, false]) {
    const [copy, action] = render({ fonts: !fonts, ingame: { fonts } }).children
    const [description, rows] = copy.children
    const [label] = action.children[0].children
    assert.equal(action.props['aria-describedby'], copy.props.id)
    assert.equal(action.props['aria-label'], 'Continue anyway')
    assert.equal(label.props.text, action.props['aria-label'])
    assert.equal(description.children[0], 'Use a larger screen with a keyboard and mouse.')
    assert.equal(rows.map(row => row.children[0].props.text).join(' '), description.children[0])
    for (const run of [...rows.map(row => row.children[0]), label]) {
      assert.equal(run.type, 'AdviceText')
      assert.equal(run.props.ready, fonts)
    }
  }
})

for (const paused of [false, true]) {
  test(`advisory dismissal and repeated activation preserve the ${paused ? 'paused' : 'running'} world`, () => {
    const ui = fixture(paused), world = ui.store.getWorld(), before = structuredClone(world)
    ui.dismiss(); ui.dismiss()
    assert.equal(ui.notice, false)
    assert.equal(ui.store.getWorld(), world)
    assert.deepEqual(world, before)
  })
  test(`advisory does not release menu/selector suspension or overwrite captured pause=${paused}`, () => {
    const ui = fixture(paused)
    ui.page.openMenu(); ui.page.openSelector()
    const session = ui.page.bindings.menuSession.current
    ui.dismiss(); ui.dismiss()
    assert.equal(ui.store.getWorld().paused, true)
    assert.equal(ui.scene.modalSuspended, true)
    assert.equal(ui.page.bindings.menuSession.current, session)
    assert.equal(session.paused, paused)
    ui.page.closeMenu()
    assert.equal(ui.store.getWorld().paused, paused)
  })
  test(`late advisory activation cannot change a replacement world with paused=${paused}`, () => {
    const ui = fixture(!paused), old = ui.store.getWorld()
    const replacement = { paused, inputMask: 1 }
    ui.replace(replacement)
    ui.dismiss()
    assert.deepEqual(replacement, { paused, inputMask: 1 })
    assert.equal(old.paused, !paused)
  })
}
