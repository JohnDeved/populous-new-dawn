import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { BROWSER_REPORT_JOB_LOG_LIMIT, GitHubReader } from '../scripts/integration-queue/github.mjs'
import { inspectBrowserReport } from '../scripts/integration-queue/browser-report-attestation.mjs'
import contract from '../scripts/integration-queue/browser-report-contract.json' with { type: 'json' }
import { metrics, shards, strata } from '../scripts/browser-performance/snapshot-protocol.mjs'

const repo = 'JohnDeved/populous-new-dawn'
const main = 'a'.repeat(40), head = 'b'.repeat(40), candidate = 'c'.repeat(40), reportHead = 'd'.repeat(40)
const snap = 'd'.repeat(64)
const sh = value => createHash('sha256').update(value).digest('hex')
const gitHash = bytes => createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex')
const expected = { prNumber: 1305, sourceRunId: 12340, reporterRunId: 12341 }
const opts = ['--pr', '1305', '--source-run', '12340', '--reporter-run', '12341']
const bench = '.github/workflows/browser-performance.yml'
const report = '.github/workflows/browser-performance-report.yml'
const producerSteps = ['Check out trusted exact base and common harness',
  'Check out exact unmerged PR head as build input only', 'Run sequential paired fresh browsers on this runner',
  'Retain bounded reporter input separately from raw evidence']
const reporterSteps = ['Check out trusted default-branch reporter only', 'Set up Node without dependencies or caches',
  'Validate bounded data and update one informational bot comment']
const benchmarkBytes = readFileSync(new URL('../' + bench, import.meta.url))
const ts = '2026-12-01T02:01:15Z', reportStart = '2026-12-01T02:10:00Z'
const complete = { status: 'completed', conclusion: 'success' }

