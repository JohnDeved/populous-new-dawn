import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import ts from 'typescript'
import {selectorWorlds,selectorWorldPosition,openingMissionAvailable,openingRecommendedMission} from '../app/world-selector-data.ts'
import * as campaign from '../app/world-selector-data.ts'

test('native selector body hierarchy retains all 25 worlds and first-three moons', () => {
  assert.equal(selectorWorlds.length,25)
  assert.deepEqual(selectorWorlds.map(w=>w.mission).sort((a,b)=>a-b),Array.from({length:25},(_,i)=>i+1))
  for (const [mission,radius] of [[1,150],[2,110],[3,70]]) {
    const body=selectorWorlds.find(w=>w.mission===mission)
    assert.equal(body.parent,20)
    assert.equal(body.orbitRadius,radius)
    assert.equal(body.startAngle,90)
    const position=selectorWorldPosition(body.index)
    assert.ok(Math.abs(position.x)<1e-9)
    assert.equal(position.z,-1400+radius)
  }
  assert.throws(()=>selectorWorldPosition(25),RangeError)
})

test('opening campaign availability reflects completion without hiding replay access', () => {
  assert.deepEqual([1,2,3].map(n=>openingMissionAvailable(n,[])),[true,false,false])
  assert.deepEqual([1,2,3].map(n=>openingMissionAvailable(n,[1])),[true,true,false])
  assert.deepEqual([1,2,3].map(n=>openingMissionAvailable(n,[1,2])),[true,true,true])
  assert.equal(openingMissionAvailable(3,[3]),true)
  assert.equal(openingMissionAvailable(4,[1,2,3]),false)
  assert.equal(openingRecommendedMission([]),1)
  assert.equal(openingRecommendedMission([1]),2)
  assert.equal(openingRecommendedMission([1,2]),3)
  assert.equal(openingRecommendedMission([1,2,3]),3)
})

// Exercise the actual shipped selector's handlers and state. React/DOM focus are
// deterministic boundaries here; rendered keyboard acceptance is separate.
const selectorSource = ts.createSourceFile('world-selector.tsx',
  readFileSync(new URL('../app/world-selector.tsx', import.meta.url), 'utf8'),
  ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
const selectorFunction = selectorSource.statements.find(node =>
  ts.isFunctionDeclaration(node) && node.name?.text === 'WorldSelector')
const selectorCode = ts.transpileModule(selectorFunction.getText(selectorSource).replace(/^export /, ''), {
  compilerOptions: {target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React},
}).outputText
function selectorFixture(completed) {
  const states = [], refs = [], buttons = new Map(), launches = []
  let hook = 0, refHook = 0, active, tree, effects = [], mounted = new Set()
  const root = {
    querySelector(selector) {
      const mission = selector.match(/^\[data-selector-mission="(\d+)"\]$/)?.[1]
      assert.ok(mission, `known panel focus query: ${selector}`)
      return [...buttons.values()].find(button => String(button.props['data-selector-mission']) === mission)
    },
  }
  const container = {current: root}
  const React = {createElement: (type, props, ...children) => ({type, props: props ?? {}, children})}
  const bindings = {
    ...campaign, React, useId: () => 'selector-keyboard',
    useRef(initial) {
      const index = refHook++
      return refs[index] ??= index === 0 ? container : {current: initial}
    },
    useLayoutEffect(effect) {effects.push(effect)},
    useState(initial) {
      const index = hook++
      if (!(index in states)) states[index] = typeof initial === 'function' ? initial() : initial
      return [states[index], value => {states[index] = typeof value === 'function' ? value(states[index]) : value}]
    },
    styles: new Proxy({}, {get: (_, name) => name}),
    SelectorLabel: 'SelectorLabel',
    useSelectorArt: () => ({}),
    titles: {},
    WorldSelectorScene: 'WorldSelectorScene', SelectorTitle: 'SelectorTitle', SelectorTooltip: 'SelectorTooltip',
  }
  const component = Function(...Object.keys(bindings), `${selectorCode}\nreturn WorldSelector`)(...Object.values(bindings))
  function label(node) {
    return node.children
      .map(child => {
        if (typeof child === 'string') return child
        return child?.type === bindings.SelectorLabel ? child.props.text : ''
      })
      .join('')
  }
  let voiceExample
  function visit(node) {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) return node.forEach(visit)
    if (node.type === 'h3' && node.props.ref) {
      const heading = {
        props: node.props,
        name: label(node),
        focus(options) {
          assert.deepEqual(options, { preventScroll: true })
          active = this
        },
      }
      node.props.ref.current = heading
      mounted.add(heading)
    }
    if (node.type === 'p' && label(node).startsWith('Voice control')) {
      voiceExample = node.children.at(-1)?.props.text
    }
    if (node.type === 'button') {
      const name = node.props['aria-label'] ?? label(node)
      if (name) {
        const key = /^(?:Start|Replay) Mission/.test(name) ? 'start' : name
        if (!buttons.has(key)) buttons.set(key, {
          focus() {active = buttons.get(key)},
          hasAttribute(attribute) {return this.props[attribute] !== undefined},
        })
        buttons.get(key).props = node.props
        buttons.get(key).name = name
        mounted.add(buttons.get(key))
      }
    }
    node.children?.forEach(visit)
  }
  function render() {
    hook = 0; refHook = 0; effects = []; mounted = new Set()
    tree = component({missions: [1, 2, 3], completed, hasCheckpoint: false,
      onStart: mission => launches.push(mission), onTutorial() {}, onLoad() {}, onBack() {}})
    visit(tree)
    if (active && !mounted.has(active)) active = undefined
    for (const effect of effects) effect()
  }
  function button(name) {
    const found = [...buttons.values()].find(button => mounted.has(button) && button.name === name)
    assert.ok(found, `shipped selector button: ${name}`)
    return found
  }
  render()
  return {
    launches,
    get voiceExample() {
      return voiceExample
    },
    get selected() {return states[0]},
    get focused() {return active?.name},
    get focusProps() {return active?.props},
    render,
    focus(name) {button(name).focus()},
    click(name) {button(name).focus(); button(name).props.onClick(); render()},
    activate() {assert.ok(active); active.props.onClick(); render()},
    key(key) {
      assert.ok(active)
      let prevented = false
      active.props.onKeyDown({key, currentTarget: active, preventDefault() {prevented = true}})
      render()
      return prevented
    },
  }
}

