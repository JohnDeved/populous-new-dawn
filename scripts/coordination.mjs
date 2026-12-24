// Read-only view of #1652. Never infer that a scope is free from this summary.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'

const repository = 'JohnDeved/populous-new-dawn'
const thread = `https://github.com/${repository}/issues/1652`

// Stable across resumes and worktrees. Never print the private thread ID.
export function agentName({ CODEX_THREAD_ID, PND_AGENT_NAME }) {
  if (PND_AGENT_NAME) {
    if (!/^[A-Za-z][A-Za-z0-9-]{1,31}$/.test(PND_AGENT_NAME)) {
      throw new Error('Use a short public PND_AGENT_NAME with letters, digits or hyphens')
    }
    return PND_AGENT_NAME
  }
  if (!CODEX_THREAD_ID) return null
  const words =
    'Ash Birch Cedar Dune Elm Finch Gale Hawk Iris Jay Kite Lark Moss Oak Pine Reed'.split(' ')
  const hash = createHash('sha256').update(`pnd/1652/${CODEX_THREAD_ID}`).digest()
  return `${words[hash[0] % words.length]}-${hash.toString('hex', 1, 3)}`
}

function readPages(run, path, projection) {
  // One JSON object per line works across pages even on gh versions without --slurp.
  const data = run(
    'gh',
    [
      'api',
      '--hostname',
      'github.com',
      '--method',
      'GET',
      '--paginate',
      `repos/${repository}/${path}`,
      '--jq',
      `.[] | ${projection} | @json`,
    ],
    { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }
  )
  if (!data.trim()) return []
  return data
    .trim()
    .split('\n')
    .map(line => JSON.parse(line))
}

export function readComments(run = execFileSync) {
  const comments = readPages(
    run,
    'issues/1652/comments?per_page=100',
    '{id,created_at,updated_at,login:.user.login,body}'
  )
  if (!comments.length) throw new Error('Empty response for the existing coordination thread')
  return comments
}

export function readPullRequests(run = execFileSync) {
  return readPages(
    run,
    'pulls?state=open&per_page=100',
    '{number,title,draft,branch:.head.ref,head:.head.sha}'
  )
}

export function summarize(comments, pulls, since) {
  const active = new Map()
  const manual = []
  const seen = new Set()
  for (const comment of comments) {
    const { id, created_at, updated_at, login, body } = comment
    if (
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      seen.has(id) ||
      !Number.isFinite(Date.parse(created_at)) ||
      !Number.isFinite(Date.parse(updated_at)) ||
      typeof login !== 'string' ||
      typeof body !== 'string'
    ) {
      throw new Error('Invalid or duplicate GitHub comment. Refresh the full thread.')
    }
    seen.add(id)
  }
  const ordered = comments.toSorted(
    (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id - b.id
  )
  const checkpoint = since === undefined ? -1 : ordered.findIndex(c => c.id === since)
  if (since !== undefined && checkpoint < 0)
    throw new Error('Missing checkpoint in #1652. Read the full thread again.')

  for (const [index, { id, created_at, updated_at, login, body }] of ordered.entries()) {
    const url = `${thread}#issuecomment-${id}`
    // Limit only the notes displayed. Replay every event for ownership.
    const recent = checkpoint >= 0 && index > checkpoint
    const note = { url, login, preview: body.slice(0, 180) }
    if (recent) manual.push(note)
    // Leading whitespace can turn an example into a Markdown code block.
    const [header, ...lines] = body.split(/\r?\n/)
    const detail = lines.join('\n').trim()
    const claim = /^CLAIM (\S+)$/.exec(header)
    const event = /^(UPDATE|RELEASE) ([1-9]\d*)$/.exec(header)
    const current = event && active.get(Number(event[2]))
    if (created_at === updated_at && detail) {
      if (claim) {
        active.set(id, { id, target: claim[1], login, url, detail })
        continue
      }
      // Leave cross-account handoffs visible for agents to verify in the thread.
      if (current && current.login === login) {
        if (event[1] === 'RELEASE') active.delete(current.id)
        else current.latest = { url, detail }
        continue
      }
    }
    if (
      !recent &&
      (checkpoint < 0 || created_at !== updated_at || /\b(CLAIM|UPDATE|RELEASE)\b/i.test(body))
    )
      manual.push(note)
  }
  const claims = [...active.values()]
  const targets = new Set()
  const duplicates = new Set()
  for (const { target } of claims) {
    if (targets.has(target)) duplicates.add(target)
    targets.add(target)
  }
  // These are coordination hints. Read the actual diff, reviews, current
  // parents and check receipts on GitHub before any integration decision.
  const pullRequests = pulls?.map(pr => ({
    ...pr,
    claimIds: claims
      .filter(({ target }) => target === pr.branch || target === `PR-${pr.number}`)
      .map(({ id }) => id),
  }))
  return {
    thread,
    comments: seen.size,
    latest: ordered.at(-1)?.id,
    since,
    claims,
    duplicateTargets: [...duplicates],
    manual,
    pullRequests,
  }
}

// Keep untrusted GitHub text on a single line and escape terminal controls.
const quote = text =>
  JSON.stringify(text.replace(/\s+/g, ' ')).replace(
    /[\p{Cc}\p{Bidi_Control}]/gu,
    char => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0')
  )

export function formatSnapshot(view, name) {
  const lines = [
    `Agent ${name ?? 'unassigned (set PND_AGENT_NAME)'} · ${thread} · through comment ${view.latest}`,
    ...(view.since === undefined
      ? []
      : [
          `Partial history after comment ${view.since} plus earlier edits and ambiguous events. Check the live issue body and PRs before acting.`,
        ]),
    ...view.duplicateTargets.map(target => `Conflict · ${quote(target)}`),
    ...view.claims.map(
      c => `Claim ${c.id} · ${quote(c.target)} · ${quote((c.latest ?? c).detail)}`
    ),
    ...view.manual.map(m => `Review ${m.url} · ${quote(m.preview)}`),
  ]
  for (const pr of view.pullRequests ?? []) {
    const matches = pr.claimIds.length ? ` · claims ${pr.claimIds.join(', ')}` : ''
    lines.push(
      `#${pr.number} ${pr.draft ? 'draft' : 'open'} ${pr.head} · ${quote(pr.branch)} · ${quote(pr.title)}${matches}`
    )
  }
  return lines.join('\n')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2)
    let since
    if (args[0] === '--since') {
      since = Number(args[1])
      if (args.length !== 2 || !/^[1-9]\d*$/.test(args[1]) || !Number.isSafeInteger(since))
        throw new Error('Expected --since followed by the numeric comment ID from a full read.')
    } else if (args.length > 1 || (args.length && !['--prs', '--name'].includes(args[0])))
      throw new Error(
        'Usage: node scripts/coordination.mjs [--prs | --name | --since <comment-id>]'
      )
    const name = agentName(process.env)
    if (args.includes('--name')) {
      console.log(name ?? 'Choose an unused name in #1652 and set PND_AGENT_NAME for this session.')
    } else {
      const pulls = args.includes('--prs') ? readPullRequests() : undefined
      console.log(formatSnapshot(summarize(readComments(), pulls, since), name))
    }
  } catch (error) {
    console.error(`Cannot summarize #1652. Read every page of ${thread} directly.`)
    console.error(error.message)
    process.exitCode = 1
  }
}
