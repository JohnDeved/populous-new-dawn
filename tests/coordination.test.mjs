import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import {
  agentName,
  formatSnapshot,
  readComments,
  readPullRequests,
  summarize,
} from '../scripts/coordination.mjs'

const time = '2026-12-24T03:41:30Z'
const comment = (id, body, props) => ({
  id,
  body,
  login: 'shared',
  created_at: time,
  updated_at: time,
  ...props,
})

test('one session keeps its short name across worktrees and can explicitly resolve a collision', () => {
  const session = { CODEX_THREAD_ID: 'private-test-session', PWD: '/work/one' }
  const name = agentName(session)
  assert.match(name, /^[A-Z][a-z]+-[a-f0-9]{4}$/)
  assert.equal(agentName({ ...session, PWD: '/work/two' }), name)
  assert.notEqual(agentName({ CODEX_THREAD_ID: 'another-session' }), name)
  assert.equal(agentName({ ...session, PND_AGENT_NAME: 'Kite-2' }), 'Kite-2')
  assert.equal(agentName({}), null)
  assert.throws(() => agentName({ PND_AGENT_NAME: 'bad\nname' }), /short public/)
})

test('a branch claim displays its linked draft and handoff without exposing thread IDs', () => {
  const session = { CODEX_THREAD_ID: 'private-test-session' }
  const name = agentName(session)
  const summary = summarize(
    [
      comment(1, 'CLAIM fix/help\nFirst step'),
      comment(2, 'UPDATE 1\nDraft #42\nNext run the menu test'),
      comment(3, 'Unstructured\nCLAIM other\n\x1b[2J\x9b2J\u202e\u2066'),
    ],
    [{ number: 42, branch: 'fix/help', title: 'Help\nfocus', head: 'a'.repeat(40), draft: true }]
  )
  const output = formatSnapshot(summary, name)
  assert.ok(output.includes(name))
  assert.ok(!output.includes(session.CODEX_THREAD_ID))
  assert.ok(!output.includes('\x1b'))
  assert.ok(output.includes('\\u009b2J\\u202e\\u2066'))
  assert.equal(output.split('\n').length, 4)
  assert.match(output, /Claim 1 .*Draft #42 Next run the menu test/)
  assert.match(output, /#42 draft .*Help focus.*claims 1/)
})

test('one paginated GET keeps a claim and its later update across a page boundary', () => {
  const comments = Array.from({ length: 100 }, (_, i) =>
    comment(i + 1, `CLAIM fix/${i}\nCloud ${i} · #457 · help`)
  )
  comments.push(
    comment(101, 'UPDATE 1\r\n\r\nCloud 0 · #457 · narrowed to keyboard input'),
    comment(102, 'RELEASE 2\nYielded to Cloud 0')
  )
  const result = summarize(
    readComments((file, args) => {
      assert.equal(file, 'gh')
      assert.deepEqual(args.slice(0, 7), [
        'api',
        '--hostname',
        'github.com',
        '--method',
        'GET',
        '--paginate',
        'repos/JohnDeved/populous-new-dawn/issues/1652/comments?per_page=100',
      ])
      assert.equal(args[7], '--jq')
      assert.match(args[8], /@json$/)
      return `${comments.map(row => JSON.stringify(row)).join('\n')}\n`
    })
  )
  assert.equal(result.comments, 102)
  assert.equal(result.latest, 102)
  assert.equal(result.claims.length, 99)
  assert.equal(result.claims[0].detail, 'Cloud 0 · #457 · help')
  assert.equal(result.claims[0].latest.detail, 'Cloud 0 · #457 · narrowed to keyboard input')
  assert.ok(result.claims[0].latest.url.endsWith('/issues/1652#issuecomment-101'))
  assert.ok(!result.claims.some(record => record.id === 2))
  assert.deepEqual(result.manual, [])
})

test('simultaneous writers sharing a login and branch remain distinct, ordered by creation then ID', () => {
  const first = comment(8019341550, 'CLAIM fix/help\nCloud A')
  const second = comment(8019341551, 'CLAIM fix/help\nCloud B')
  const race = summarize([second, first])
  assert.deepEqual(
    race.claims.map(record => record.detail),
    ['Cloud A', 'Cloud B']
  )
  assert.deepEqual(race.duplicateTargets, ['fix/help'])
  const later = { created_at: '2026-12-24T03:41:31Z', updated_at: '2026-12-24T03:41:31Z' }
  const result = summarize([comment(20, 'RELEASE 8019341551\nB yielded', later), first, second])
  assert.deepEqual(
    result.claims.map(record => record.id),
    [8019341550]
  )
  assert.deepEqual(result.duplicateTargets, [])
})

test('unstructured, edited, ambiguous and foreign events stay visible for manual review', () => {
  const result = summarize([
    comment(1, 'CLAIM fix/help\nA · #457'),
    comment(2, 'I am handling startup on a different branch.'),
    comment(3, 'RELEASE 1\nDone', { login: 'other' }),
    comment(4, 'RELEASE 1\nEdited', { updated_at: '2026-12-24T03:42:00Z' }),
    comment(5, 'RELEASE 1'),
    comment(6, 'UPDATE 99\nUnknown claim'),
    comment(7, 'RELEASE 1 and 2\nAmbiguous'),
    comment(8, '> RELEASE 1\nQuoted'),
  ])
  assert.equal(result.claims.length, 1)
  assert.deepEqual(
    result.manual.map(row => Number(row.url.split('-').at(-1))),
    [2, 3, 4, 5, 6, 7, 8]
  )
})

test('only an unindented event on the first line can change a claim', () => {
  const claim = comment(1, 'CLAIM fix/help\nCloud A')
  for (const prefix of ['    ', '\t', '\n', '\r\n', ' ', 'Example\n', '~~~\n']) {
    const result = summarize([
      claim,
      comment(2, `${prefix}UPDATE 1\nAn example`),
      comment(3, `${prefix}RELEASE 1\nAn example`),
    ])
    assert.deepEqual(result.claims, summarize([claim]).claims)
    assert.equal(result.manual.length, 2)
    assert.ok(result.manual[1].preview.startsWith(prefix))
  }
  assert.deepEqual(summarize([claim, comment(4, 'RELEASE 1\r\nDone')]).claims, [])
})

test('a late update cannot reopen a release or take over a successor on the same branch', () => {
  const result = summarize([
    comment(1, 'CLAIM fix/help\nA'),
    comment(2, 'RELEASE 1\nTransferred to B'),
    comment(3, 'CLAIM fix/help\nB'),
    comment(4, 'UPDATE 1\nLate'),
    comment(5, 'RELEASE 1\nDuplicate'),
  ])
  assert.deepEqual(
    result.claims.map(record => record.detail),
    ['B']
  )
  assert.equal(result.manual.length, 2)
})

test('a draft stays visible while two agents pick it and the original writer pushes a fix', () => {
  const draft = {
    number: 12,
    branch: 'fix/menus',
    head: 'a'.repeat(40),
    base: 'main',
    baseSha: 'b'.repeat(40),
    draft: true,
    title: 'Help focus',
  }
  const prs = readPullRequests((file, args) => {
    assert.equal(file, 'gh')
    assert.deepEqual(args.slice(0, 7), [
      'api',
      '--hostname',
      'github.com',
      '--method',
      'GET',
      '--paginate',
      'repos/JohnDeved/populous-new-dawn/pulls?state=open&per_page=100',
    ])
    return JSON.stringify(draft)
  })
  const events = [
    comment(1, 'CLAIM fix/menus\nA · #457 · help focus'),
    comment(2, 'UPDATE 1\nDraft #12 · regression failing · next run the menu test'),
    comment(3, `CLAIM PR-12\nB · review at ${draft.head}`),
    comment(4, `CLAIM PR-12\nC · review at ${draft.head}`),
  ]
  const race = summarize(events, prs)
  assert.deepEqual(race.duplicateTargets, ['PR-12'])
  assert.deepEqual(race.pullRequests[0].claimIds, [1, 3, 4])
  assert.equal(race.pullRequests[0].draft, true)
  events.push(comment(5, 'RELEASE 4\nC yielded to B'), comment(6, 'RELEASE 1\nA pushed the fix'))
  const changed = summarize(events, [{ ...draft, head: 'c'.repeat(40) }])
  assert.deepEqual(changed.pullRequests[0].claimIds, [3])
  assert.ok(changed.claims[0].detail.includes(draft.head))
  assert.notEqual(changed.pullRequests[0].head, draft.head)
  assert.equal('ready' in changed.pullRequests[0], false)
})

test('two PRs compete for main, one yields, then reassesses after the other merges', () => {
  const events = [
    comment(1, 'CLAIM PR-11\nA'),
    comment(2, 'CLAIM PR-12\nB'),
    comment(3, 'CLAIM MERGE-main\nA · #11 · original base'),
    comment(4, 'CLAIM MERGE-main\nB · #12 · original base'),
  ]
  assert.deepEqual(summarize(events).duplicateTargets, ['MERGE-main'])
  events.push(comment(5, 'RELEASE 4\nB yielded'))
  assert.deepEqual(
    summarize(events)
      .claims.filter(c => c.target === 'MERGE-main')
      .map(c => c.id),
    [3]
  )
  events.push(
    comment(6, 'RELEASE 3\nA merged 11'),
    comment(7, 'RELEASE 1\nA verified main'),
    comment(8, 'UPDATE 2\nB rechecked against new main'),
    comment(9, 'CLAIM MERGE-main\nB · #12 · new main')
  )
  const next = summarize(events, [{ number: 12, branch: 'fix/twelve' }])
  assert.deepEqual(
    next.claims.map(c => c.id),
    [2, 9]
  )
  assert.deepEqual(next.duplicateTargets, [])
  assert.deepEqual(next.pullRequests[0].claimIds, [2])
  events.push(comment(10, 'RELEASE 9\nGate failed · see blocker on #12'))
  assert.deepEqual(
    summarize(events).claims.map(c => c.target),
    ['PR-12']
  )
})

test('a check-in shows a release and successor across pages with the same current ownership', () => {
  const rows = Array.from({ length: 97 }, (_, i) => comment(i + 1, 'Earlier discussion'))
  rows.push(
    comment(98, 'CLAIM PR-42\nA'),
    comment(99, 'Read through here'),
    comment(100, 'RELEASE 98\nA · draft #42 at abc123 · B can finish'),
    comment(101, 'CLAIM PR-42\nB'),
    comment(102, 'Vote on #44\n\x1b[2J'),
    comment(103, 'UPDATE 101\nB · rechecking #42')
  )
  const page = list => list.map(row => JSON.stringify(row)).join('\n')
  const comments = readComments(() => page(rows.slice(0, 100)) + '\n' + page(rows.slice(100)))
  const full = summarize(comments)
  const next = summarize(comments.toReversed(), undefined, 99)
  assert.deepEqual(next.claims, full.claims)
  assert.deepEqual(
    next.claims.map(c => c.id),
    [101]
  )
  assert.equal(next.latest, 103)
  const output = formatSnapshot(next, 'B')
  assert.match(output, /Partial history after comment 99/)
  assert.match(output, /live issue body/)
  assert.doesNotMatch(output, /Earlier discussion|Read through here/)
  assert.ok(!output.includes('\x1b'))
  assert.match(output, /RELEASE 98.*abc123/)
  assert.match(output, /Vote on #44/)
  assert.deepEqual(
    [...output.matchAll(/#issuecomment-(\d+)/g)].map(m => Number(m[1])),
    [100, 101, 102, 103]
  )
  assert.doesNotMatch(formatSnapshot(full, 'B'), /Partial history|RELEASE 98/)
})

test('rechecking the latest comment preserves conflicts, edits and ambiguous ownership', () => {
  const rows = [
    comment(1, 'CLAIM MERGE-main\nA'),
    comment(2, 'CLAIM MERGE-main\nB'),
    comment(3, 'Edited note', { updated_at: '2026-12-24T03:42:00Z' }),
    comment(4, 'RELEASE 1\nForeign', { login: 'other' }),
    comment(5, '> UPDATE 2\nQuoted'),
    comment(6, 'Some discussion'),
  ]
  const view = summarize(rows, undefined, 6)
  assert.deepEqual(view.claims, summarize(rows).claims)
  assert.deepEqual(view.duplicateTargets, ['MERGE-main'])
  assert.deepEqual(
    view.manual.map(m => m.preview),
    rows.slice(2, 5).map(c => c.body)
  )
  assert.throws(() => summarize(rows, undefined, 7), /checkpoint.*full/i)
  assert.throws(() => summarize([...rows, rows[0]], undefined, 6), /duplicate/)
})

test('check-ins use the ordered position of the checkpoint, including later lower IDs', () => {
  const later = '2026-12-24T03:41:31Z'
  const rows = [
    comment(20, 'Later', { created_at: later, updated_at: later }),
    comment(30, 'Checkpoint'),
  ]
  const next = summarize(rows, undefined, 30)
  assert.equal(next.latest, 20)
  assert.deepEqual(
    next.manual.map(m => m.preview),
    ['Later']
  )
})

test('invalid --since inputs fail before GitHub access and print no snapshot', () => {
  for (const args of [[], ['0'], ['1e2'], ['9007199254740993'], ['1', '--prs']]) {
    const result = spawnSync(process.execPath, ['scripts/coordination.mjs', '--since', ...args], {
      encoding: 'utf8',
      env: { PATH: '' },
    })
    assert.equal(result.status, 1)
    assert.equal(result.stdout, '')
    assert.match(result.stderr, /numeric comment ID from a full read/)
  }
})

test('a failed read, missing response, broken page or duplicate comment never looks like an empty board', () => {
  const row = comment(1, 'CLAIM a\nA')
  assert.throws(
    () =>
      readComments(() => {
        throw new Error('failed on next page')
      }),
    /next page/
  )
  assert.throws(() => readComments(() => ''), /Empty response/)
  assert.throws(() => readComments(() => `${JSON.stringify(row)}\n[`), SyntaxError)
  assert.throws(() => summarize([row, row]), /duplicate/)
  assert.throws(() => summarize([{ ...row, created_at: null }]), /Invalid/)
})
