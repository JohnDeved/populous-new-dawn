// CPU witness for the Home handlers and logical button on a fresh Mission 12.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { createGameStore } from '../../../app/game-store.ts'
import { resetGuardPostChain } from '../../../app/model.ts'
import {
  evaluatePage, pageNode, pageSource,
} from '../../../tests/support/follower-nearby-page.mjs'

const tabHandler = pageNode(node =>
  ts.isJsxAttribute(node) && node.name.getText(pageSource) === 'onClick' &&
  node.initializer?.getText(pageSource).includes('setTab(t)'))
const buttonElement = pageNode(node =>
  ts.isJsxElement(node) && node.openingElement.attributes.properties.some(attribute =>
    attribute.name?.getText(pageSource) === 'key' && attribute.initializer?.text === 'guardPost'))
const metadata = pageNode(node => ts.isVariableDeclaration(node) &&
  node.name.getText(pageSource) === 'GUARD_POST')
const GUARD_POST = evaluatePage(metadata.initializer.getText(pageSource), {})

const source = readFileSync(new URL('../../../app/building-icon.tsx', import.meta.url), 'utf8')
const sourceFile = ts.createSourceFile('building-icon.tsx', source, ts.ScriptTarget.Latest, true)
const iconComponent = sourceFile.statements.find(node =>
  ts.isFunctionDeclaration(node) && node.name?.text === 'GuardPostIcon')
const guardPost = JSON.parse(readFileSync(new URL('../../../app/original-guard-post.json', import.meta.url)))
const GuardPostIcon = evaluatePage(iconComponent.getText(sourceFile).replace('export ', ''), { guardPost })
const icon = GuardPostIcon().props.style
assert.deepEqual([guardPost.icon.id, icon.width, icon.height, icon.backgroundImage],
  [1036, 35, 43, "var(--building-press, url('/original/guard-post-icon.png'))"])

for (const shiftKey of [false, true]) {
  const store = createGameStore()
  store.startMission(12)
  const world = store.getWorld()
  assert.equal(world.outcome.level, 12)
  let tab = 'spells'
  const setHover = () => {}
  evaluatePage(tabHandler.initializer.expression.getText(pageSource), {
    t: 'buildings', setTab: next => { tab = next }, store, setHover,
  })()
  assert.equal(tab, 'buildings')
  assert.equal(world.mode, null)
  const button = evaluatePage(buttonElement.getText(pageSource), {
    world, store, GUARD_POST, GuardPostIcon, resetGuardPostChain, setHover,
    // This witness exercises primary clicks. Secondary input has its own live route.
    buildingFocusEvents: { onPointerDown: () => assert.fail('Unexpected focus press') },
  })
  assert.equal(button.props.disabled, false)
  assert.equal(button.props['aria-label'], 'Guard Post, no wood')
  assert.equal(button.children[0].type, GuardPostIcon)
  button.props.onClick({ shiftKey })
  if (!shiftKey) assert.equal(world.mode, 'guardPost')
  console.log(JSON.stringify({ mission: world.outcome.level, tab, enabled: !button.props.disabled,
    shiftKey, selected: world.mode, icon: guardPost.icon.id, width: icon.width, height: icon.height }))
}
