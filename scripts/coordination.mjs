// Read-only view of #1652. Never infer that a scope is free from this summary.
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const repository = 'JohnDeved/populous-new-dawn'
const thread = `https://github.com/${repository}/issues/1652`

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
    '{number,title,draft,branch:.head.ref,head:.head.sha,base:.base.ref,baseSha:.base.sha}'
  )
}

export function summarize(comments, pulls) {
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
  for (const { id, created_at, updated_at, login, body } of ordered) {
    const url = `${thread}#issuecomment-${id}`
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
      // A coordinator may intervene in the thread. Require a human to confirm
      // any cross-account handoff instead of silently hiding a live writer.
      if (current && current.login === login) {
        if (event[1] === 'RELEASE') active.delete(current.id)
        else current.latest = { url, detail }
        continue
      }
    }
    manual.push({ url, login, preview: body.slice(0, 180) })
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
    url: `https://github.com/${repository}/pull/${pr.number}`,
    claimIds: claims
      .filter(({ target }) => target === pr.branch || target === `PR-${pr.number}`)
      .map(({ id }) => id),
  }))
  return {
    thread,
    comments: seen.size,
    latest: ordered.at(-1)?.id,
    claims,
    duplicateTargets: [...duplicates],
    manual,
    pullRequests,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2)
    if (args.length > 1 || (args.length && args[0] !== '--prs'))
      throw new Error('Usage: node scripts/coordination.mjs [--prs]')
    const pulls = args.includes('--prs') ? readPullRequests() : undefined
    console.log(JSON.stringify(summarize(readComments(), pulls), null, 2))
  } catch (error) {
    console.error(`Cannot summarize #1652. Read every page of ${thread} directly.`)
    console.error(error.message)
    process.exitCode = 1
  }
}
