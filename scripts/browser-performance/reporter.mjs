// This module runs ONLY from workflow_run's trusted default-branch checkout.
// No npm install, PR checkout, artifact extraction, eval, shell or artifact import.
import assert from 'node:assert/strict'
import { appendFileSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { repository, shards, parseReport, compareReports, protocolHash, maxReportBytes, sha256 } from './protocol.mjs'
import * as snapshot from './snapshot-protocol.mjs'
import { renderSnapshotComment } from './snapshot-render.mjs'
import { gameplayFramePlan } from '../tutorial-browser/gameplay-frame-evidence.mjs'
import { readReportArchive, readReportArchiveBytes } from './artifact.mjs'
import { commentMarker, renderComment } from './render.mjs'

export const workflowPath = '.github/workflows/browser-performance.yml'
const snapshotPaths = ['scripts/browser-performance/snapshot-readers.mjs', 'scripts/browser-performance/snapshot-reader-proof.mjs', 'scripts/browser-performance/reader-build.mjs', 'scripts/browser-performance/snapshot-drag-contract.mjs', 'scripts/browser-performance/snapshot-drag-protocol.mjs', 'scripts/browser-performance/snapshot-drag-observer.mjs', 'scripts/browser-performance/snapshot-geometry.mjs', 'scripts/browser-performance/snapshot-protocol.mjs', 'scripts/browser-performance/snapshot-observer.mjs',
  'scripts/browser-performance/snapshot-capture.mjs', 'scripts/browser-performance/snapshot-setup.mjs',
  'scripts/tutorial-browser/checkpoint-codec.mjs', 'tests/support/bloodlust-scene.mjs']
const harnessPaths = ['scripts/browser-performance/protocol.mjs', 'scripts/browser-performance/run.mjs',
  'scripts/browser-performance/run-live.mjs', 'scripts/browser-performance/run-pinned.mjs',
  'scripts/browser-performance/run-live-pinned.mjs', 'scripts/browser-performance/browser-runtime.json',
  'scripts/browser-performance/browser-runtime.mjs', 'scripts/browser-performance/install-browser.mjs',
  'scripts/browser-performance/build.mjs', 'scripts/tutorial-browser/gameplay-frames.mjs',
  'scripts/tutorial-browser/gameplay-frame-evidence.mjs', 'scripts/tutorial-browser/browser-config.mjs',
  'scripts/browser-game.mjs', 'scripts/browser-new-game.mjs', 'scripts/tutorial-browser/frame-export.mjs',
  'scripts/tutorial-browser/m2-pointer-f8.mjs',
  'app/frame-performance.ts', 'app/fps-graph.ts', 'app/scene.ts', 'app/frame-export-analysis.ts',
  'app/frame-export-cohorts.ts', 'app/pointer-frame-metrics.ts', 'app/ordinary-terrain-metrics.ts',
  'app/native-occlusion-metrics.ts', 'app/model-pick-work.ts']
const positive = number => Number.isSafeInteger(number) && number > 0
const digest = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value)
const prefix = `/repos/${repository}`
// Event metadata links a reporter log to its trigger, not to an admitted
// API-current attempt or verified execution base. Fixed fields stay below 512 B.
export function reporterTriggerReceipt(event) {
  const run = event?.workflow_run
  const association = Array.isArray(run?.pull_requests) && run.pull_requests.length === 1
    ? run.pull_requests[0] : null
  return {
    kind: 'populous-browser-performance-trigger', version: 1,
    reporterRepository: repository, provenance: 'workflow-run-event', admission: 'not-established',
    eventRunId: positive(run?.id) ? run.id : null,
    eventRunAttempt: positive(run?.run_attempt) ? run.run_attempt : null,
    eventHeadSha: digest(run?.head_sha) && run.head_sha.length === 40 ? run.head_sha : null,
    eventPrNumber: positive(association?.number) ? association.number : null,
  }
}
export function emitReporterTrigger(event, write = line => console.log(line)) {
  const line = JSON.stringify(reporterTriggerReceipt(event))
  try { write(line) } catch {
    // Best effort only: a synchronous diagnostic failure must not change the
    // reporter outcome. Missing output establishes no attribution or admission.
  }
}
const exactAttestationOptIn = (pr, head) => Array.isArray(pr.labels) && pr.labels.some(label => label?.name === `bpatt-v1:${head}`)
const attestationKind = 'populous-browser-performance-report-attestation'
const trustedStart = run => {
  const value = run.run_started_at
  assert.ok(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value),
    'Attestation requires a trusted source attempt start')
  const timestamp = Date.parse(value)
  assert.ok(Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value.replace('Z', '.000Z'),
    'Attestation requires a valid source attempt start')
  return timestamp
}

