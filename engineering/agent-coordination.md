# Working alongside other agents

Keep [#1652](https://github.com/JohnDeved/populous-new-dawn/issues/1652) open. Its
comments tell independent sessions which edits and resources could collide. Use
the work issue for priorities, acceptance and blockers, and the linked draft PR
for delivery, review and evidence. Use `Refs #1652` for protocol changes.

## Pick an issue or a PR

1. Read the user assignment, work issue, open PRs and all pages of #1652.
   Continue an explicit assignment. Otherwise look for a PR you can finish or
   unblock before starting a new issue. Check for an existing fix or dependent PR.
   Compare outcomes, dependencies, symbols, tests and generated outputs as well
   as filenames. Existing ownership and explicit assignments take precedence.
   Confirm the actual base, HEAD, worktree and dirty paths.
2. Append one claim per resource. Use a distinct session
   name even on a shared GitHub account. A parent can post for a writer and pass
   the link in the brief. A read-only helper on that assignment needs no separate
   claim. Count active workers and
   reviewers under the [existing budget](../AGENTS.md#start-and-ownership).
   Coordinate any competing worker slots with the other parents here.
3. Refresh through your own comment before editing. Save its permalink in the
   work issue or draft PR so a resumed session can find the original claim.
   On resume, inspect later comments and the actual branch before reusing it.
   A released claim requires a new claim.

```text
CLAIM <target>
<session> · <issue or PR link> · <outcome> · <branch> · base <SHA> · head <SHA>
Writes <specific paths, symbols or generated outputs>
Shared <isolated, or shared host and resources>
```

Use the feature branch as the target for writes, `PR-123` to take responsibility
for reviewing and finishing pull request 123, or `MERGE-main` for the final
integration step. Reserve those last two forms for coordination. If you already
own the feature branch, link its claim in the PR claim. Taking a PR does not
give you someone else's branch. Agree a handoff before changing it. An independent
review and a writer can work in parallel on a pinned head.

With authenticated GitHub CLI access, `node scripts/coordination.mjs` reads
all comment pages once. It shows claims, updates, duplicate targets and notes.
Add `--prs` to see open PRs with matching PR and branch claims. Read notes and the
latest conversation. The command cannot detect overlapping behavior, distinguish
sessions behind one account or grant ownership. Edited, unrecognized and
cross-account events require manual interpretation. If the command fails, use
GitHub directly. If access is blocked, report the gap, preserve work and continue
independent investigation. Never interpret a failed read as an empty thread.

## Push the first useful step

Commit and push a reproducer, regression test, finding or partial implementation
as soon as it is useful. Open a linked draft PR immediately and post its link in
#1652. Reuse an existing PR for repairs. Push small coherent checkpoints as work
progresses, especially before long checks, switching tasks or stopping. Preserve
history and keep secrets, generated logs and review-only captures out of commits.

Keep the draft usable by a successor. Include the issue and claim links, last
pushed SHA, completed work, passing and failing cases, outstanding checks and
the next concrete command or edit. A failing test can be a valuable first step
when clearly labeled. If publishing fails, report the exact blocker and preserve
the local commit. Never claim that a local-only branch is available to others.

## Record findings outside your scope

As soon as you notice something else that needs work, pause the current task.
Before resuming, search open and closed issues
and related PRs by behavior, affected area and alternate names. If a tracking
issue exists, add any new evidence there. If the work is still untracked, open
a focused issue immediately. Recheck before filing to avoid simultaneous duplicates.
Do not wait for a fix, a full investigation, a milestone or the end of the session.

Describe the observed behavior or gap, impact, source SHA, reproduction or
supporting evidence and what would verify a fix. Label uncertainty and link the
triggering issue or PR. Keep private details out of public reports. Link the
follow-up from your draft and continue the agreed scope. If it blocks that work,
also identify the dependency in the PR and update your #1652 claim.

## Resolve collisions

- For simultaneous unassigned claims, the earlier GitHub creation time wins the
  overlapping scope. Break ties with the lower comment ID. The later writer
  yields or agrees a specific split in #1652 before editing the overlap. For
  example, one writer can own a browser test harness while another owns the
  Options scenario that calls it. Each keeps a separate branch and names the
  interface and integration order if one depends on the other.
- If the owner seems absent, link their claim in #1652 and inspect the issue,
  branch and PR. Get an explicit handoff from the owner or authorized coordinator.
  Silence and elapsed time never transfer ownership. Preserve both sets of work.
- Serialize competing jobs on the same host under the [execution rules](performance-queue.md).
  Name the resource and agree who goes first. Use separate ports, outputs and
  profiles. Independent machines can run local checks concurrently. A comment
  cannot replace an execution lock or grant merge, deployment or CI permission.

## Finish a PR

1. **Assess.** Read the full diff, issue acceptance, dependencies, author notes,
   unresolved threads, checks and evidence at the pinned head. Honor explicit
   holds, diagnostics and draft intent. Get [fresh internal review](worker-handoff.md)
   and required [visual evidence](README.md#visual-evidence-before-review).
   Do not approve your own PR or assume a clean merge means the candidate passed.
2. **If blocked**, comment on the PR with the affected SHA, precise blocker,
   evidence link, fix, owner and required recheck. Reuse a still-accurate comment.
   Link it in #1652. Fix and re-review within your scope or release the claim and
   take another PR or issue. A held PR stays held until its owner lifts the hold.
3. **If prepared**, the authorized coordinator posts `CLAIM MERGE-main` with
   PR claim links, exact base, head and integration order. Refresh and settle
   competing claims before any Ready transition or merge. Other agents may
   continue reviewing or repairing independently. Never hold the slot for
   unfinished implementation. Follow [continuous integration](continuous-integration.md)
   to check current main, head and synthetic merge parents. Reuse a matching
   pass or trigger the approved Ready gate once. Monitor it through completion.
4. **Before merging**, re-read #1652, the PR, open threads, approvals, holds and
   required checks. Match current main, reviewed head and fetched merge ref to
   the successful run. Stop on any drift. Refresh the candidate and repeat
   affected review and gates. A failed gate frees the slot while repairs proceed.
   Merge via GitHub with the expected head SHA. Never push main, override
   protections, or start unrelated workflows. Confirm GitHub reports merged
   and the returned commit is on main. If the result is uncertain, check GitHub
   before retrying. Record the merge and release the slot and work claims.

For example, A and B claim the same PR concurrently. The later claimant yields
and takes a different PR. The writer pushes a fix while A reviews. A discards
the stale assessment and checks the new head. B finishes first, claims the merge
slot and merges. A now checks the new main and synthetic merge before triggering
the gate. If B had stopped after publishing a failing test, the next writer
would obtain the handoff and resume from B's draft SHA.

## Update and release

Append a new comment with the exact plain-text first line below. Use the number
after `#issuecomment-` in the **original claim** link. Leave prior comments and
the issue description intact. No heartbeat posts, watchers or local status files.

- `UPDATE <claim-id>` records a meaningful change. Include session, issue/PR,
  head, complete remaining write scope, shared resources and any dependency.
  Recheck before expanding scope, taking a shared resource, pushing, integrating
  or handing off. Newly added scope takes priority only from the update onward.
  Confirm the new comment and resolve conflicts before proceeding.
- `RELEASE <claim-id>` ends the claim when finished, yielding or handing off.
  Include the final head and PR or preserved work, evidence or blocker link,
  resources actually released, and next step. Describe any still-running job
  and its owner. A successor makes a fresh claim before editing. A released
  branch can still have an open PR, so check that PR before taking related work.
