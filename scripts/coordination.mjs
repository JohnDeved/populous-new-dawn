// Read-only view of #1652. Never infer that a scope is free from this summary.
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const repository = 'JohnDeved/populous-new-dawn'
const thread = `https://github.com/${repository}/issues/1652`

export function readComments(run = execFileSync) {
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
      `repos/${repository}/issues/1652/comments?per_page=100`,
      '--jq',
      '.[] | {id,created_at,updated_at,login:.user.login,body} | @json',
    ],
    { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }
  )
  if (!data.trim()) throw new Error('Empty response for the existing coordination thread')
  return data
    .trim()
    .split('\n')
    .map(line => JSON.parse(line))
}

export function summarize(comments) {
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
    const [header, ...lines] = body.trim().split(/\r?\n/)
    const detail = lines.join('\n').trim()
    const claim = /^CLAIM (\S+)$/.exec(header)
    const event = /^(UPDATE|RELEASE) ([1-9]\d*)$/.exec(header)
    const current = event && active.get(Number(event[2]))
    if (created_at === updated_at && detail) {
      if (claim) {
        active.set(id, { id, branch: claim[1], login, url, detail })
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
    manual.push({ url, login, preview: body.trim().slice(0, 180) })
  }
  const claims = [...active.values()]
  const branches = claims.map(claim => claim.branch)
  return {
    thread,
    comments: seen.size,
    latest: ordered.at(-1)?.id,
    claims,
    duplicateBranches: [...new Set(branches.filter((branch, i) => branches.indexOf(branch) !== i))],
    manual,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(JSON.stringify(summarize(readComments()), null, 2))
  } catch (error) {
    console.error(`Cannot summarize #1652. Read every page of ${thread} directly.`)
    console.error(error.message)
    process.exitCode = 1
  }
}
