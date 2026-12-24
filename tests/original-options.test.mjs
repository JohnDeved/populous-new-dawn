import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import ts from 'typescript'
import {menuTooltipProps} from '../app/menu-tooltip-layout.ts'
import artwork from '../app/original-options-art.json' with {type:'json'}
import frontend from '../app/original-frontend.json' with {type:'json'}
import ingame from '../app/original-pause-font.json' with {type:'json'}
import {frontendBackground} from '../app/frontend-composition.ts'
const source=new Uint8Array(readFileSync(new URL('../public/original/frontend/composition.bin',import.meta.url)))
// Evaluate the production row declarations, rather than copying their strings
// into a fixture. This proves text/shadow inputs, not React focus or live rendering.
const optionsSource = ts.createSourceFile(
  'original-options.tsx',
  readFileSync(new URL('../app/original-options.tsx', import.meta.url), 'utf8'),
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX
)
const optionsFunction = optionsSource.statements.find(
  node => ts.isFunctionDeclaration(node) && node.name?.text === 'OriginalOptions'
)
const rowDeclarations = ['gameRows', 'rows'].map(name => {
  const statement = optionsFunction.body.statements.find(
    node => ts.isVariableStatement(node) && node.declarationList.declarations.some(
      declaration => declaration.name.getText(optionsSource) === name
    )
  )
  assert.ok(statement, `Production ${name} declaration exists`)
  return statement.getText(optionsSource)
}).join('\n')
const declaration = name => optionsSource.statements.find(
  node => ts.isVariableStatement(node) && node.declarationList.declarations.some(
    item => item.name.getText(optionsSource) === name
  )
).getText(optionsSource)
const helpDeclarations = ['helpTitle', 'helpLines', 'helpBack'].map(declaration).join('\n')
const expectedHelp = [
  { text: 'Browser compatibility and help', x: 320, y: 139 },
  { text: 'In-game HUD size, camera controls', x: 320, y: 199 },
  { text: 'and help are available from the', x: 320, y: 229 },
  { text: 'battlefield menu.', x: 320, y: 259 },
  { text: 'Back to Options', x: 320, y: 450 },
]
const readRows = new Function('useMemo', 'gamePreferences', 'staySelected', 'category', 'browser', 'masterText', 'musicText', 'categories',
  ts.transpileModule(`${declaration('unavailableRows')}\n${helpDeclarations}\n${rowDeclarations}\nreturn rows;`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None }
  }).outputText
)
const optionRows = (preferences, category = 'Game', browser = false, staySelected = true) =>
  readRows(make => make(), preferences, staySelected, category, browser, 'Master volume : <35%>', 'Music volume : <65%>', ['Game', 'Sound', 'Graphics'])
test('Options uses separate source-hashed original slider banks with unclipped thumb dimensions',()=>{
 assert.equal(artwork.inputs['data/fenew/feslider.spr'],'99dd18f3d07b7e8b36977b60f1543fe089972523c5f364db7fe19d85dc5667c8')
 assert.equal(artwork.inputs['data/fenew/igmslidr.spr'],'ab91567305e23bdbe9923cd8b9ea49956a562fd06dcf549513f27db1220d63da')
 assert.equal(artwork.inputs['data/pal0-c.dat'],'6c61cd586fc96ef5f777c71966a9ac1875491a4a521342ba06d108df5e92bf53')
 const hashes={}
 for(const skin of ['frontend','ingame']) {
  assert.deepEqual(artwork.banks[skin].map(({w,h})=>[w,h]),[[308,19],[23,22],[23,22]])
  hashes[skin]=artwork.banks[skin].map(({file,w,h})=>{
   const data=readFileSync(new URL(`../public/original/options/${file}`,import.meta.url))
   assert.equal(data.readUInt32BE(16),w);assert.equal(data.readUInt32BE(20),h)
   return createHash('sha256').update(data).digest('hex')
  })
 }
 assert.notDeepEqual(hashes.frontend,hashes.ingame)
 assert.notEqual(hashes.frontend[1],hashes.frontend[2])
 assert.notEqual(hashes.ingame[1],hashes.ingame[2])
})
test('Options indexed shadows are tied to actual labels and reference positions, without stale main labels',()=>{
 const pointer={x:320,y:240},rows=[{text:'Game',x:170,y:420},{text:'Sound',x:320,y:420},{text:'Graphics',x:470,y:420},{text:'Back',x:320,y:454}]
 const plain=frontendBackground(source,pointer,false),options=frontendBackground(source,pointer,false,null,rows)
 assert.notDeepEqual(options,plain)
 assert.notDeepEqual(options,frontendBackground(source,pointer,true))
 assert.deepEqual(options,frontendBackground(source,pointer,false,null,rows))
 assert.notDeepEqual(options,frontendBackground(source,pointer,false,null,[...rows,{text:'Master volume : <35%>',x:320,y:139}]))
 assert.deepEqual(options.subarray(110*640*4,130*640*4),plain.subarray(110*640*4,130*640*4))
})

