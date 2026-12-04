// Standalone, read-only inspection. No integration policy or raw artifact gates use this.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { BROWSER_REPORT_JOB_LOG_LIMIT, GitHubReader } from './github.mjs'
import { REPO } from './policy.mjs'
import { metrics, shards, strata, protocolHash, maxReportBytes, eligibility } from '../browser-performance/snapshot-protocol.mjs'
import contract from './browser-report-contract.json' with { type: 'json' }

const sourceFile = 'browser-performance.yml'
const reportFile = 'browser-performance-report.yml'
const pathFor = name => '.github/workflows/' + name
const reportKind = 'populous-browser-performance-report-attestation'
const triggerKind = 'populous-browser-performance-trigger'
const scope = 'bounded-report-pair-only'
const id = value => Number.isSafeInteger(value) && value > 0
const hex = (n, value) => typeof value === 'string' && value.length === n && /^[a-f0-9]+$/.test(value)
const oid = value => hex(40, value)
const digest = value => hex(64, value)
const hash = value => createHash('sha256').update(value).digest('hex')
const require = (condition, message) => assert.ok(condition, message)
const same = (a, b, message) => assert.deepEqual(a, b, message)
const keys = (value, names, message = 'Unexpected receipt fields') => {
  require(value && typeof value === 'object' && !Array.isArray(value), message)
  same(Object.keys(value).sort(), [...names].sort(), message)
}
const date = value => {
  require(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value), 'Missing canonical attempt time')
  const time = Date.parse(value)
  require(Number.isFinite(time) && new Date(time).toISOString() === value.replace('Z', '.000Z'), 'Invalid attempt time')
  return time
}
const inventory = (object, key, limit) => {
  const entries = object?.[key]
  require(Array.isArray(entries) && Number.isSafeInteger(object.total_count) &&
    object.total_count === entries.length && entries.length <= limit, 'Incomplete GitHub ' + key + ' inventory')
  require(entries.every(e => id(e?.id)) && new Set(entries.map(e => e.id)).size === entries.length,
    'Ambiguous GitHub ' + key + ' IDs')
  return entries
}
const completed = value => value?.status === 'completed' && value.conclusion === 'success'
const reportSteps = [
  'Check out trusted default-branch reporter only',
  'Set up Node without dependencies or caches',
  'Validate bounded data and update one informational bot comment',
]
const producerSteps = [
  'Check out trusted exact base and common harness',
  'Check out exact unmerged PR head as build input only',
  'Run sequential paired fresh browsers on this runner',
  'Retain bounded reporter input separately from raw evidence',
]

function validateJob(job, expectedName, run, steps) {
  require(job?.name === expectedName && job.run_id === run.id &&
    job.run_attempt === run.run_attempt && job.head_sha === run.head_sha && completed(job),
  'Wrong job, attempt or conclusion')
  require(Array.isArray(job.steps) && job.steps.length <= 100, 'Unbounded/missing job steps')
  for (const name of steps) {
    const matches = job.steps.filter(step => step.name === name)
    require(matches.length === 1 && completed(matches[0]), 'Unproved job step: ' + name)
  }
  return date(job.completed_at)
}