function matchesAttempt(candidate, expected, prNumber) {
  return candidate.id === expected.id && candidate.run_attempt === expected.run_attempt &&
    candidate.head_sha === expected.head_sha && candidate.repository?.full_name === repository &&
    candidate.path === workflowPath && candidate.workflow_id === expected.workflow_id &&
    candidate.event === 'pull_request' && candidate.status === 'completed' &&
    Array.isArray(candidate.pull_requests) && candidate.pull_requests.length === 1 &&
    candidate.pull_requests[0].number === prNumber
}

async function exactAttemptStart(api, run, prNumber) {
  const attempt = await api(`${prefix}/actions/runs/${run.id}/attempts/${run.run_attempt}`)
  assert.ok(matchesAttempt(attempt, run, prNumber) && attempt.conclusion === run.conclusion &&
    trustedStart(attempt) === trustedStart(run), 'Attestation source attempt chronology is ambiguous')
  return trustedStart(attempt)
}
const producerSteps = [
  'Check out trusted exact base and common harness',
  'Check out exact unmerged PR head as build input only',
  'Run sequential paired fresh browsers on this runner',
  'Retain bounded reporter input separately from raw evidence',
]

async function producerJobs(api, identity) {
  const jobs = await api(`${prefix}/actions/runs/${identity.runId}/attempts/${identity.runAttempt}/jobs?per_page=100`)
  assert.ok(jobs.total_count === 2 && Array.isArray(jobs.jobs) && jobs.jobs.length === 2,
    'Attestation requires exactly two producer jobs')
  const owners = Object.keys(snapshot.shards).map(shard => {
    const expected = jobs.jobs.filter(job => job.name === `Informational browser performance (${shard})`)
    assert.equal(expected.length, 1, 'Attestation requires one producer job per shard')
    const [job] = expected
    assert.ok(positive(job.id) && job.run_id === identity.runId && job.run_attempt === identity.runAttempt &&
      job.status === 'completed' && job.conclusion === 'success', 'Attestation producer job identity or result mismatch')
    assert.ok(Array.isArray(job.steps) && job.steps.length <= 100, 'Attestation requires bounded producer steps')
    for (const name of producerSteps) {
      const steps = job.steps.filter(step => step.name === name)
      assert.ok(steps.length === 1 && steps[0].status === 'completed' && steps[0].conclusion === 'success',
        'Attestation requires each trusted producer step to succeed')
    }
    return { shard, jobId: job.id }
  })
  assert.notEqual(owners[0].jobId, owners[1].jobId, 'Attestation requires distinct producer job IDs')
  return owners
}

