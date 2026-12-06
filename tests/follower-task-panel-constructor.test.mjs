import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import * as jsxRuntime from 'react/jsx-runtime'
import ts from 'typescript'
import art from '../app/original-follower-tasks.json' with { type: 'json' }
import * as transports from '../app/hud-transports.ts'
import contract from '../decomp/research/follower-task-panel/native-panel-contract.json' with { type: 'json' }

function loadPanel() {
  const source = readFileSync(new URL('../app/follower-tasks-view.tsx', import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ESNext,
    },
  })
  const exports = {}
  const modules = new Map([
    ['react/jsx-runtime', jsxRuntime],
    ['./hud-transports.ts', transports],
    ['./hud', { FollowerNumber: () => null }],
    ['./original-follower-tasks.json', { default: art }],
  ])
  runInNewContext(outputText, {
    exports,
    require: name => {
      assert.ok(modules.has(name), name)
      return modules.get(name)
    },
  })
  return exports.FollowerTasks
}

test('0044c650 panel 4: app controls occupy native logical descriptor slots', () => {
  const FollowerTasks = loadPanel()
  assert.equal(contract.descriptors.length, 36)
  const key = (model, row) => model + ':' + row
  for (const kinds of [[], [1], [3], [1, 3]]) {
    const expected = new Map(
      contract.descriptors
        .filter(({ row }) => row < 4 || kinds.includes(row === 4 ? 1 : 3))
        .map(({ model, row, rectangle: [x, y] }) => [key(model, row), [x, y]]),
    )
    const element = FollowerTasks({
      counts: { tasks: Array.from({ length: 9 }, () => Array(5).fill(0)), totals: Array(9).fill(0) },
      center: { x: 0, y: 0 },
      nearby: false,
      vehicles: kinds.map(model => ({ model, active: true, countOwner: 0, passengerCount: 0 })),
      transportPeople: [],
      control: (model, category) => ({ 'data-test-slot': key(model, category - 1) }),
      transportControl: (model, kind) => ({ 'data-test-slot': key(model, kind === 1 ? 4 : 5) }),
    })
    const controls = element.props.children.flat()
    const slots = new Map(
      Array.from(controls, ({ type, props }) => {
        assert.equal(type, 'button')
        return [props['data-test-slot'], [props.style.left, props.style.top]]
      }),
    )
    assert.equal(controls.length, 24 + kinds.length * 6)
    assert.equal(slots.size, controls.length)
    // Compare descriptor coordinates, not rounded native 640x480 positions.
    assert.deepEqual(slots, expected)
  }
})