test('campaign arrow selection moves glyph focus so activation cannot restore the stale world', () => {
  const f = selectorFixture([1])
  f.click('Panel Mission 1, completed')
  assert.equal(f.key('ArrowRight'), true)
  assert.equal(f.selected, 2)
  assert.equal(f.focused, 'Panel Mission 2')
  f.activate()
  assert.equal(f.selected, 2, 'Enter on the focused glyph preserves the arrow-selected world')
  assert.deepEqual(f.launches, [], 'panel inspection does not launch or replace the current world')
  f.click('Start Mission 2')
  assert.deepEqual(f.launches, [2])
})

test('arrows search from the inspected world, skip locked worlds and wrap in either direction', () => {
  for (const [completed, inspected, key, expected] of [
    [[1], 3, 'ArrowLeft', 2], [[1], 3, 'ArrowRight', 1],
    [[], 2, 'ArrowLeft', 1], [[], 2, 'ArrowRight', 1],
    [[3], 2, 'ArrowLeft', 1], [[3], 2, 'ArrowRight', 3],
    [[1, 2], 1, 'ArrowLeft', 3], [[1, 2], 3, 'ArrowRight', 1],
  ]) {
    const f = selectorFixture(completed)
    f.click(`Panel Mission ${inspected}${completed.includes(inspected) ? ', completed' : ''}`)
    f.key(key)
    assert.equal(f.selected, expected, `${completed}: ${key} from Mission ${inspected}`)
    assert.equal(f.focused, `Panel Mission ${expected}${completed.includes(expected) ? ', completed' : ''}`)
    f.activate()
    assert.equal(f.selected, expected, 'activation does not return to the inspected locked world')
    assert.deepEqual(f.launches, [])
  }
})

