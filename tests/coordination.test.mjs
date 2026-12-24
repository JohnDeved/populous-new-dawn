import assert from 'node:assert/strict'
import test from 'node:test'
import { readComments, summarize } from '../scripts/coordination.mjs'

const time = '2026-12-24T03:41:30Z'
const comment = (id, body, props) => ({
  id,
  body,
  login: 'shared',
  created_at: time,
  updated_at: time,
  ...props,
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
  assert.deepEqual(race.duplicateBranches, ['fix/help'])
  const later = { created_at: '2026-12-24T03:41:31Z', updated_at: '2026-12-24T03:41:31Z' }
  const result = summarize([comment(20, 'RELEASE 8019341551\nB yielded', later), first, second])
  assert.deepEqual(
    result.claims.map(record => record.id),
    [8019341550]
  )
  assert.deepEqual(result.duplicateBranches, [])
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
