import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_AUDIO_PREFERENCES } from '../app/audio-preferences.ts'
import { soundOffStorage } from '../scripts/browser-sound-off.mjs'
import { pageEffect } from './support/follower-nearby-page.mjs'

// The shipped Home effect with supplied listeners and audio owner. Real browser
// activation and playback are covered by scripts/local-render/default-sound.mjs.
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
    setSoundPending: value => events.push(['pending', value]),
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

test('browser scenarios can start from a saved sound-off choice', () => {
  const state = soundOffStorage('http://127.0.0.1:4188/play?x=1')
  assert.equal(state.origins[0].origin, 'http://127.0.0.1:4188')
  assert.deepEqual(JSON.parse(state.origins[0].localStorage[0].value), { version: 1, ...DEFAULT_AUDIO_PREFERENCES, sound: false })
})