test('repeated panel arrows stay synchronized while Start keeps its launch focus', () => {
  const f = selectorFixture([1, 2])
  f.click('Panel Mission 1, completed')
  for (const expected of [2, 3, 1, 2]) {
    f.key('ArrowRight')
    assert.equal(f.selected, expected)
    assert.equal(f.focused, `Panel Mission ${expected}${expected < 3 ? ', completed' : ''}`)
  }
  f.focus('Replay Mission 2')
  f.key('ArrowLeft')
  assert.equal(f.selected, 1)
  assert.equal(f.focused, 'Replay Mission 1', 'arrows on Start must not move focus into the panel')
  assert.equal(f.key('Tab'), false, 'ordinary keyboard navigation remains native')
  f.activate()
  assert.deepEqual(f.launches, [1])
})

test('All missions switch hands focus to its non-action heading before keyboard navigation', () => {
  const f = selectorFixture([])
  f.click('Browser controls')
  f.click('All missions')
  assert.equal(f.focused, 'Choose any playable mission')
  assert.equal(f.focusProps.tabIndex, -1)
  assert.equal(f.focusProps.onClick, undefined, 'the focus target cannot launch a mission')
  assert.equal(f.focusProps.onKeyDown, undefined, 'held activation has no mission handler')
  assert.deepEqual(f.launches, [])
  f.click('Mission 2')
  assert.deepEqual(f.launches, [2], 'ordinary direct launch remains available')
})

test('All missions focus transfer is explicit, single-use and works when reselecting the same view', () => {
  const f = selectorFixture([])
  f.click('Browser controls'); f.click('All missions')
  f.focus('Mission 2')
  f.render()
  assert.equal(f.focused, 'Mission 2', 'ordinary updates never steal grid focus')
  f.click('Browser controls')
  assert.equal(f.focused, 'Browser controls', 'opening controls does not move focus')
  f.click('Browser controls')
  assert.equal(f.focused, 'Browser controls', 'closing controls does not move focus')
  f.click('Browser controls'); f.click('All missions')
  assert.equal(f.focused, 'Choose any playable mission', 'same-view switch also removes its trigger')
  assert.deepEqual(f.launches, [])
})

test('Campaign worlds switch restores the inspected non-launch glyph even in the same view', () => {
  const f = selectorFixture([1])
  f.click('Panel Mission 3')
  f.click('Browser controls')
  f.click('Campaign worlds')
  assert.equal(f.selected, 3, 'locked-world inspection is preserved')
  assert.equal(f.focused, 'Panel Mission 3')
  f.activate()
  assert.equal(f.selected, 3, 'held activation only inspects the same world')
  assert.deepEqual(f.launches, [])
  assert.equal(f.key('ArrowLeft'), true)
  assert.equal(f.selected, 2, 'normal eligible-world keyboard navigation resumes')
  assert.equal(f.focused, 'Panel Mission 2')
})

test('Campaign focus transfer is explicit, single-use and survives return from All missions', () => {
  const f = selectorFixture([1])
  f.click('Panel Mission 2')
  f.click('Browser controls'); f.click('All missions')
  f.click('Browser controls'); f.click('Campaign worlds')
  assert.equal(f.focused, 'Panel Mission 2')
  assert.equal(f.selected, 2)
  f.focus('Start Mission 2')
  f.render()
  assert.equal(f.focused, 'Start Mission 2', 'ordinary rerenders do not steal focus')
  f.click('Browser controls'); f.click('Browser controls')
  assert.equal(f.focused, 'Browser controls', 'the persistent toggle keeps its focus')
  f.click('Browser controls'); f.click('Campaign worlds')
  assert.equal(f.focused, 'Panel Mission 2', 'repeated same-view switch restores focus')
  assert.deepEqual(f.launches, [])
})

test('the voice example uses the inspected button name even for out-of-order wins', () => {
  for (const completed of [[], [1], [2], [1, 2]]) {
    const f = selectorFixture(completed)
    const name = completed.includes(2) ? 'Mission 2, completed' : 'Mission 2'
    f.click(`Panel ${name}`)
    f.click('Browser controls')
    f.click('All missions')
    f.focus(name)
    assert.equal(f.focused, name)
    f.click('Browser controls')
    assert.equal(f.voiceExample, name)
    assert.deepEqual(f.launches, [])
  }
})