function payloads(log, head) {
  require(typeof log === 'string' && Buffer.byteLength(log) <= BROWSER_REPORT_JOB_LOG_LIMIT, 'Missing/oversized authenticated job log')
  const timestamp = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?Z /
  const lines = log.split(/\r?\n/).map(line => ({ timed: timestamp.test(line), body: line.replace(timestamp, '') }))
  const checkout = lines.flatMap(({ timed, body }, i) =>
    timed && /^\[command\](?:\/usr\/bin\/)?git log -1 --format=%H$/.test(body) ? [i] : [])
  require(checkout.length === 1 && lines[checkout[0] + 1]?.timed &&
    lines[checkout[0] + 1].body === head, 'Exact trusted reporter checkout not in authenticated job log')
  const step = lines.flatMap(({ timed, body }, i) =>
    timed && /^##\[group\]Run node scripts\/browser-performance\/reporter\.mjs$/.test(body) ? [i] : [])
  require(step.length === 1 && step[0] > checkout[0], 'Trusted reporter entry point not in authenticated job log')
  const found = lines.flatMap(({ timed, body }, i) =>
    body.includes('"' + reportKind + '"') || body.includes('"' + triggerKind + '"') ? [{ timed, body, i }] : [])
  require(found.length === 2 && found.every(line => line.timed && line.i > step[0]),
    'Expected exactly one bound trigger and attestation')
  return found.map(({ body }) => {
    require(body[0] === '{' && Buffer.byteLength(body) <= 24_200, 'Unbounded or unstructured receipt')
    const value = JSON.parse(body)
    require(JSON.stringify(value) === body, 'Noncanonical or duplicate receipt fields')
    return value
  })
}

function validateClassifications(rows) {
  require(Array.isArray(rows), 'Missing classification rows')
  const expected = Object.entries(shards).flatMap(([shard, phases]) => phases.flatMap(phase =>
    strata.flatMap(stratum => Object.keys(metrics).map(metric => [shard, phase, stratum, metric]))))
  const statuses = ['unknown', 'noisy', 'within-noise', 'possible-improvement', 'possible-regression',
    'environment-mismatch', 'geometry-input-mismatch', 'workload-mismatch', 'incomplete-cohort',
    'unsupported-source-contract', 'incomplete']
  require(rows.length === expected.length, 'Incomplete classification rows')
  for (const [i, row] of rows.entries()) {
    require(Array.isArray(row) && row.length === 6, 'Invalid classification row')
    same(row.slice(0, 4), expected[i], 'Unexpected or repeated classification cell')
    const [,, stratum, metric] = expected[i]
    const allowed = eligibility(row[1], stratum, metric)
    for (const status of row.slice(4)) require(
      (status === allowed && allowed.startsWith('observation-only-')) ||
      (status === allowed && allowed === 'not-measured-paused') ||
      (statuses.includes(status) && (!status.startsWith('possible-') || allowed === 'terrain-input-matched')),
    'Unexpected or ineligible performance classification')
  }
}

export function inspectBrowserReport({ reader, prNumber, sourceRunId, reporterRunId, snapshotSha256, candidateSha }) {
  require([prNumber, sourceRunId, reporterRunId].every(id) && sourceRunId !== reporterRunId, 'Invalid PR or run IDs')
  require(snapshotSha256 === undefined || digest(snapshotSha256), 'Invalid independently expected snapshot SHA-256')
  require(candidateSha === undefined || oid(candidateSha), 'Invalid synthetic candidate SHA')
  same(protocolHash(), contract.protocolSha256, 'Inspected source does not implement the reviewed snapshot protocol')
  const get = suffix => reader.get('repos/' + REPO + '/' + suffix)
  const run = n => get('actions/runs/' + n)
  const attempt = r => get('actions/runs/' + r.id + '/attempts/' + r.run_attempt)
  const jobs = r => inventory(get('actions/runs/' + r.id + '/attempts/' + r.run_attempt + '/jobs?per_page=100'), 'jobs', 2)
  const sourceWorkflow = get('actions/workflows/' + sourceFile)
  const reportWorkflow = get('actions/workflows/' + reportFile)
  for (const [workflow, file, name] of [
    [sourceWorkflow, sourceFile, 'Browser performance comparison'],
    [reportWorkflow, reportFile, 'Browser performance report'],
  ]) require(id(workflow?.id) && workflow.path === pathFor(file) && workflow.name === name, 'Untrusted workflow identity')
  require(sourceWorkflow.id !== reportWorkflow.id, 'Untrusted workflow IDs')
  const pr = () => get('pulls/' + prNumber)
  const pull = pr()
  const { base, head } = pull
  require(pull.number === prNumber && pull.state === 'open' && oid(base?.sha) && oid(head?.sha) &&
    base.ref === 'main' && base.repo?.full_name === REPO && id(base.repo.id) && id(head.repo?.id),
  'Expected current open main-targeting PR')
  const label = 'bpatt-v1:' + head.sha
  const current = p => p?.number === prNumber && p.state === 'open' && p.base?.ref === 'main' &&
    p.base.repo?.id === base.repo.id && p.base.repo.full_name === REPO && p.base.sha === base.sha &&
    p.head?.sha === head.sha && p.head.repo?.id === head.repo.id &&
    Array.isArray(p.labels) && p.labels.some(value => value?.name === label)
  require(current(pull), 'Exact-head attestation opt-in missing')
  const common = (value, runId, workflow, event) => value?.id === runId && id(value.run_attempt) &&
    value.repository?.full_name === REPO && value.repository.id === base.repo.id &&
    value.workflow_id === workflow.id && value.path === workflow.path && value.event === event
  const sourceShape = (value, runId) => common(value, runId, sourceWorkflow, 'pull_request') &&
    value.head_sha === head.sha && value.head_repository?.id === head.repo.id &&
    Array.isArray(value.pull_requests) && value.pull_requests.length === 1 &&
    value.pull_requests[0]?.number === prNumber && value.pull_requests[0]?.base?.repo?.id === base.repo.id
  const reportShape = value => common(value, reporterRunId, reportWorkflow, 'workflow_run') &&
    value.head_branch === 'main' && oid(value.head_sha) &&
    value.head_repository?.full_name === REPO && value.head_repository.id === base.repo.id
  const source = run(sourceRunId), reporter = run(reporterRunId)
  require(sourceShape(source, sourceRunId) && completed(source), 'Source is not a completed, successful current-head comparison')
  require(reportShape(reporter) && completed(reporter), 'Reporter is not a successful trusted default-branch workflow run')
  const sourceStart = date(source.run_started_at), reporterStart = date(reporter.run_started_at)
  const stable = (a, b) => a.run_attempt === b.run_attempt && a.head_sha === b.head_sha &&
    a.status === b.status && a.conclusion === b.conclusion && date(a.run_started_at) === date(b.run_started_at)
  const verifySourceAttempt = (listed, retry = false) => {
    const value = attempt(listed)
    require(sourceShape(value, listed.id) && stable(value, listed) &&
      (retry ? value.status === 'completed' : completed(value)), 'Ambiguous source attempt chronology')
  }
  verifySourceAttempt(source)
  const reportAttempt = attempt(reporter)
  require(reportShape(reportAttempt) && stable(reportAttempt, reporter), 'Ambiguous reporter attempt')
  const reportJobs = jobs(reporter)
  require(reportJobs.length === 1, 'Expected exactly one trusted reporter job')
  const reportJob = reportJobs[0]
  validateJob(reportJob, 'report', reporter, reportSteps)
  const producerJobs = jobs(source)
  const shardNames = Object.keys(shards)
  require(producerJobs.length === shardNames.length, 'Missing producer job')
  const owners = shardNames.map(shard => {
    const name = 'Informational browser performance (' + shard + ')'
    const job = producerJobs.find(x => x.name === name)
    require(validateJob(job, name, source, producerSteps) <= reporterStart, 'Reporter predates the producer')
    return { shard, jobId: job.id }
  })

  const commits = new Map(), treeCache = new Map()
  function commit(sha) {
    if (!commits.has(sha)) commits.set(sha, reader.commit(sha))
    return commits.get(sha)
  }
  function tree(sha) {
    const treeSha = commit(sha).tree
    if (treeCache.has(treeSha)) return treeCache.get(treeSha)
    const value = get('git/trees/' + treeSha + '?recursive=1')
    require(value?.sha === treeSha && value.truncated === false && Array.isArray(value.tree) && value.tree.length <= 100_000,
      'Incomplete immutable Git tree')
    const entries = new Map()
    for (const item of value.tree) {
      require(typeof item.path === 'string' && oid(item.sha) && !entries.has(item.path), 'Ambiguous immutable Git tree')
      if (item.type === 'blob' && item.mode === '100644') entries.set(item.path, item.sha)
      else entries.set(item.path, null)
    }
    treeCache.set(treeSha, entries)
    return entries
  }
  const main = get('branches/main')
  require(main?.name === 'main' && main.commit?.sha === base.sha, 'PR base disagrees with current default branch tip')
  const reporterHead = reporter.head_sha
  let ancestor = main.commit.sha
  for (let depth = 0; depth < 64 && oid(ancestor) && ancestor !== reporterHead; depth++)
    ancestor = commit(ancestor).parents[0]
  require(ancestor === reporterHead, 'Reporter revision not on recent trusted main first-parent history')
  const reviewed = commit(contract.reviewedReporter)
  same(reviewed.tree, contract.reviewedTree, 'Reviewed reporter anchor changed')
  const executing = tree(reporterHead)
  for (const [path, blob] of Object.entries(contract.reporterBlobs))
    same(executing.get(path), blob, 'Unreviewed executing reporter input: ' + path)

  const [trigger, envelope] = payloads(reader.browserReportJobLog(reportJob.id), reporterHead)
  same(trigger, { kind: triggerKind, version: 1, reporterRepository: REPO,
    provenance: 'workflow-run-event', admission: 'not-established', eventRunId: sourceRunId,
    eventRunAttempt: source.run_attempt, eventHeadSha: head.sha, eventPrNumber: prNumber }, 'Reporter came from a different producer event')
  keys(envelope, ['sha256', 'attestation'])
  const statement = envelope.attestation
  keys(statement, ['kind', 'version', 'scope', 'identity', 'workflowId', 'workflowPath', 'runStartedAt',
    'benchmarkWorkflowSha256', 'protocolSha256', 'checkedHarnessFilesSha256', 'snapshotSha256',
    'producerJobs', 'inputs', 'classifications'])
  require(statement.kind === reportKind && statement.version === 1 && statement.scope === scope, 'Unrecognized report-only statement')
  require(digest(envelope.sha256) && hash(JSON.stringify(statement)) === envelope.sha256, 'Reporter statement digest mismatch')
  same(statement.identity, { repository: REPO, prNumber, headSha: head.sha, baseSha: base.sha, harnessSha: base.sha,
    runId: sourceRunId, runAttempt: source.run_attempt }, 'Statement does not measure this exact PR head/base/attempt')
  require(statement.workflowId === source.workflow_id && statement.workflowPath === sourceWorkflow.path &&
    date(statement.runStartedAt) === sourceStart, 'Statement source workflow or chronology mismatch')
  same(statement.protocolSha256, contract.protocolSha256, 'Snapshot protocol mismatch')
  require(digest(statement.snapshotSha256), 'Invalid snapshot SHA-256')
  if (snapshotSha256 !== undefined) same(statement.snapshotSha256, snapshotSha256, 'Independent snapshot digest mismatch')
  same(statement.producerJobs, owners, 'Producer shard job mismatch')
  validateClassifications(statement.classifications)

  const baseTree = tree(base.sha), headTree = tree(head.sha)
  function checkedSource(path) {
    const expected = baseTree.get(path)
    require(oid(expected) && headTree.get(path) === expected, 'Candidate changed trusted browser input: ' + path)
    const file = get('contents/' + path + '?ref=' + base.sha)
    require(file?.type === 'file' && file.path === path && file.sha === expected && file.encoding === 'base64' &&
      id(file.size) && file.size <= 100_000 && typeof file.content === 'string' && file.content.length < 140_000,
    'Unbounded or mismatched browser input: ' + path)
    const bytes = Buffer.from(file.content, 'base64')
    const gitHash = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex')
    require(bytes.length === file.size && gitHash === expected, 'Browser input bytes do not bind to Git tree: ' + path)
    return hash(bytes)
  }
  const benchmarkHash = checkedSource(sourceWorkflow.path)
  require(benchmarkHash === statement.benchmarkWorkflowSha256 && benchmarkHash === contract.benchmarkWorkflowSha256,
    'Unreviewed browser workflow bytes')
  same(hash(JSON.stringify(contract.harness.map(path => [path, checkedSource(path)]))),
    statement.checkedHarnessFilesSha256, 'Browser harness digest mismatch')

  const artifacts = inventory(get('actions/runs/' + sourceRunId + '/artifacts?per_page=100'), 'artifacts', 100)
  require(Array.isArray(statement.inputs) && statement.inputs.length === 2 &&
    statement.inputs[0]?.artifactId !== statement.inputs[1]?.artifactId, 'Missing or reused report artifact')
  for (const [index, shard] of shardNames.entries()) {
    const input = statement.inputs[index]
    keys(input, ['shard', 'artifactId', 'name', 'size', 'archiveSha256', 'reportSha256', 'runtimeSha256'])
    const name = 'browser-performance-report-' + sourceRunId + '-' + source.run_attempt + '-' + shard
    require(input.shard === shard && input.name === name && id(input.artifactId) && id(input.size) &&
      input.size <= maxReportBytes + 65536 && [input.archiveSha256, input.reportSha256, input.runtimeSha256].every(digest),
    'Invalid report artifact identity')
    const validateMetadata = artifact => require(artifact?.id === input.artifactId && artifact.name === name &&
      artifact.expired === false && artifact.size_in_bytes === input.size &&
      artifact.digest === 'sha256:' + input.archiveSha256 && artifact.workflow_run?.id === sourceRunId &&
      artifact.workflow_run.head_sha === head.sha && artifact.workflow_run.repository_id === base.repo.id &&
      artifact.workflow_run.head_repository_id === head.repo.id, 'Authenticated report artifact metadata mismatch')
    const listed = artifacts.filter(item => item.name === name)
    require(listed.length === 1, 'Missing/ambiguous attempt report artifact')
    validateMetadata(listed[0])
    validateMetadata(get('actions/artifacts/' + input.artifactId))
  }

  let candidateSourceTreeEquivalence = null
  if (candidateSha !== undefined) {
    const candidate = commit(candidateSha), measuredHead = commit(head.sha)
    same(candidate.parents, [base.sha, head.sha], 'Synthetic candidate parent mismatch')
    same(candidate.tree, measuredHead.tree, 'Measured head and candidate source trees differ')
    candidateSourceTreeEquivalence = { candidateSha, treeSha: candidate.tree, measuredCommit: head.sha, syntheticExecutionVerified: false }
  }

  // Recheck authority at the end, after potentially slow provenance reads.
  const sourceRuns = inventory(get('actions/workflows/' + source.workflow_id + '/runs?event=pull_request&head_sha=' +
    head.sha + '&per_page=100'), 'workflow_runs', 100)
  const samePr = sourceRuns.filter(other => {
    require(common(other, other.id, sourceWorkflow, 'pull_request') && other.head_sha === head.sha &&
      Array.isArray(other.pull_requests), 'Invalid filtered source run identity')
    // Only exclude a same-head run when every GitHub association is unambiguous.
    const associations = other.pull_requests
    require(associations.length > 0 && associations.length <= 100 &&
      associations.every(pr => id(pr?.number) && pr.base?.repo?.id === base.repo.id) &&
      new Set(associations.map(pr => pr.number)).size === associations.length,
    'Ambiguous source run association')
    return associations.some(pr => pr.number === prNumber)
  })
  const enrolled = samePr.find(other => other.id === source.id)
  require(sourceShape(enrolled, source.id) && stable(enrolled, source), 'Source run absent, retried, or changed')
  let retries = 0
  for (const other of samePr) if (other.id !== source.id) {
    require(sourceShape(other, other.id) && other.id < source.id && date(other.run_started_at) < sourceStart,
      'Source evidence superseded or chronology ambiguous')
    if (other.run_attempt > 1) {
      require(++retries <= 16, 'Unbounded historical retry inventory')
      verifySourceAttempt(other, true)
    }
  }
  const newSource = run(sourceRunId), newReporter = run(reporterRunId)
  require(sourceShape(newSource, sourceRunId) && stable(newSource, source) &&
    reportShape(newReporter) && stable(newReporter, reporter) && current(pr()) &&
    get('branches/main')?.commit?.sha === base.sha, 'Readback is stale')
  return { status: 'authenticated-report-observation', scope, rawBrowserEvidenceVerified: false,
    snapshotMatchesSuppliedPin: snapshotSha256 === undefined ? null : true, sha256: envelope.sha256, reporter: {
      runId: reporter.id, attempt: reporter.run_attempt, jobId: reportJob.id, checkoutSha: reporterHead,
    }, attestation: statement, candidateSourceTreeEquivalence }
}

function argsFrom(argv) {
  const names = ['pr', 'source-run', 'reporter-run', 'snapshot-sha256', 'candidate-sha']
  const opts = new Map()
  require(argv.length % 2 === 0, 'Expected --name value pairs')
  for (let i = 0; i < argv.length; i += 2) {
    const field = argv[i]
    require(/^--[a-z0-9-]+$/.test(field) && names.includes(field.slice(2)) && !opts.has(field), 'Unknown or duplicate option')
    opts.set(field, argv[i + 1])
  }
  const readId = field => {
    const value = opts.get('--' + field)
    require(typeof value === 'string' && /^[1-9][0-9]*$/.test(value) && id(Number(value)), 'Missing or invalid --' + field)
    return Number(value)
  }
  return { prNumber: readId('pr'), sourceRunId: readId('source-run'), reporterRunId: readId('reporter-run'),
    snapshotSha256: opts.get('--snapshot-sha256'), candidateSha: opts.get('--candidate-sha') }
}
export function main(argv = process.argv.slice(2), reader = new GitHubReader()) {
  try {
    console.log(JSON.stringify(inspectBrowserReport({ reader, ...argsFrom(argv) })))
    return 0
  } catch (error) {
    console.log(JSON.stringify({ status: 'withheld', scope, rawBrowserEvidenceVerified: false,
      reason: String(error.message).split('\n')[0].slice(0, 200) }))
    return 1
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main()