export async function reportRun({ api, download, runId, expectedPrNumber, trustedWorkflow, publishSummary = () => {},
  publishAttestation = () => {}, eventRunAttempt, protocolVersion = 1,
  trustedProtocol = protocolVersion === 2 ? snapshot.protocolHash() : protocolHash(gameplayFramePlan) }) {
  assert.ok(protocolVersion === 1 || protocolVersion === 2, 'Only trusted explicitly selected protocols')
  const protocol = protocolVersion === 2 ? snapshot : { shards, parseReport, compareReports }
  assert.ok(positive(runId) && positive(expectedPrNumber))
  const run = await api(`${prefix}/actions/runs/${runId}`)
  assert.equal(run.id, runId); assert.equal(run.repository.full_name, repository)
  assert.equal(run.event, 'pull_request'); assert.equal(run.status, 'completed'); assert.equal(run.path, workflowPath)
  assert.ok(positive(run.run_attempt)); assert.ok(positive(run.workflow_id))
  const workflow = await api(`${prefix}/actions/workflows/${run.workflow_id}`)
  assert.equal(workflow.path, workflowPath); assert.equal(workflow.name, 'Browser performance comparison')
  // Association must come from GitHub, never from the artifact's PR number.
  if (run.pull_requests.length !== 1) return { status: 'skipped-unassociated' }
  const association = run.pull_requests[0]
  assert.equal(association.number, expectedPrNumber, 'Event and API PR routing must match concurrency key')
  assert.ok(positive(association.number) && digest(run.head_sha))
  assert.equal(association.base.repo.name, 'populous-new-dawn')
  const initialPr = await api(`${prefix}/pulls/${association.number}`)
  assert.equal(initialPr.number, association.number); assert.equal(initialPr.base.repo.full_name, repository)
  // Associations can change after a run. Use them only to route to a verified
  // PR; immutable run.head_sha must match its current exact head. Artifact base
  // is checked against current GitHub base below, not a mutable historical claim.
  if (initialPr.state !== 'open' || initialPr.head.sha !== run.head_sha) return { status: 'skipped-stale' }
  assert.ok(digest(initialPr.base.sha))
  const identity = { repository, prNumber: association.number, headSha: run.head_sha, baseSha: initialPr.base.sha,
    harnessSha: initialPr.base.sha, runId, runAttempt: run.run_attempt }
  const attest = protocolVersion === 2 && exactAttestationOptIn(initialPr, identity.headSha)
  if (attest) {
    assert.equal(eventRunAttempt, identity.runAttempt, 'Attestation trigger does not match the current source attempt')
    assert.equal(run.conclusion, 'success', 'Attestation requires a successful source run')
  }
  const current = async ({ requireOptIn = false } = {}) => {
    const pr = await api(`${prefix}/pulls/${identity.prNumber}`)
    assert.equal(pr.number, identity.prNumber); assert.equal(pr.base.repo.full_name, repository)
    return pr.state === 'open' && pr.head.sha === identity.headSha && pr.base.sha === identity.baseSha &&
      (!requireOptIn || exactAttestationOptIn(pr, identity.headSha))
  }
  const file = async (path, ref) => {
    const result = await api(`${prefix}/contents/${path}?ref=${ref}`)
    assert.equal(result.type, 'file'); assert.equal(result.encoding, 'base64'); assert.ok(result.size <= 100000)
    assert.ok(typeof result.content === 'string' && result.content.length < 140000)
    return Buffer.from(result.content, 'base64')
  }
  // A PR cannot alter admission/checkout/token behavior and still get a report.
  // Initial rollout intentionally cannot self-authorize before reaching main.
  for (const ref of [identity.baseSha, identity.headSha])
    assert.ok((await file(workflowPath, ref)).equals(Buffer.from(trustedWorkflow)), 'Untrusted benchmark workflow revision')
  let harnessChanged = false
  const harnessDigests = []
  for (const path of [...harnessPaths, ...(protocolVersion === 2 ? snapshotPaths : [])]) {
    const [base, head] = await Promise.all([file(path, identity.baseSha), file(path, identity.headSha)])
    if (!base.equals(head)) harnessChanged = true
    if (attest) harnessDigests.push([path, sha256(base)])
  }
  if (attest) assert.ok(!harnessChanged, 'Attestation requires an unchanged trusted browser harness')
  const listed = await api(`${prefix}/actions/runs/${runId}/artifacts?per_page=100`)
  assert.ok(listed.total_count <= 100 && listed.artifacts.length === listed.total_count, 'Unbounded/incomplete artifact inventory')
  const reports = [], inputs = []
  for (const shard of Object.keys(protocol.shards)) {
    const name = `browser-performance-report-${runId}-${identity.runAttempt}-${shard}`
    const candidates = listed.artifacts.filter(artifact => artifact.name === name)
    assert.ok(candidates.length <= 1, 'Duplicate artifact')
    if (!candidates.length || candidates[0].expired) continue
    const artifact = candidates[0]
    assert.ok(positive(artifact.id)); assert.ok(artifact.size_in_bytes > 0 && artifact.size_in_bytes <= maxReportBytes + 65536)
    assert.equal(artifact.workflow_run.id, runId)
    if (attest) {
      assert.ok(!inputs.some(input => input.artifactId === artifact.id), 'Attestation requires distinct artifact IDs')
      assert.equal(artifact.workflow_run.head_sha, identity.headSha, 'Attestation artifact head missing or mismatched')
      assert.ok(Number.isSafeInteger(artifact.size_in_bytes) && artifact.expired === false &&
        typeof artifact.digest === 'string' && /^sha256:[a-f0-9]{64}$/.test(artifact.digest), 'Invalid attestation artifact metadata')
    }
    const archive = await download(artifact.id)
    let report
    if (attest) {
      assert.equal(archive.byteLength, artifact.size_in_bytes, 'Attestation archive size mismatch')
      const archiveSha256 = sha256(archive)
      assert.equal(artifact.digest, `sha256:${archiveSha256}`, 'Attestation archive digest mismatch')
      const bytes = readReportArchiveBytes(archive)
      report = protocol.parseReport(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
      inputs.push({ shard, artifactId: artifact.id, name, size: archive.byteLength, archiveSha256,
        reportSha256: sha256(bytes), runtimeSha256: report.runtimeSha256 })
    } else report = protocol.parseReport(readReportArchive(archive))
    assert.equal(report.shard, shard)
    // The base may have moved without a new head. This old run is not current.
    if (report.identity.baseSha !== identity.baseSha) {
      assert.ok(!attest, 'Attestation report base is stale')
      return { status: 'skipped-stale-base' }
    }
    reports.push(report)
  }
  const comparison = protocol.compareReports(reports, identity, trustedProtocol)
  const actionable = comparison.rows.some(row => ['p50', 'p95'].some(statistic =>
    ['possible-improvement', 'possible-regression'].includes(row[statistic].status)))
  const runMarker = `<!-- populous-browser-performance-run:${runId}:${identity.runAttempt} -->`
  const findingMarker = '<!-- populous-browser-performance-finding:actionable -->'
  const quietMarker = '<!-- populous-browser-performance-finding:superseded -->'
  const summary = (protocolVersion === 2 ? renderSnapshotComment : renderComment)(comparison, identity, reports, { harnessChanged })
    .replace(commentMarker, `${commentMarker}\n${runMarker}`)
  assert.ok(Buffer.byteLength(summary) < 60000, 'Comment too large')
  // Keep every validated result in Actions, even when no PR notification is useful.
  await publishSummary(summary)
  if (attest) {
    assert.ok(comparison.complete, 'Attestation requires a complete v2 report pair')
    const owners = await producerJobs(api, identity)
    // Use the authenticated workflow inventory, including in-progress newer
    // runs. Incomplete or inconsistent inventories cannot establish currency.
    const inventory = await api(`${prefix}/actions/workflows/${run.workflow_id}/runs?event=pull_request&head_sha=${identity.headSha}&per_page=100`)
    assert.ok(Number.isSafeInteger(inventory.total_count) && inventory.total_count >= 1 && inventory.total_count <= 100 &&
      inventory.workflow_runs.length === inventory.total_count, 'Attestation requires a complete source-run inventory')
    const samePrRuns = inventory.workflow_runs.filter(candidate => {
      assert.ok(positive(candidate.id) && positive(candidate.run_attempt) && digest(candidate.head_sha) &&
        Array.isArray(candidate.pull_requests), 'Invalid source-run identity')
      return candidate.head_sha === identity.headSha && candidate.path === workflowPath &&
        candidate.event === 'pull_request' && candidate.pull_requests.some(pr => pr.number === identity.prNumber)
    })
    const inventoryRun = samePrRuns.filter(candidate => candidate.id === runId && candidate.run_attempt === identity.runAttempt &&
      candidate.status === 'completed' && candidate.conclusion === 'success')
    assert.equal(inventoryRun.length, 1, 'Attestation source run absent or ambiguous')
    const measuredStart = await exactAttemptStart(api, run, identity.prNumber)
    assert.equal(trustedStart(inventoryRun[0]), measuredStart, 'Attestation source attempt chronology is ambiguous')
    const earlierRuns = samePrRuns.filter(candidate => candidate.id !== runId || candidate.run_attempt !== identity.runAttempt)
    assert.ok(!earlierRuns.some(candidate => candidate.id > runId || (candidate.id === runId && candidate.run_attempt > identity.runAttempt)),
      'Attestation source run superseded')
    // A rerun of an older numeric run can be the newest actual execution.
    // For lower IDs, strict chronology is required; equal or unknown starts
    // are ambiguous. Corroborate historical retries with the actual attempt.
    const olderRetries = earlierRuns.filter(candidate => candidate.id < runId && candidate.run_attempt > 1)
    assert.ok(olderRetries.length <= 16, 'Attestation source retry inventory exceeds bounded verification')
    for (const candidate of earlierRuns) {
      if (candidate.id === runId) continue // Same-ID lower attempt is ordered intrinsically.
      assert.ok(trustedStart(candidate) < measuredStart, 'Attestation source run superseded or chronology is ambiguous')
      if (candidate.run_attempt > 1) {
        assert.ok(candidate.status === 'completed', 'Attestation older retry chronology is ambiguous')
        assert.ok(await exactAttemptStart(api, candidate, identity.prNumber) < measuredStart,
          'Attestation source run superseded or chronology is ambiguous')
      }
    }
    const latest = await api(`${prefix}/actions/runs/${runId}`)
    assert.ok(matchesAttempt(latest, run, identity.prNumber) && latest.conclusion === 'success' &&
      trustedStart(latest) === measuredStart, 'Attestation source run changed')
    assert.ok(await current({ requireOptIn: true }), 'Attestation PR head, base, state or opt-in changed')
    const attestation = { kind: attestationKind, version: 1, scope: 'bounded-report-pair-only', identity,
      workflowId: run.workflow_id, workflowPath, runStartedAt: run.run_started_at,
      benchmarkWorkflowSha256: sha256(trustedWorkflow),
      protocolSha256: trustedProtocol, checkedHarnessFilesSha256: sha256(JSON.stringify(harnessDigests)),
      snapshotSha256: reports[0].snapshotSha256, producerJobs: owners, inputs,
      classifications: comparison.rows.map(({ shard, phase, stratum, metric, p50, p95 }) =>
        [shard, phase, stratum, metric, p50.status, p95.status]) }
    const serialized = JSON.stringify(attestation)
    assert.ok(Buffer.byteLength(serialized) <= 24000, 'Attestation exceeds log limit')
    await publishAttestation({ sha256: sha256(serialized), attestation })
  }
  let body = summary.replace(runMarker, `${runMarker}\n${findingMarker}`)
  let comments = []
  for (let page = 1; page <= 5; page++) {
    const items = await api(`${prefix}/issues/${identity.prNumber}/comments?per_page=100&page=${page}`)
    comments.push(...items)
    if (items.length < 100) break
    assert.ok(page < 5, 'Comment history exceeds bounded search')
  }
  const existing = comments.filter(comment => comment.user?.id === 41898282 && comment.user.type === 'Bot' &&
    comment.user.login === 'github-actions[bot]' && typeof comment.body === 'string' && comment.body.startsWith(commentMarker))
  assert.ok(existing.length <= 1, 'Ambiguous benchmark comment')
  if (existing.length) {
    assert.ok(positive(existing[0].id))
    const marker = /^<!-- populous-browser-performance-run:(\d+):(\d+) -->$/m.exec(existing[0].body)
    assert.ok(marker, 'Unrecognized benchmark comment provenance')
    if (Number(marker[1]) > runId || (Number(marker[1]) === runId && Number(marker[2]) > identity.runAttempt)) return { status: 'skipped-older-run' }
  }
  if (!actionable) {
    const prior = existing[0]?.body
    // Legacy reports have no finding marker. Recognize only their rendered table
    // classifications, not incidental prose mentioning possible signals.
    const wasActionable = prior?.includes(findingMarker) ||
      (prior && !prior.includes(quietMarker) && /\| possible-(?:improvement|regression):/.test(prior))
    if (!wasActionable) return { status: 'skipped-no-signal', complete: comparison.complete, missing: comparison.missing }
    body = [commentMarker, runMarker, quietMarker, '## Browser performance finding superseded',
      `The earlier possible performance signal is no longer a current finding for base \`${identity.baseSha}\` → PR \`${identity.headSha}\`.`,
      'This run has no eligible possible-improvement or possible-regression classification. This does not prove the earlier change was fixed: results may be noisy, incomplete, incomparable, unknown or observation-only.',
      `[Full comparison and raw evidence](https://github.com/JohnDeved/populous-new-dawn/actions/runs/${runId}/attempts/${identity.runAttempt}). Routine results remain in Actions; this comment will update if an eligible signal returns.`,
      'Informational only, not a required check, review approval, or permission to merge.'].join('\n')
  }
  assert.ok(Buffer.byteLength(body) < 60000, 'Comment too large')
  if (existing[0]?.body === body) return { status: 'skipped-unchanged', complete: comparison.complete, missing: comparison.missing }
  // Quiet runs intentionally leave no comment marker. Consult GitHub's run
  // inventory so a delayed actionable run cannot overwrite newer quiet evidence
  // for the same PR/head merely because the last published marker is older.
  const completed = await api(`${prefix}/actions/workflows/${run.workflow_id}/runs?event=pull_request&status=completed&head_sha=${identity.headSha}&per_page=100`)
  assert.ok(Number.isSafeInteger(completed.total_count) && completed.total_count >= 0 && completed.total_count <= 100 &&
    completed.workflow_runs.length === completed.total_count, 'Unbounded/incomplete completed run inventory')
  for (const candidate of completed.workflow_runs) {
    assert.ok(positive(candidate.id) && positive(candidate.run_attempt) && digest(candidate.head_sha) && Array.isArray(candidate.pull_requests), 'Invalid completed run identity')
    const newer = candidate.id > runId || (candidate.id === runId && candidate.run_attempt > identity.runAttempt)
    if (newer && candidate.head_sha === identity.headSha && candidate.path === workflowPath &&
      candidate.event === 'pull_request' && candidate.status === 'completed' &&
      candidate.pull_requests.some(pr => pr.number === identity.prNumber)) return { status: 'skipped-newer-run' }
  }
  // Recheck immediately before the only mutation. Never turn a benchmark into a
  // review, label, check result, commit status, ready transition or merge action.
  if (!await current()) return { status: 'skipped-stale' }
  const latest = await api(`${prefix}/actions/runs/${runId}`)
  if (latest.run_attempt !== identity.runAttempt) return { status: 'skipped-old-attempt' }
  const target = existing.length ? `${prefix}/issues/comments/${existing[0].id}` : `${prefix}/issues/${identity.prNumber}/comments`
  await api(target, { method: existing.length ? 'PATCH' : 'POST', body: { body } })
  return { status: existing.length ? 'updated' : 'created', complete: comparison.complete, missing: comparison.missing }
}

async function boundedBody(response, maximum) {
  assert.ok(response.ok, `GitHub request failed (${response.status})`)
  const chunks = []; let size = 0
  for await (const chunk of response.body) { size += chunk.length; assert.ok(size <= maximum, 'Oversized GitHub response'); chunks.push(chunk) }
  return Buffer.concat(chunks)
}
export async function main() {
  assert.equal(process.env.GITHUB_REPOSITORY, repository)
  const token = process.env.GITHUB_TOKEN; assert.ok(token, 'Comment token required in trusted job only')
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'))
  emitReporterTrigger(event)
  const api = async (path, { method = 'GET', body } = {}) => {
    assert.ok(path.startsWith(`${prefix}/`))
    const response = await fetch(`https://api.github.com${path}`, { method, redirect: 'error',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}) })
    return JSON.parse(await boundedBody(response, 2 * 1024 * 1024))
  }
  const download = async id => {
    assert.ok(positive(id))
    const response = await fetch(`https://api.github.com${prefix}/actions/artifacts/${id}/zip`, { redirect: 'manual', headers: { Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' } })
    assert.equal(response.status, 302)
    // GitHub supplies the signed URL. Never forward the token to artifact storage.
    const location = new URL(response.headers.get('location')); assert.equal(location.protocol, 'https:')
    return boundedBody(await fetch(location, { redirect: 'error' }), maxReportBytes + 65536)
  }
  if (event.workflow_run.pull_requests?.length !== 1) { console.log('Skipped unassociated event'); return }
  const result = await reportRun({ api, download, runId: event.workflow_run.id,
    expectedPrNumber: event.workflow_run.pull_requests[0].number, protocolVersion: 2,
    eventRunAttempt: event.workflow_run.run_attempt,
    publishAttestation: receipt => {
      const { sha256, attestation } = receipt
      const { headSha, baseSha, runId, runAttempt } = attestation.identity
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, [
        '', '### Bounded browser report-pair attestation',
        `SHA-256: \`${sha256}\` · measured head \`${headSha}\` · measured base \`${baseSha}\` · run ${runId} attempt ${runAttempt}`,
        'Validates the two report archives only, not raw browser traces or merge readiness.', '',
      ].join('\n'))
      console.log(JSON.stringify(receipt))
    },
    publishSummary: summary => appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`),
    trustedWorkflow: readFileSync(new URL('../../.github/workflows/browser-performance.yml', import.meta.url)) })
  console.log(JSON.stringify(result))
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
