import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { test } from 'node:test'
import { browserOf } from './browser.ts'
import { isInterpreted } from './slow.ts'

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'
const KIT = 'AppleWebKit/537.36 (KHTML, like Gecko)'

test('nobody who plays in a Chromium is told anything', () => {
  for (const agent of [
    `${MAC} ${KIT} Chrome/143.0.0.0 Safari/537.36`,
    `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${KIT} Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0`,
    `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${KIT} Chrome/142.0.0.0 Safari/537.36 OPR/127.0.0.0`,
    `Mozilla/5.0 (Linux; Android 10; K) ${KIT} SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36`,
  ])
    assert.equal(browserOf(agent, 5 * Number(agent.includes('Android'))), undefined, agent)
})

test('a Mac with a screen for fingers is no iPad in Chrome', () => {
  assert.equal(browserOf(`${MAC} ${KIT} Chrome/143.0.0.0 Safari/537.36`, 10), undefined)
})

test('Firefox and Safari are known by their names', () => {
  const firefox = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0'
  assert.deepEqual(browserOf(firefox), { name: 'Firefox', free: true })
  const safari = `${MAC} AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15`
  assert.deepEqual(browserOf(safari), { name: 'Safari', free: true })
  assert.deepEqual(browserOf('Something/1.0'), { name: 'this browser', free: true })
})

test('on an iPhone and an iPad another browser is no help', () => {
  const chrome =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1'
  assert.deepEqual(browserOf(chrome, 5), { name: 'Safari', free: false })
  // It says that it is a Mac, but no Mac has a screen for fingers
  const ipad = `${MAC} AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15`
  assert.deepEqual(browserOf(ipad, 5), { name: 'Safari', free: false })
})

test('a page without a compiler is found, and a slow computer is none', () => {
  assert.equal(isInterpreted(), false)
  // All takes ten times as long there
  assert.equal(
    isInterpreted(undefined, () => 10 * performance.now()),
    false
  )
  // Here nothing can run WebAssembly without a compiler, so there the loop is one of JavaScript
  const loop = `const numbers = new Int32Array(500000)
    const own = () => { let at = 0; while (at < numbers.length && numbers[at] !== 1) at++; return at }`
  const source = stripTypeScriptTypes(readFileSync(new URL('slow.ts', import.meta.url), 'utf8'))
  const says = `${source}; ${loop}; console.log(isInterpreted({ numbers, own }))`
  const inNode = (...flags: string[]) =>
    execFileSync(process.execPath, [...flags, '--input-type=module', '-e', says], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  assert.deepEqual([inNode('--jitless'), inNode()], ['true', 'false'])
})