test('Game publishes five native positions and the browser-only sixth row and only current supported values to indexed shadows', () => {
  const base = [
    { text: 'Game', x: 170, y: 420 },
    { text: 'Sound', x: 320, y: 420 },
    { text: 'Graphics', x: 470, y: 420 },
    { text: 'Back', x: 320, y: 454 },
  ]
  for (const rotation of ['cursor', 'control-cursor']) for (const flipRotation of [false, true]) {
    const rows = optionRows({ rotation, flipRotation })
    const game = rows.slice(4)
    assert.deepEqual(game.map(({ x, y }) => [x, y]), [[320, 139], [320, 169], [320, 199], [320, 229], [320, 259], [320, 289]])
    assert.deepEqual(game.map(({ id }) => id), ['tooltips', 'rotation', 'flipRotation', 'staySelected', 'autocastSpell', 'compatibility'])
    const expected = [
      ...base,
      { text: 'Tooltips : <Unavailable>', x: 320, y: 139 },
      { text: `Rotation : <${rotation === 'cursor' ? 'Cursor' : 'Control Cursor'}>`, x: 320, y: 169 },
      { text: `Flip Rotation : <${flipRotation ? 'Yes' : 'No'}>`, x: 320, y: 199 },
      { text: 'Stay Selected : <Yes>', x: 320, y: 229 },
      { text: 'Autocast Spell : <Unavailable>', x: 320, y: 259 },
      { text: 'Browser compatibility and help', x: 320, y: 289 },
    ]
    assert.deepEqual(rows.map(({ text, x, y }) => ({ text, x, y })), expected)
    const actualPixels = frontendBackground(source, { x: 320, y: 240 }, false, null, rows)
    assert.deepEqual(actualPixels, frontendBackground(source, { x: 320, y: 240 }, false, null, expected))
    assert.notDeepEqual(actualPixels, frontendBackground(source, { x: 320, y: 240 }, false, null, base))
  }
  const preferences = { rotation: 'control-cursor', flipRotation: true }
  assert.equal(optionRows(preferences, 'Game', false, false).find(row => row.id === 'staySelected').text, 'Stay Selected : <No>')
  assert.deepEqual(optionRows(preferences, 'Game', true), expectedHelp)
  assert.equal(optionRows(preferences, 'Graphics').some(row => /Rotation|Tooltips|Selected|Autocast/.test(row.text)), false)
  assert.equal(optionRows(preferences, 'Sound').some(row => /Rotation|Tooltips|Selected|Autocast/.test(row.text)), false)
})


const graphics = [
  { text: 'Screen Resolution : <Unavailable>', x: 320, y: 139 },
  { text: 'Sky : <Unavailable>', x: 320, y: 169 },
  { text: 'Footsteps : <Unavailable>', x: 320, y: 199 },
  { text: 'Landscape Detail : <Unavailable>', x: 320, y: 229 },
  { text: 'Quick Defaults : <Unavailable>', x: 320, y: 259 },
]
const direct3D = [
  { text: 'Device Selection : <Unavailable>', x: 320, y: 139 },
  { text: 'Filtering : <Unavailable>', x: 320, y: 169 },
]
test('Graphics and Direct3D publish the native no-gamma rows and full navigation label to indexed shadows', () => {
  const preferences = { rotation: 'cursor', flipRotation: false }
  for (const [category, expected] of [['Graphics', graphics], ['Direct3D', direct3D]]) {
    const rows = optionRows(preferences, category)
    const navigation = [
      { text: 'Game', x: 170, y: 420 },
      { text: 'Sound', x: 320, y: 420 },
      { text: 'Graphics', x: 470, y: 420 },
      { text: 'Back', x: 320, y: 454 },
      { text: 'Direct3D Options', x: 320, y: 390 },
    ]
    assert.deepEqual(rows, [...navigation, ...expected])
    const pixels = frontendBackground(source, { x: 320, y: 240 }, false, null, rows)
    assert.deepEqual(pixels, frontendBackground(source, { x: 320, y: 240 }, false, null, [...navigation, ...expected]))
    assert.notDeepEqual(pixels, frontendBackground(source, { x: 320, y: 240 }, false, null, navigation))
    assert.deepEqual(optionRows(preferences, category, true), expectedHelp)
  }
  for (const category of ['Game', 'Sound']) {
    assert.equal(optionRows(preferences, category).some(row => /Direct3D/.test(row.text)), false)
  }
})

