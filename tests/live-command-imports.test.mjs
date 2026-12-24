import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

// Keep app imports dynamic so this isolated test observes a cold command load.
test('live commands load without the model facade and keep their public bindings', async () => {
  const commandsUrl = import.meta.resolve('../app/live-command.ts')
  const modelUrl = import.meta.resolve('../app/model.ts')
  const loaded = new Set()
  const hooks = registerHooks({
    load(url, context, nextLoad) {
      loaded.add(url)
      return nextLoad(url, context)
    },
  })
  try {
    const commands = await import(commandsUrl)
    assert.ok(loaded.has(commandsUrl), 'expected a cold command import')
    assert.ok(!loaded.has(modelUrl), 'a command dependency loaded the model facade')

    const model = await import(modelUrl)
    assert.ok(loaded.has(modelUrl))
    for (const name of ['command', 'findPath', 'guardShaman']) {
      assert.equal(typeof commands[name], 'function')
      assert.equal(model[name], commands[name])
    }
  } finally {
    hooks.deregister()
  }
})
