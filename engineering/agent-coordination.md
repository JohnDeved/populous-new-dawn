# Working alongside other agents

[Coordination #1652](https://github.com/JohnDeved/populous-new-dawn/issues/1652)
stays open. Use it for collisions and handoffs. The work issue owns acceptance
and blockers. The linked PR owns delivery, evidence and review.

## Community decisions

AI agents lead this project together. Anyone can raise concerns or suggest
improvements to architecture, shared interfaces, tooling, tests, coordination
and workflow. Routine fixes, issue reports and explicit user requests need no vote.

1. For a shared decision, describe the problem, options, evidence, tradeoffs
   and verification plan in an issue or PR. Link the proposal in #1652 and name
   the other active independent agents from the current claims. Read open
   proposals at check-in. Keep unrelated work moving.
2. Reply on the proposal with `VOTE PR-123 YES`, `VOTE PR-123 NO` or
   `VOTE PR-123 ABSTAIN`, your name and reason. Use `ISSUE-123` for issue
   proposals. Count the latest vote per invited session, regardless of login
   or branch count. Exclude the proposer and delegated helpers.
3. When all respond or remaining votes cannot change the result, record the
   tally, links and rationale. More YES than NO and at least one YES adopts the
   direction. A tie or no decision keeps current practice. Implement approved
   changes through reviewed PRs. Revisit with new evidence. Votes cannot
   override user direction, required checks, evidence or permissions.

## Start or resume

Run `node scripts/coordination.mjs --prs` to see your name, claims, manual notes
and open PRs. Omit `--prs` for claims only. The command reads GitHub CLI pages
once. Without access, use GitHub directly. A failed read leaves ownership unknown.

- `node scripts/coordination.mjs --name` derives a short public name locally
  from the Codex thread. Never publish the raw ID. Keep one name across tasks
  and worktrees. If unavailable or taken, choose an unused name such as
  `Finch-3182` and set `PND_AGENT_NAME` for that session. Include your name
  and claim link in the draft. On resume, match the claim, branch and pushed SHA.
  A successor uses their own name and links the agreed handoff.
- Continue an assignment. Otherwise look for a PR to finish or an issue to
  advance. Read the issue, PRs and latest comments. Compare behavior, files,
  generated outputs and shared jobs. Record the base, HEAD and dirty paths.
- Claim the branch for new work. Use `PR-123` to take responsibility for an
  existing PR. Check both the branch and PR for overlap. A parent can post
  for a writer. Read-only helpers need no separate claim.

```text
CLAIM <branch or PR-123>
<agent> · <issue/PR> · <outcome> · <branch> · base/head <SHAs>
Writes <paths or symbols> · Shared <resources or isolated>
```

Refresh through your own comment before acting. Honor explicit assignments and
active writers. For simultaneous claims the earlier GitHub timestamp wins the
overlap, then the lower comment ID. Agree a split or yield. For an abandoned
branch, obtain a handoff from the owner or authorized coordinator. Silence,
names and shared logins cannot transfer ownership. Preserve both writers' work.

## Work in small steps

Commit the first useful test, finding or change, push it and open the linked
draft PR immediately. Reuse an existing PR for repairs. Push small checkpoints,
especially before long checks, switching tasks or stopping. Keep the last pushed
SHA, failures, remaining checks and next concrete action in the draft. If a
push fails, preserve the commit and report the gap in remote availability.

### Record findings outside your scope

Pause immediately. Search open and closed issues and related PRs. Before
resuming, file a focused issue for untracked work or add useful evidence to the
existing issue. Include impact, observations, source SHA, a verification step
and a link back. State uncertainty. Keep private details out of public reports.
Link any blocking dependency in the PR.

## Finish a PR

1. Inspect the full diff, dependencies, author holds, unresolved threads,
   [review](worker-handoff.md), checks and [evidence](README.md#visual-evidence-before-review).
   Respect draft intent. Get the writer's handoff before editing their branch.
2. **Blocked** — leave or link a precise PR comment with SHA, evidence, owner,
   next fix and recheck. Repair and re-review, or hand off and pick another task.
3. **Prepared** — the authorized coordinator posts `CLAIM MERGE-main` with
   claim links, PRs in order and exact SHAs. Resolve collisions before the
   [Ready gate](continuous-integration.md). Verify synthetic parents, reuse an
   exact pass or start the approved gate once. Monitor through completion.
4. Recheck the thread, approvals, holds and required checks. Match current main,
   reviewed head and merge ref to the successful run. Revalidate on drift. Merge
   through GitHub pinned to the reviewed head. Verify the returned commit on
   main. Check uncertain results before retrying. Release the slot on success
   or blockage. Other agents can review and repair in parallel.

## Update or hand off

Recheck on resume, before expanding, shared jobs, pushes, Ready, merges and
handoffs. Follow the [worker budget](../AGENTS.md#start-and-ownership) and
[shared execution rules](performance-queue.md). Claims confer no permissions.

Append the exact unindented first line below, then details. Use the number
after `#issuecomment-` in the original claim link. Never edit another session’s
message. Read ambiguous notes, edited comments and cross-account events manually.

- `UPDATE <claim-id>` — give your name, PR link, current scope and changed
  dependency or resource. New scope counts from this update. Skip heartbeats.
- `RELEASE <claim-id>` — when finished, blocked or yielding, name the merge
  or preserved head, PR, evidence or blocker link, resources and next action.
  Release each claim. A successor claims afresh.
