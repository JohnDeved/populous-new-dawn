import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_AUDIO_PREFERENCES } from '../app/audio-preferences.ts'
import { soundOffStorage } from '../scripts/browser-sound-off.mjs'
import ts from 'typescript'
import { evaluatePage, pageEffect, pageNode, pageSource } from './support/follower-nearby-page.mjs'
import { readFileSync } from 'node:fs'

// The shipped Home effect with supplied listeners and audio owner. Real browser
// activation and playback are covered by scripts/local-render/default-sound.mjs.
const declared = name => pageNode(node => ts.isVariableDeclaration(node) && node.name.getText(pageSource) === name).initializer.getText(pageSource)
function fixture({ enable = async () => true, automatic = true, isActive = true } = {}) {
  const listeners = new Map(), events = [], tried = { current: false }
  const navigator = { userActivation: { isActive } }
  const bindings = {
    startSoundAutomatically: automatic, automaticSoundTried: tried, navigator, audioStartFailure: 'failed',
    globalThis: {
      addEventListener(name, callback, capture) { assert.equal(capture, true); listeners.set(name, callback) },
      removeEventListener(name, callback, capture) {
        assert.equal(capture, true)
        if (listeners.get(name) === callback) listeners.delete(name)
      },
    },
    audio: { current: { enable(confirm) { events.push(['enable', confirm]); return enable() }, mute() { events.push(['mute']) } } },
    setAutomaticSoundPending: value => events.push(['pending', value]),
    setSound: value => events.push(['sound', value]),
    setAudioStartNotice: value => events.push(['notice', value]),
  }
  return { listeners, events, navigator, run: pageEffect('automaticSoundTried.current = true', bindings) }
}
const settled = () => new Promise(setImmediate)

test('the first click or key starts sound once, without the button confirmation cue', async () => {
  for (const name of ['pointerdown', 'pointerup', 'keydown']) {
    const f = fixture()
    f.run()
    assert.deepEqual([...f.listeners.keys()], ['pointerdown', 'pointerup', 'keydown'])
    f.listeners.get(name)()
    assert.equal(f.listeners.size, 0)
    await settled()
    assert.deepEqual(f.events, [['pending', true], ['enable', false], ['sound', true], ['pending', false]])
    f.run()
    assert.equal(f.listeners.size, 0, 'a later render never starts it again')
  }
})

test('input the browser does not count as activation keeps waiting', () => {
  const f = fixture({ isActive: false })
  f.run()
  f.listeners.get('keydown')()
  assert.deepEqual(f.events, [])
  f.navigator.userActivation.isActive = true
  f.listeners.get('pointerdown')()
  assert.deepEqual(f.events.slice(0, 2), [['pending', true], ['enable', false]])
})

test('saved sound off registers nothing, and leaving removes every listener', () => {
  const off = fixture({ automatic: false })
  off.run()
  assert.equal(off.listeners.size, 0)
  const f = fixture(), cleanup = f.run()
  cleanup()
  assert.equal(f.listeners.size, 0)
})

test('a failed automatic start stays quiet in play and leaves the Options retry notice', async () => {
  const f = fixture({ enable: async () => { throw Error('no device') } })
  f.run()
  f.listeners.get('pointerdown')()
  await settled()
  assert.deepEqual(f.events, [['pending', true], ['enable', false], ['mute'], ['notice', 'failed'], ['pending', false]])
})

test('a start the player cancelled never changes the newer sound state', async () => {
  const f = fixture({ enable: async () => false })
  f.run()
  f.listeners.get('pointerdown')()
  await settled()
  assert.deepEqual(f.events, [['pending', true], ['enable', false], ['pending', false]])
})

test('sound waits for the saved choice, starts by default and respects a saved off', () => {
  const automatic = (startup, saved, sound) => evaluatePage(declared('startSoundAutomatically'), { startup, sound, audioPreferences: { sound: saved } })
  for (const startup of ['choice', 'playing']) {
    assert.equal(automatic(startup, DEFAULT_AUDIO_PREFERENCES.sound, false), true)
    assert.equal(automatic(startup, false, false), false)
    assert.equal(automatic(startup, true, true), false)
  }
  assert.equal(automatic('loading', true, false), false)
  for (const sound of [false, true]) for (const automaticSoundPending of [false, true])
    assert.equal(evaluatePage(declared('soundOn'), { sound, automaticSoundPending }), sound || automaticSoundPending)
})

test('the logo, the menu and its trailer receive the saved choice and volume', () => {
  const menu = ts.createSourceFile('menu.tsx', readFileSync(new URL('../app/original-main-menu.tsx', import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  let trailer
  const visit = node => {
    if (ts.isJsxSelfClosingElement(node) && node.tagName.getText(menu) === 'ComingSoon') trailer = node
    ts.forEachChild(node, visit)
  }
  visit(menu)
  const element = name => pageNode(node => ts.isJsxSelfClosingElement(node) && node.tagName.getText(pageSource) === name).getText(pageSource)
  const supplied = new Proxy({}, { get: () => () => {} })
  for (const sound of [false, true]) {
    const audioPreferences = { sound }
    const logo = evaluatePage(element('StartupLogo'), { StartupLogo: 'logo', audioPreferences, volume: .2, finishStartupLogo() {} })
    const home = evaluatePage(element('OriginalMainMenu'), { OriginalMainMenu: 'menu', audioPreferences, volume: .2, frontendAssets: {},
      store: { hasCheckpoint: () => false, getCheckpointReadStatus: () => 'empty' }, setStartupCampaign: supplied.a, startMission: supplied.a, tutorialLevel: 79, loadCheckpoint: supplied.a })
    const film = evaluatePage(trailer.getText(menu), { ComingSoon: 'trailer', sound: home.props.sound, volume: home.props.volume, finishTrailer() {} })
    for (const { props } of [logo, home, film]) assert.deepEqual([props.sound, props.volume], [sound, .2])
  }
})

test('a frozen menu view keeps its sound sample instead of asking for new frames', () => {
  const environment = {}, audio = { current: { enabled: true } }
  let samples = 0, refresh
  const engine = { current: { modalSuspended: false, soundEnvironment() { samples++; return environment } } }
  const cleanup = pageEffect('scene.soundEnvironment()', { audio, engine, clearInterval() {},
    setInterval(callback, delay) { assert.equal(delay, 250); refresh = callback; return 1 } })()
  assert.equal(audio.current.environment, environment)
  engine.current.modalSuspended = true
  refresh()
  assert.equal(samples, 1)
  engine.current.modalSuspended = false
  refresh()
  assert.equal(samples, 2)
  audio.current.enabled = false
  refresh()
  assert.equal(samples, 2)
  cleanup()
})

test('browser scenarios can start from a saved sound-off choice', () => {
  const state = soundOffStorage('http://127.0.0.1:4188/play?x=1')
  assert.equal(state.origins[0].origin, 'http://127.0.0.1:4188')
  assert.deepEqual(JSON.parse(state.origins[0].localStorage[0].value), { version: 1, ...DEFAULT_AUDIO_PREFERENCES, sound: false })
})