function fixture() {
  const rows = {}, calls = []
  const set = (k, v) => (rows[k] = v)
  const pr = set('pulls/1305', { number: 1305, state: 'open',
    base: { ref: 'main', sha: main, repo: { full_name: repo, id: 789 } },
    head: { sha: head, repo: { full_name: repo, id: 789 } },
    labels: [{ name: 'bpatt-v1:' + head }] })
  const repository = { full_name: repo, id: 789 }
  set('actions/workflows/browser-performance.yml', { id: 91, path: bench, name: 'Browser performance comparison' })
  set('actions/workflows/browser-performance-report.yml', { id: 92, path: report, name: 'Browser performance report' })
  const run = set('actions/runs/12340', { id: 12340, run_attempt: 2, workflow_id: 91,
    path: bench, event: 'pull_request', head_sha: head, head_repository: repository, repository, ...complete,
    run_started_at: ts, pull_requests: [{ number: 1305, base: { repo: repository } }] })
  set('actions/runs/12340/attempts/2', structuredClone(run))
  const reporter = set('actions/runs/12341', { id: 12341, run_attempt: 1, workflow_id: 92,
    path: report, event: 'workflow_run', head_sha: reportHead, head_repository: repository, repository, head_branch: 'main',
    ...complete, run_started_at: reportStart })
  set('actions/runs/12341/attempts/1', structuredClone(reporter))
  const job = (id, name, r, steps) => ({ id, name, run_id: r.id, run_attempt: r.run_attempt, head_sha: r.head_sha, ...complete,
    completed_at: r === run ? '2026-12-01T02:09:00Z' : '2026-12-01T02:10:30Z',
    steps: steps.map(name => ({ name, ...complete })) })
  const list = (key, values) => ({ total_count: values.length, [key]: values })
  const reportJobs = set('actions/runs/12341/attempts/1/jobs?per_page=100', list('jobs', [job(413, 'report', reporter, reporterSteps)]))
  const producerJobs = set('actions/runs/12340/attempts/2/jobs?per_page=100',
    list('jobs', ['world', 'recovery'].map((shard, i) => job(411 + i, 'Informational browser performance (' + shard + ')', run, producerSteps))))
  const runs = set('actions/workflows/91/runs?event=pull_request&head_sha=' + head + '&per_page=100',
    list('workflow_runs', [structuredClone(run)]))
  const branches = set('branches/main', { name: 'main', commit: { sha: main } })
  const entries = Object.entries(contract.reporterBlobs).map(([path, sha]) => ({ path, sha, type: 'blob', mode: '100644' }))
  const commit = (sha, tree, parents = []) => set('git/commits/' + sha, { sha, tree: { sha: tree }, parents: parents.map(sha => ({ sha })) })
  const gitTree = (sha, values) => set('git/trees/' + sha + '?recursive=1', { sha, truncated: false, tree: values })
  commit(contract.reviewedReporter, contract.reviewedTree)
  const runningReporterTree = '1'.repeat(40), baseTree = '2'.repeat(40), headTree = '3'.repeat(40)
  commit(reportHead, runningReporterTree); gitTree(runningReporterTree, entries)
  const input = (path, bytes) => {
    const sha = gitHash(bytes)
    set('contents/' + path + '?ref=' + main, { type: 'file', path, sha, size: bytes.length, encoding: 'base64', content: bytes.toString('base64') })
    return { path, sha, type: 'blob', mode: '100644' }
  }
  const data = contract.harness.map(path => [path, Buffer.from('fixture bytes for ' + path)])
  const benchTree = [input(bench, benchmarkBytes), ...data.map(([path, bytes]) => input(path, bytes))]
  commit(main, baseTree, [reportHead]); gitTree(baseTree, benchTree)
  commit(head, headTree); const measured = gitTree(headTree, structuredClone(benchTree))
  commit(candidate, headTree, [main, head])
  const trigger = { kind: 'populous-browser-performance-trigger', version: 1, reporterRepository: repo,
    provenance: 'workflow-run-event', admission: 'not-established', eventRunId: 12340, eventRunAttempt: 2,
    eventHeadSha: head, eventPrNumber: 1305 }
  const statement = {
    kind: 'populous-browser-performance-report-attestation', version: 1, scope: 'bounded-report-pair-only',
    identity: { repository: repo, prNumber: 1305, headSha: head, baseSha: main, harnessSha: main, runId: 12340, runAttempt: 2 },
    workflowId: 91, workflowPath: bench, runStartedAt: ts,
    benchmarkWorkflowSha256: sh(benchmarkBytes), protocolSha256: contract.protocolSha256,
    checkedHarnessFilesSha256: sh(JSON.stringify(data.map(([path, bytes]) => [path, sh(bytes)]))),
    snapshotSha256: snap, producerJobs: [{ shard: 'world', jobId: 411 }, { shard: 'recovery', jobId: 412 }],
    inputs: ['world', 'recovery'].map((shard, i) => ({ shard, artifactId: 301 + i, name: 'browser-performance-report-12340-2-' + shard,
      size: 8948 + i, archiveSha256: String(i + 1).repeat(64), reportSha256: '4'.repeat(64), runtimeSha256: '5'.repeat(64) })),
    classifications: Object.entries(shards).flatMap(([shard, phases]) => phases.flatMap(phase =>
      strata.flatMap(stratum => Object.keys(metrics).map(metric => [shard, phase, stratum, metric, 'unknown', 'unknown'])))),
  }
  statement.classifications.find(row => row[1] === 'native-hover' && row[2] === 'first' && row[3] === 'nativeKey')[4] = 'possible-regression'
  statement.classifications.find(row => row[3] === 'simulation')[4] = 'not-measured-paused'
  statement.classifications.find(row => row[3] === 'model')[5] = 'observation-only-unverified-nonterrain-inputs'
  const artifacts = set('actions/runs/12340/artifacts?per_page=100', list('artifacts', statement.inputs.map(input => ({
    id: input.artifactId, name: input.name, size_in_bytes: input.size, digest: 'sha256:' + input.archiveSha256,
    expired: false, workflow_run: { id: 12340, head_sha: head, repository_id: 789, head_repository_id: 789 },
  }))))
  for (const row of artifacts.artifacts) set('actions/artifacts/' + row.id, structuredClone(row))
  const logPath = 'actions/jobs/413/logs'
  const lines = (digest = sh(JSON.stringify(statement))) => [
    '[command]/usr/bin/git log -1 --format=%H', reportHead, '##[group]Removing auth', '##[endgroup]',
    '##[group]Run node scripts/browser-performance/reporter.mjs', 'node scripts/browser-performance/reporter.mjs', '##[endgroup]',
    JSON.stringify(trigger), JSON.stringify({ sha256: digest, attestation: statement }),
    '{"status":"skipped-no-signal","complete":true,"missing":[]}',
  ].map((line, i) => '2026-12-01T02:10:12.' + (1000000 + i) + 'Z ' + line).join('\n') + '\n'
  const resync = (digest) => set(logPath, lines(digest))
  resync()
  const addRun = (fields, attempt = fields) => {
    const r = { ...structuredClone(run), ...fields }
    runs.workflow_runs.push(r); runs.total_count++
    set('actions/runs/' + r.id + '/attempts/' + r.run_attempt, { ...r, ...attempt })
    return r
  }
  const reader = new GitHubReader({ execute(file, args, _cwd, limit) {
    assert.equal(file, 'gh')
    assert.deepEqual(args.slice(0, 5), ['api', '--hostname', 'github.com', '--method', 'GET'])
    const key = args[5].slice(('repos/' + repo + '/').length)
    assert.equal(args[5], 'repos/' + repo + '/' + key)
    assert.ok(!/\/zip$/.test(key), key)
    assert.ok(Object.hasOwn(rows, key), 'Unexpected GET ' + key)
    assert.deepEqual(args.slice(6), [])
    assert.equal(limit, key.endsWith('/logs') ? BROWSER_REPORT_JOB_LOG_LIMIT : undefined)
    calls.push(key)
    const value = rows[key]
    const payload = typeof value === 'function' ? value() : value
    return typeof payload === 'string' ? payload : JSON.stringify(payload)
  } })
  return { rows, reader, calls, pr, run, reporter, reportJobs, producerJobs, runs, branches, entries, measured, trigger,
    statement, resync, artifacts, addRun, logPath }
}
const inspect = (f, extra = {}) => inspectBrowserReport({ reader: f.reader, ...expected, ...extra })
test('authenticates exactly two report artifacts and retains actual informational classifications', () => {
  const f = fixture(), value = inspect(f)
  assert.equal(value.status, 'authenticated-report-observation')
  assert.equal(value.snapshotMatchesSuppliedPin, null)
  assert.equal(value.attestation.snapshotSha256, snap)
  assert.equal(value.rawBrowserEvidenceVerified, false)
  assert.equal(value.candidateSourceTreeEquivalence, null)
  assert.deepEqual(value.attestation.classifications, f.statement.classifications)
  assert.ok(f.calls.includes('actions/jobs/413/logs'))
  assert.ok(f.calls.includes('actions/artifacts/301') && f.calls.includes('actions/artifacts/302'))
  assert.equal(f.calls.filter(k => k === 'pulls/1305').length, 2)
  assert.equal(f.calls.filter(k => k === 'branches/main').length, 2)
  assert.ok(f.calls.every(k => !/\/zip|contents\/.*\?ref=[^a-f0-9]/.test(k)))
})
test('independent snapshot and same-tree association do not claim measured synthetic execution', () => {
  const value = inspect(fixture(), { snapshotSha256: snap, candidateSha: candidate })
  assert.equal(value.snapshotMatchesSuppliedPin, true)
  assert.deepEqual(value.candidateSourceTreeEquivalence, { candidateSha: candidate,
    treeSha: '3'.repeat(40), measuredCommit: head, syntheticExecutionVerified: false })
  assert.throws(() => inspect(fixture(), { snapshotSha256: 'a'.repeat(64) }), /Independent snapshot/)
  const f = fixture()
  f.rows['git/commits/' + candidate].tree.sha = 'f'.repeat(40)
  assert.throws(() => inspect(f, { candidateSha: candidate }), /source trees differ/)
})
const negatives = [
  ['malformed or absent attestation despite a quiet successful reporter', f => {
    f.rows[f.logPath] = f.rows[f.logPath].split('\n').filter(line => !line.includes(f.statement.kind)).join('\n')
  }, /exactly one bound trigger and attestation/],
  ['duplicate log records', f => { f.rows[f.logPath] += f.rows[f.logPath].split('\n').find(line => line.includes(f.statement.kind)) + '\n' },
    /exactly one bound trigger/],
  ['non-canonical log JSON fails closed', f => {
    f.rows[f.logPath] = f.rows[f.logPath].replace('"sha256":', '"sha256": ')
  }, /Noncanonical/],
  ['invalid digest even with a successful job and authenticated metadata', f => f.resync('0'.repeat(64)), /digest mismatch/],
  ['validly re-digested nonreport scope', f => { f.statement.scope = 'raw-browser'; f.resync() }, /Unrecognized report-only/],
  ['different trigger attempt', f => { f.trigger.eventRunAttempt = 1; f.resync() }, /different producer event/],
  ['different current label', f => { f.pr.labels = [] }, /opt-in missing/],
  ['different advertised base', f => { f.statement.identity.baseSha = head; f.resync() }, /exact PR head\/base\/attempt/],
  ['changed current branch', f => { f.branches.commit.sha = head }, /default branch tip/],
  ['reporter only on unrelated side history', f => { f.rows['git/commits/' + main].parents = [{ sha: head }, { sha: reportHead }] }, /first-parent history/],
  ['changed reporter tree', f => { f.entries[0].sha = head }, /Unreviewed executing reporter input/],
  ['wrong authenticated checkout log', f => { f.rows[f.logPath] = f.rows[f.logPath].replace(reportHead, main) }, /Exact trusted reporter checkout/],
  ['reporting job missing trusted Node step', f => { f.reportJobs.jobs[0].steps.splice(1, 1) }, /Unproved job step/],
  ['producer upload step skipped', f => { f.producerJobs.jobs[1].steps.at(-1).conclusion = 'skipped' }, /Unproved job step/],
  ['cohort 4 report before the common Load selection input', f => {
    f.statement.protocolSha256 = '0f2b061741985a1a27ef609ca3989e8d2b2c469e474411ca9e6d631c467cc855'
    f.resync()
  }, /Snapshot protocol mismatch/],
  ['other detector protocol', f => { f.statement.protocolSha256 = snap; f.resync() }, /Snapshot protocol mismatch/],
  ['malformed snapshot digest without independent input', f => { f.statement.snapshotSha256 = '0'; f.resync() }, /Invalid snapshot/],
  ['ineligible observation relabeled a regression', f => {
    f.statement.classifications.find(r => r[3] === 'simulation')[5] = 'possible-regression'; f.resync()
  }, /ineligible performance classification/],
  ['missing cell cannot turn quiet classifications into blanket pass', f => { f.statement.classifications.pop(); f.resync() }, /Incomplete classification/],
  ['mismatched report artifact digest', f => { f.rows['actions/artifacts/302'].digest = 'sha256:' + snap }, /metadata mismatch/],
  ['missing listed report artifact workflow head', f => { delete f.artifacts.artifacts[0].workflow_run.head_sha }, /metadata mismatch/],
  ['explicitly expired direct report artifact lookup', f => { f.rows['actions/artifacts/301'].expired = true }, /metadata mismatch/],
  ['inconsistent source inventory', f => { f.runs.total_count++ }, /Incomplete GitHub workflow_runs inventory/],
  ['unassociated newer same-head run', f => f.addRun({ id: 12342, pull_requests: [] }), /Ambiguous source run association/],
  ['malformed newer same-head run cannot masquerade as an unrelated PR', f => f.addRun({
    id: 12342, status: 'queued', conclusion: null, pull_requests: [{ number: 0 }],
  }), /Ambiguous source run association/],
  ['positive unrelated PR number without a base repo', f => f.addRun({
    id: 12342, status: 'queued', conclusion: null, pull_requests: [{ number: 1306 }],
  }), /Ambiguous source run association/],
  ['unrelated PR number names a foreign repository', f => f.addRun({
    id: 12342, status: 'queued', conclusion: null, pull_requests: [{ number: 1306, base: { repo: { id: 790 } } }],
  }), /Ambiguous source run association/],
  ['duplicate unrelated PR association remains ambiguous', f => f.addRun({
    id: 12342, status: 'queued', conclusion: null, pull_requests: [1306, 1306].map(number => ({ number, base: { repo: { id: 789 } } })),
  }), /Ambiguous source run association/],
  ['changed head harness', f => { f.measured.tree[3].sha = head }, /Candidate changed trusted browser input/],
  ['overwritten listed BASE bytes', f => {
    const row = f.rows['contents/' + contract.harness[0] + '?ref=' + main]
    row.content = Buffer.from('f'.repeat(row.size)).toString('base64')
  }, /bind to Git tree/],
  ['same run newer attempt', f => { f.runs.workflow_runs[0].run_attempt++ }, /absent, retried, or changed/],
  ['higher numeric run in progress', f => f.addRun({ id: 12342, run_attempt: 1, status: 'queued', conclusion: null }), /superseded/],
  ['later actual lower numeric rerun', f => f.addRun({ id: 12301, run_attempt: 3, run_started_at: '2026-12-01T02:02:15Z' }), /superseded/],
  ['equal second lower numeric rerun', f => f.addRun({ id: 12301, run_attempt: 3 }), /chronology ambiguous/],
  ['lower-ID metadata ambiguity between inventory and exact attempt', f => f.addRun(
    { id: 12301, run_attempt: 3, run_started_at: '2026-12-01T02:00:15Z' }, { run_started_at: '2026-12-01T02:05:15Z' }
  ), /Ambiguous source attempt/],
  ['late current PR mutation', f => {
    let first = true
    f.rows['pulls/1305'] = () => { if (first) { first = false; return f.pr } return { ...f.pr, state: 'closed' } }
  }, /Readback is stale/],
]
for (const [name, set, error] of negatives) test('withholds: ' + name, () => {
  const f = fixture(); set(f); assert.throws(() => inspect(f), error)
})
test('a well-formed new workflow only associated to a different PR does not supersede', () => {
  const f = fixture()
  f.addRun({ id: 12342, status: 'queued', conclusion: null, pull_requests: [
    { number: 1306, base: { repo: { id: 789 } } }, { number: 1307, base: { repo: { id: 789 } } },
  ] })
  assert.equal(inspect(f).status, 'authenticated-report-observation')
  assert.ok(!f.calls.includes('actions/runs/12342/attempts/2'))
})
test('corroborates an actually earlier lower numeric rerun instead of rejecting all retries', () => {
  const f = fixture()
  f.addRun({ id: 12301, run_attempt: 3, run_started_at: '2026-12-01T02:00:15Z' })
  assert.equal(inspect(f).status, 'authenticated-report-observation')
  assert.ok(f.calls.includes('actions/runs/12301/attempts/3'))
})
test('browser report log transport rejects nonnumeric routes and oversized output', () => {
  const calls = []
  const reader = new GitHubReader({ execute(_file, args, _cwd, limit) {
    calls.push(args)
    assert.equal(limit, BROWSER_REPORT_JOB_LOG_LIMIT)
    return 'x'.repeat(limit + 1)
  } })
  for (const bad of ['413', '413/logs', '413?x', 0, -1, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1])
    assert.throws(() => reader.browserReportJobLog(bad), /Invalid numeric/)
  assert.equal(calls.length, 0)
  assert.throws(() => reader.browserReportJobLog(413), /Missing\/oversized/)
  assert.deepEqual(calls, [['api', '--hostname', 'github.com', '--method', 'GET', 'repos/' + repo + '/actions/jobs/413/logs']])
})
test('installed gh accepts the standard numeric log argument shape without authentication or network', t => {
  const version = spawnSync('gh', ['--version'], { encoding: 'utf8' })
  if (version.error?.code === 'ENOENT') { t.skip('optional installed gh capability check'); return }
  assert.equal(version.status, 0, version.stderr)
  const args = ['api', '--hostname', 'github.com', '--method', 'GET', 'repos/' + repo + '/actions/jobs/413/logs']
  const help = spawnSync('gh', [...args, '--help'], { encoding: 'utf8', timeout: 10_000 })
  assert.equal(help.status, 0, help.stderr)
  assert.match(help.stdout, /--hostname/)
  assert.match(help.stdout, /--method/)
})
test('production CLI only uses authenticated GET abstraction, exits zero or fails closed', () => {
  const bin = mkdtempSync(join(tmpdir(), 'populous-report-cli-'))
  try {
    const path = join(bin, 'gh')
    writeFileSync(path, '#!' + process.execPath + '\n' +
      "const args = process.argv.slice(2), fs = require('node:fs'); " +
      "const route = args[5]?.split('/').slice(3).join('/'); " +
      "if (args.slice(0, 5).join(' ') !== 'api --hostname github.com --method GET' || !args[5]?.startsWith('repos/JohnDeved/populous-new-dawn/') || /\\/zip$/.test(route)) process.exit(66); " +
      "let data = JSON.parse(fs.readFileSync(process.env.TEST_TRANSCRIPT, 'utf8'))[route]; " +
      "if (data === undefined || args.length !== 6) process.exit(67); " +
      "process.stdout.write(typeof data === 'string' ? data : JSON.stringify(data));\n", { mode: 0o700 })
    const transcript = join(bin, 'transcript.json')
    const f = fixture()
    writeFileSync(transcript, JSON.stringify(f.rows))
    const cli = fileURLToPath(new URL('../scripts/integration-queue/browser-report-attestation.mjs', import.meta.url))
    const env = { ...process.env, PATH: bin + ':' + process.env.PATH, TEST_TRANSCRIPT: transcript }
    const invoke = argv => spawnSync(process.execPath, [cli, ...argv], { env, encoding: 'utf8', timeout: 30_000 })
    const code = invoke([...opts, '--snapshot-sha256', snap])
    assert.equal(code.status, 0, code.stderr + code.stdout)
    assert.equal(JSON.parse(code.stdout).snapshotMatchesSuppliedPin, true)
    const invalid = invoke([...opts, '--snapshot-sha256', 'a'.repeat(64)])
    assert.equal(invalid.status, 1, invalid.stderr)
    assert.equal(JSON.parse(invalid.stdout).status, 'withheld')
    assert.equal(invoke([...opts, '--allow-zip', 'true']).status, 1)
  } finally {
    rmSync(bin, { recursive: true, force: true })
  }
})
