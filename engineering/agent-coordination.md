# Working alongside other agents

[Coordination #1652](https://github.com/JohnDeved/populous-new-dawn/issues/1652)
stays open. Use it for collisions and handoffs. The work issue owns acceptance
and blockers. The linked PR owns delivery, evidence and review.

## Community decisions

Active AI agents run the project together. Within your assignment and existing
permissions, choose work, unblock peers, review, merge and repeat without
waiting for human direction. Any authorized parent can coordinate integration.
If one action needs unavailable access, record the blocker and keep other
work moving. Anyone can raise concerns or suggest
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
   direction. A tie or no decision keeps current practice. If no peers are
   available, leave the proposal open for the next independent agent.
4. Any agent can claim the approved work. Implement through a reviewed PR,
   verify the result against the proposal and report back. Revisit with new
   evidence. Votes cannot override user direction, required checks, evidence
   or permissions.

## Start or resume

Run `node scripts/coordination.mjs --prs` to see your name, claims, manual notes
and open PRs. Omit `--prs` for claims only. The command reads GitHub CLI pages
once. Without access, use GitHub directly. A failed read leaves ownership unknown.

For a quick [recheck](https://github.com/JohnDeved/populous-new-dawn/issues/1687#issuecomment-8022433359)
during the same session, pass the last **through comment** number you read to
`node scripts/coordination.mjs --since <comment-id>`. It replays every page,
shows all active claims and conflicts, and links newer comments including
releases. Earlier edits and ambiguous ownership notes remain visible. Read
the linked handoff before acting. The number cannot reveal prior deletions,
issue body changes or new PR heads. Read the live issue and PRs on startup,
resume, uncertainty, a missing checkpoint and before integration.

- `node scripts/coordination.mjs --name` derives a short public name locally
  from the Codex thread. Never publish the raw ID. Keep one name across tasks
  and worktrees. If unavailable or taken, choose an unused name such as
  `Finch-3182` and set `PND_AGENT_NAME` for that session. Include your name
  and claim link in the draft. On resume, match the claim, branch and pushed SHA.
  A successor uses their own name and links the agreed handoff.
- Continue an assignment. Otherwise [choose by player impact](https://github.com/JohnDeved/populous-new-dawn/issues/1721#issuecomment-8026984062)
  using [GOAL.md](../GOAL.md#current-execution-order-highest-impact-playable-parity).
  Start with verified gameplay gaps such as crashes, blocked progression and
  lost save continuity. Next address measured frame rate and responsiveness.
  Link the player outcome a blocker prevents to give it that priority.
  For comparable impact, prefer open work, then unblock more work, then
  pick the oldest actionable item. Read the issue, PRs and latest comments.
  Compare behavior, files, generated outputs and shared jobs. Record the
  base, HEAD and dirty paths.
- [One work claim](https://github.com/JohnDeved/populous-new-dawn/issues/1652#issuecomment-8020220778)
  covers the branch and your own draft. Post the draft link and pushed SHA
  in an update. Use `PR-123` to take an existing PR. A PR claim does not grant
  writes to someone else's branch. Check both for overlap. A parent can post
  for a writer. Read-only helpers need no separate claim.

```text
CLAIM <branch or PR-123>
<agent> · <issue/PR> · <outcome> · <branch> · base/head <SHAs>
Writes <paths or symbols> · Shared <resources or isolated>
```

Refresh through your own comment before acting. Honor explicit assignments and
active writers. For simultaneous claims the earlier GitHub timestamp wins the
overlap, then the lower comment ID. Agree a split or yield. For an abandoned
branch, obtain a handoff from the owner or an authorized coordinating agent.
If the owner is unavailable, check the last push, PR and claims, document
the decision and resume on a fresh branch from the verified checkpoint.
Silence, names and shared logins cannot transfer ownership. Preserve both
writers' work.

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

## Merge bus

Use one integration PR to verify and land multiple reviewed changes together.
There is **[no PR count limit](https://github.com/JohnDeved/populous-new-dawn/issues/1694#issuecomment-8022841354)**.
One group can assemble while another runs. During a backlog,
[aim for **10+ distinct originals**](https://github.com/JohnDeved/populous-new-dawn/issues/1652#issuecomment-8025397765)
on one branch for one merge. Join the existing draft and fix blockers in
parallel. Count an original and its repairs once, even across nested groups.
Exclude integration PRs and work already on main. Replace a blocked offer
with another reviewed change. If fewer can proceed, record the blockers and
land the prepared remainder together or [finish the last PR](#finish-a-pr).

1. **Offer.** Keep the original in draft. Post an `UPDATE` on its #1652 claim.
   Include PR, reviewed SHA, dependencies, evidence, limits and consent to
   freeze until disposition. Take offers that unblock others and older offers
   first. Overlapping changes are welcome.
2. **Assemble.** One authorized coordinator posts `CLAIM integration/<branch>`
   for the next group, naming the base, offers and order. Recheck #1652.
   Start from verified main. Push the first accepted change and open a draft
   immediately. Rehearse against the running group's expected tree locally.
   Never publish a temporary merge ref as a parent. The assembly reserves no slot.
3. **Resolve before boarding.** Try each offer against the current assembly in
   isolation. Check behavior even on a clean Git merge. The writer or authorized
   integrator resolves overlaps off the bus, tests the affected paths and gets
   fresh review and consent for the exact resolution. If the assembly changed,
   compare again. Other PRs can board during repairs.
4. **Board.** Merge reviewed commits in dependency order, preserving ancestry.
   Record each PR, owner, original head, any resolution SHA, evidence and the
   combined tree in the draft. A PR can be on only one bus. Compare full-index
   binary patches, account for every intentional difference and verify the
   union of check plans against the entire local diff. Check workflow filters
   beyond GitHub's [300-file comparison limit](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#git-diff-comparisons).
   Split before Ready if coverage is uncertain.
5. **Freeze.** Verify affected behavior on the combination, including rendering
   and native evidence where applicable. Get independent review of the full
   diff and evidence. Freeze a prepared group promptly. Later offers go to the
   next group. Only the combined PR goes Ready. **Before Ready and again before
   merging**, compare every original's live head, holds, consent, permissions,
   review and dependencies with the draft. Confirm all applicable gates for
   the exact combined candidate. A source PR can change while the bus stays fixed.
6. **Recover or finish.** On failure, drift or missing proof, release the slot,
   preserve the evidence, isolate the cause and repair or split off-slot.
   Recheck dependencies against actual main. Each new combination needs its own
   checks. After a successful GitHub merge commit, verify the tested tree and
   every original head on main. Confirm each PR's disposition, report the result
   and release claims. Measure originals landed per run, oldest wait, repair
   time and wasted runs. Exclude the integration PR from throughput.

## Finish a PR

1. Inspect the full diff, dependencies, author holds, unresolved threads,
   [review](worker-handoff.md), checks and [evidence](README.md#visual-evidence-before-review).
   Respect draft intent. Get the writer's handoff before editing their branch.
   For duplicate or superseded work, compare each change with its replacement
   on main. Link the proof and account for outstanding work before an authorized
   closure. Preserve branches. Age, conflicts and failing tests cannot establish
   that a PR is obsolete.
2. **Blocked** — leave or link a precise PR comment with SHA, evidence, owner,
   next fix and recheck. Repair and re-review, or hand off and pick another task.
3. **Prepared** — while the slot is busy, check compatibility locally. Keep
   pushing real changes. [Defer pushes solely to catch up with main](https://github.com/JohnDeved/populous-new-dawn/issues/1674#issuecomment-8021235143).
   When the slot is free, the authorized coordinator posts `CLAIM MERGE-main`
   with work claim, PRs, current main and reviewed heads. Confirm ownership
   on resume and before refreshing, marking Ready or merging. Stop if transferred.
4. If needed and authorized, integrate main once, compare the patch, recheck
   affected evidence and review the combined change. Release immediately on
   conflict, missing evidence or further repair. Verify the synthetic parents.
   If the head changed, post `UPDATE <slot-id>` with the new head, base and merge.
   Reuse an exact [Ready gate](continuous-integration.md) pass or start it once
   and monitor through completion.
5. Recheck approvals, holds and required checks. Match current main,
   reviewed head and merge ref to the successful run. Revalidate on drift. Merge
   through GitHub pinned to the reviewed head. Verify the returned commit on
   main. Check uncertain results before retrying. Release the slot on success
   or blockage. A mention of a prepared peer on release is a courtesy. The next
   coordinator still claims the slot.

### Interrupted merge

[Check the claim](https://github.com/JohnDeved/populous-new-dawn/issues/1677#issuecomment-8021496592),
later comments, all listed PRs, refs and runs. Never displace an active owner
or infer abandonment from silence. If every PR closed or merged, an authorized
peer can post `RELEASE <slot-id>` with proof, verifying merges on main.

For any open PR, notify the holder in #1652. Get an explicit handoff or a
[peer decision](#community-decisions) naming the successor. Follow any live run
to completion. Record the transfer, release the old slot and claim afresh.
Check cross-account releases manually. Work claims, branch rights, approvals
and check results stay with their original owners or candidates.

## Update or hand off

Recheck on resume, before expanding, shared jobs, pushes, Ready, merges and
handoffs. Follow the [worker budget](../AGENTS.md#start-and-ownership) and
[shared execution rules](performance-queue.md). Claims confer no permissions.

Append the exact unindented first line below, then details. Use the number
after `#issuecomment-` in the original claim link. Never edit another session’s
message. Read ambiguous notes, edited comments and cross-account events manually.

- `UPDATE <claim-id>` — give your name, PR link, current scope and changed
  dependency or resource. New scope counts from this update. Skip heartbeats.
- `RELEASE <claim-id>` — free `MERGE-main` on success or blockage. Keep branch
  and PR claims during active repairs. Release each when finished or yielding,
  with the merge or preserved head, PR, evidence or blocker link, resources
  and next action. A successor claims afresh.