// Evaluate the production component with deterministic hook state. Browser checks
// additionally exercise React focus, event dispatch, fonts and actual Home/scene callers.
const textFunction = optionsSource.statements.find(
  node => ts.isFunctionDeclaration(node) && node.name?.text === 'Text'
)
const render = new Function('menuTooltipProps', 'requestAnimationFrame', 'MenuTooltip', 'React', 'useEffect', 'useMemo', 'useRef', 'useState', 'frontend', 'ingame', 'styles', 'props',
  ts.transpileModule([
    ...['categories', 'fontBanks', 'unavailableRows'].map(declaration),
    helpDeclarations,
    textFunction.getText(optionsSource),
    optionsFunction.getText(optionsSource).replace(/^export /, ''),
    'const useLayoutEffect = useEffect; return OriginalOptions(props);',
  ].join('\n'), {compilerOptions: {target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React}}).outputText
)
function renderOptions(skin, category, highlight = null, browser = false, staySelected = true, onToggleStaySelected = () => {}, ready = true) {
  const state = [category, browser, highlight, ready ? skin : null, skin], nodes = [], effects = [], focus = [], changes = []
  const refs = [], frames = []
  let hook = 0, refHook = 0
  const React = {
    Fragment: 'fragment',
    createElement(type, props, ...children) {
      const element = typeof type === 'function'
        ? type({...props, children}) : {type, props: props ?? {}, children}
      if (element) nodes.push(element)
      return element
    },
  }
  function commit() {
    hook = 0; refHook = 0; nodes.length = 0; effects.length = 0
    render(menuTooltipProps, run => { frames.push(run); return frames.length }, () => null, React, (run, dependencies) => effects.push({run, dependencies}), make => make(),
    initial => refs[refHook++] ??= {current: initial === null ? {querySelector: selector => ({focus: () => focus.push(selector)})} : initial},
    () => { const index = hook++; return [state[index], value => { state[index] = value; changes.push({index, value}) }] }, frontend, ingame, new Proxy({}, {get: (_, key) => key}), {
      skin, volume: .35, musicVolume: .65, storageNotice: '', gameStorageNotice: '',
      gamePreferences: {rotation: 'cursor', flipRotation: false}, staySelected, onToggleStaySelected,
      onBack() {}, onVolume() {}, onMusicVolume() {}, onGamePreferences() {},
    })
  }
  commit()
  effects.find(effect => effect.dependencies.length === 1 && effect.dependencies[0] === category).run()
  return {nodes, focus, changes, effects,
    commitBrowser() {
      commit()
      effects.find(effect => effect.dependencies.length === 1 && effect.dependencies[0] === state[1]).run()
    },
    flushFrames() { for (const run of frames.splice(0)) run() },
  }
}

test('frontend help shadows follow exactly the visible glyphs and drop every category row', () => {
  const help = renderOptions('frontend', 'Game', 'Back to Options', true)
  const lines = help.nodes.filter(node => 'data-browser-help-heading' in node.props ||
    node.props.className === 'helpLine' || 'data-return-options' in node.props)
  assert.equal(lines.length, expectedHelp.length)
  const rows = optionRows({rotation: 'cursor', flipRotation: true}, 'Game', true)
  for (const [i, line] of lines.entries()) {
    const { text, y } = rows[i]
    assert.equal(line.props.style.top, y)
    const glyphs = line.children[0].children[0]
    const bank = i === 4 ? 'fehi33we' : 'felo33we'
    assert.deepEqual(glyphs.map(glyph => glyph.props.style), [...text].map(letter => {
      const {x, y, w, h} = frontend.banks[bank].rects[letter.charCodeAt(0) - 32]
      return {width: w, height: h, backgroundPosition: `-${x}px -${y}px`,
        backgroundImage: `url('/original/frontend/${bank}.png')`}
    }))
    assert.ok(y + Math.max(...glyphs.map(glyph => glyph.props.style.height)) <= 480)
  }
  const pixels = rows => frontendBackground(source, {x: 320, y: 240}, false, null, rows)
  assert.deepEqual(pixels(rows), pixels(expectedHelp))
  assert.notDeepEqual(pixels(rows), pixels([]))
  assert.notDeepEqual(pixels(rows), pixels(optionRows({rotation: 'cursor', flipRotation: true})))
})

test('browser help retains readable words without decoded lettering', () => {
  for (const skin of ['frontend', 'ingame']) {
    const help = renderOptions(skin, 'Game', null, true, true, undefined, false)
    const lines = help.nodes.filter(node => 'data-browser-help-heading' in node.props ||
      node.props.className === 'helpLine' || 'data-return-options' in node.props)
    assert.deepEqual(lines.map(node => node.children[0].children[0]), expectedHelp.map(row => row.text))
    assert.ok(lines.every(node => node.children[0].props.className === 'fallback'))
    assert.equal(help.nodes.some(node => node.type === 'i'), false)
  }
})

test('browser help opens at its heading, not its trailing Back button, on every visit', () => {
  for (const skin of ['frontend', 'ingame']) for (let visit = 0; visit < 3; visit++) {
    const help = renderOptions(skin, 'Game', null, true)
    const heading = help.nodes.find(node => 'data-browser-help-heading' in node.props)
    assert.equal(heading.type, 'h2')
    assert.equal(heading.props.tabIndex, -1, 'entry focus does not add a heading to the Tab order')
    assert.equal(heading.props['aria-label'], 'Browser compatibility and help')
    assert.equal(heading.children[0].props['aria-hidden'], 'true')
    assert.equal(heading.children[0].children[0].length, 'Browser compatibility and help'.length)
    assert.match(heading.children[0].children[0][0].props.style.backgroundImage,
      skin === 'ingame' ? /pause-font/ : /frontend\/felo33we/)
    const entry = help.effects.find(effect => effect.dependencies.length === 1 && effect.dependencies[0] === true)
    entry.run()
    assert.equal(help.focus.at(-1), '[data-browser-help-heading]')
    assert.equal(help.focus.includes('[data-return-options]'), false)
    const back = help.nodes.find(node => 'data-return-options' in node.props)
    assert.equal(back.props['aria-label'], 'Back to Options')
    back.props.onFocus()
    assert.deepEqual(help.changes.at(-1), {index: 2, value: 'Back to Options'})
    back.props.onClick()
    assert.deepEqual(help.changes.at(-1), {index: 1, value: false})
    help.commitBrowser(); help.flushFrames()
    assert.equal(help.focus.at(-1), '[data-compatibility]', 'Back retains the original Options row focus')
    const options = renderOptions(skin, 'Game')
    const before = [...options.focus]
    options.effects.find(effect => effect.dependencies.length === 1 && effect.dependencies[0] === false).run()
    assert.deepEqual(options.focus, before, 'a closed help panel never takes focus')
  }
})
test('both skins render unsupported rows as inert notes and focus the full selected Direct3D label by its stable key', () => {
  for (const skin of ['frontend', 'ingame']) for (const [category, expected] of [['Graphics', graphics], ['Direct3D', direct3D]]) {
    const {nodes, focus} = renderOptions(skin, category)
    const notes = nodes.filter(node => node.props.role === 'note')
    assert.deepEqual(notes.map(node => [node.props['aria-label'], node.props.style.top]), expected.map(row => [row.text, row.y]))
    for (const note of notes) {
      assert.equal(note.type, 'div')
      assert.equal(note.props.tabIndex, 0)
      assert.equal(note.props['data-menu-tooltip'], note.props['aria-description'])
      assert.match(note.props['aria-description'], /not available in the browser version/)
      assert.equal(note.props.disabled, undefined)
      assert.equal(Object.keys(note.props).some(key => /^on[A-Z]/.test(key)), false)
      const text = note.children[0]
      assert.equal(text.props.style.opacity, skin === 'ingame' ? 2 / 3 : 1)
      assert.match(text.children[0][0].props.style.backgroundImage, skin === 'ingame' ? /pause-font/ : /frontend\/feft33we/)
    }
    const nav = nodes.find(node => node.props['data-option-key'] === 'Direct3D')
    assert.equal(nav.props['aria-label'], 'Direct3D Options')
    assert.deepEqual(nav.props.style, {left: 320, top: 390})
    assert.equal(nav.type, category === 'Direct3D' ? 'span' : 'button')
    if (category === 'Direct3D') {
      assert.equal(nav.props['aria-current'], 'page')
      assert.equal(nav.props.tabIndex, -1)
      assert.equal(nav.props.onClick, undefined)
      assert.equal(nav.children[0].props.style.opacity, 1)
      assert.match(nav.children[0].children[0][0].props.style.backgroundImage, skin === 'ingame' ? /pause-font/ : /frontend\/felo33we/)
    }
    assert.deepEqual(focus, [`[aria-current="page"][data-option-key="${category}"]`])
    assert.equal(nodes.some(node => /Gamma|Turns Per Second|Reduce Screen|Colour Palette|Sky Detail|Anti-Aliasing/.test(node.props['aria-label'] ?? '')), false)
  }
})
test('Direct3D Options has room for all 245 original glyph pixels in both fonts and highlights through its internal key', () => {
  for (const bank of [frontend.banks.feft33we, frontend.banks.fehi33we, frontend.banks.felo33we, ingame]) {
    assert.equal([...('Direct3D Options')].reduce((width, letter) => width + bank.rects[letter.charCodeAt(0) - 32].w, 0), 245)
  }
  const css = readFileSync(new URL('../app/original-options.module.css', import.meta.url), 'utf8')
  assert.match(css, /\.choice\[data-option-key='Direct3D'\]\s*\{\s*width:\s*260px;/)
  for (const skin of ['frontend', 'ingame']) {
    const {nodes} = renderOptions(skin, 'Graphics', 'Direct3D')
    const nav = nodes.find(node => node.props['data-option-key'] === 'Direct3D')
    assert.equal(nav.children[0].props.style.opacity, 1)
    assert.match(nav.children[0].children[0][0].props.style.backgroundImage, skin === 'ingame' ? /pause-font/ : /frontend\/fehi33we/)
  }
})


test('Options keeps explanatory copy on keyboard-accessible selector tooltips, not persistent paragraphs', () => {
  for (const skin of ['frontend', 'ingame']) for (const category of ['Game', 'Sound', 'Graphics', 'Direct3D']) {
    const {nodes} = renderOptions(skin, category)
    assert.equal(nodes.some(node => node.type === 'p'), false)
    const targets = nodes.filter(node => node.props['data-menu-tooltip'])
    assert.ok(targets.length >= 2)
    for (const target of targets) {
      assert.equal(target.props['aria-description'], target.props['data-menu-tooltip'])
      assert.ok(target.type === 'button' || target.type === 'input' || target.props.tabIndex === 0)
      if (target.props.role === 'note') assert.equal(target.props.onClick, undefined)
    }
    const browser = nodes.find(node => node.props['data-compatibility'])
    assert.equal(Boolean(browser), category === 'Game')
    if (browser) {
      assert.equal(browser.type, 'button')
      assert.equal(browser.props['aria-label'], 'Browser compatibility and help')
      assert.equal(typeof browser.props.onClick, 'function')
    }
    if (category === 'Game') {
      for (const key of ['rotation', 'flipRotation']) {
        assert.equal(typeof nodes.find(node => node.props['data-option-key'] === key).props.onClick, 'function')
      }
    }
    if (category === 'Sound') {
      const sliders = nodes.filter(node => node.props.type === 'range')
      assert.deepEqual(sliders.map(node => node.props.value), [.35, .65])
      assert.ok(sliders.every(node => typeof node.props.onChange === 'function'))
      const destination = skin === 'frontend'
        ? 'Enable audio from the battlefield menu.'
        : 'Enable audio in Browser compatibility and help.'
      assert.equal(sliders[0].props['data-menu-tooltip'], `Master volume also affects music. ${destination}`)
      assert.equal(sliders[1].props['data-menu-tooltip'], destination)
    }
  }
  const css = readFileSync(new URL('../app/original-options.module.css', import.meta.url), 'utf8')
  assert.doesNotMatch(css, /browserLink/)
})

test('all Options tooltip text fits the original selector font within its reference frame', () => {
  const {fonts} = JSON.parse(readFileSync(new URL('../public/original/world-selector/text/provenance.json', import.meta.url)))
  for (const category of ['Game', 'Sound', 'Graphics', 'Direct3D']) {
    const {nodes} = renderOptions('frontend', category)
    for (const node of nodes.filter(node => node.props['data-menu-tooltip'])) {
      const glyphs = [...node.props['data-menu-tooltip']].map(letter => fonts.tooltip.glyphs[letter.charCodeAt(0) - 32])
      assert.ok(glyphs.every(Boolean))
      assert.ok(glyphs.reduce((sum, glyph) => sum + glyph.advance, 0) < 620)
    }
  }
})


test('Game browser row uses ordinary native highlight, activation and Back focus in both skins', () => {
  for (const skin of ['frontend', 'ingame']) {
    const {nodes, changes} = renderOptions(skin, 'Game')
    const row = nodes.find(node => node.props['data-compatibility'])
    assert.equal(row.props['data-option-key'], 'compatibility')
    assert.equal(row.props.tabIndex, undefined, 'ordinary button participates in native keyboard order')
    assert.deepEqual(row.props.style, {left: 320, top: 289})
    assert.match(row.props.className, /choice gameChoice/)
    row.props.onFocus(); assert.deepEqual(changes.at(-1), {index: 2, value: 'compatibility'})
    row.props.onClick(); assert.deepEqual(changes.at(-1), {index: 1, value: true})
    const highlighted = renderOptions(skin, 'Game', 'compatibility').nodes.find(node => node.props['data-compatibility'])
    assert.match(highlighted.children[0].children[0][0].props.style.backgroundImage, skin === 'ingame' ? /pause-font/ : /frontend\/fehi33we/)
    assert.equal(highlighted.children[0].props.style.opacity, 1)
    const help = renderOptions(skin, 'Game', null, true)
    assert.equal(help.nodes.some(node => node.props['data-compatibility']), false)
    const back = help.nodes.find(node => 'data-return-options' in node.props)
    back.props.onClick()
    assert.deepEqual(help.changes.at(-1), {index: 1, value: false})
    help.commitBrowser(); help.flushFrames()
    assert.equal(help.focus.at(-1), '[data-compatibility]')
  }
})

test('browser-only sixth Game row and hit target fit native frame uniformly at desktop/wide/high-DPI sizes', () => {
  const text = 'Browser compatibility and help'
  for (const bank of [frontend.banks.feft33we, frontend.banks.fehi33we, ingame]) {
    const glyphs = [...text].map(letter => bank.rects[letter.charCodeAt(0) - 32])
    const width = glyphs.reduce((sum, glyph) => sum + glyph.w, 0)
    assert.equal(width, 448)
    assert.ok(width <= 540)
    assert.ok(289 + Math.max(...glyphs.map(glyph => glyph.h)) < 338, 'row clears storage notice and category navigation')
    for (const [vw,vh,dpr] of [[640,480,1],[1280,800,1],[3440,1440,1],[3840,2160,2],[800,600,2]]) {
      const scale = Math.min(vw / 640, vh / 480), left = (vw - 640 * scale) / 2
      assert.ok((left + (320 - 270) * scale) * dpr >= 0)
      assert.ok((left + (320 + 270) * scale) * dpr <= vw * dpr)
      assert.ok((289 + 26) * scale * dpr < 420 * scale * dpr)
    }
  }
  for (const category of ['Sound','Graphics','Direct3D']) {
    assert.equal(optionRows({rotation:'cursor',flipRotation:false}, category).some(row => row.text === text), false)
  }
})


test('Stay Selected is a real option in both skins with the shared toggle callback', () => {
  for (const skin of ['frontend', 'ingame']) for (const staySelected of [true, false]) {
    let toggles = 0
    const { nodes } = renderOptions(skin, 'Game', null, false, staySelected, () => toggles++)
    const row = nodes.find(node => node.props['data-option-key'] === 'staySelected')
    assert.equal(row.type, 'button')
    assert.equal(row.props['aria-label'], `Stay Selected : <${staySelected ? 'Yes' : 'No'}>`)
    row.props.onClick()
    assert.equal(toggles, 1)
  }
})
