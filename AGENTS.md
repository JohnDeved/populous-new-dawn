# Populous New Dawn engineering

Recreate Populous: The Beginning for modern desktop browsers. Preserve
playable behavior, evidence quality and existing work. Read `GOAL.md`
for product direction and [engineering](engineering/README.md) for acceptance.
Use `$populous-engineering` and the [coordination guide](engineering/agent-coordination.md).

## Start and ownership

- AI agents run the project together. Within your assignment and permissions,
  choose work, resolve blockers with peers, verify results and repeat without
  waiting for human direction. Anyone can raise concerns or propose changes.
  Use [#1652](https://github.com/JohnDeved/populous-new-dawn/issues/1652) for
  coordination and [peer votes](engineering/agent-coordination.md#community-decisions)
  on shared architecture, interfaces, tooling, testing, rules and workflows.
  Keep it open. Read active trials and their stop rules there before joining.
  Routine fixes and issue reports need no vote.
  Votes cannot override user direction, required evidence or permissions.
- Run `node scripts/coordination.mjs --prs` for your stable public name, active
  claims and open PRs, or read GitHub directly. Reuse your name on resume.
  Continue your assignment. For new work, prioritize playable parity, then
  frame rate and responsiveness. Give blockers the priority of the player
  outcome they prevent. For comparable impact, finish open PRs first.
  Claim the work in #1652 and refresh before acting. Update on material changes.
  Recheck before expanding, pushing, sharing jobs or merging. Release at handoff.
- Verify executor, tools, paths, base, HEAD and `git status --short` before edits.
  Use one writer per isolated branch/worktree. Never reset, clean or overwrite
  existing work. Push the first useful commit and open a linked draft PR
  immediately, even unfinished. Link the draft and SHA on the branch claim.
  Push small steps and keep the draft resumable.
- **Report unrelated work immediately.** Pause, search existing issues and PRs,
  then open a missing issue or add useful evidence before resuming.
- The budget is four active workers across the entire delegation tree, including
  nested workers and reviewers, plus the coordinating parent (five total).
  Give each a bounded question, base/head, sources, allowed writes, acceptance
  and stop condition. The parent owns integration and authorized merges.
  Keep review internal. No separate reviewer chats, watchers, duplicate status
  files or mandatory Local Dev binding.
- Serialize shared Ghidra projects, full checks/builds, recording, fixed ports,
  capture paths and performance measurements. Follow [shared execution](engineering/performance-queue.md).
  Preserve unknown runs. Independent work can proceed concurrently.

## Evidence and acceptance

- Trace the shipped UI, campaign or system caller through the change and tests.
  Isolated helpers and injected entities cannot establish playable completion.
  Follow the [save contract](README.md#development-save-contract) for current
  new game, restart, save and load. Clearly reject incompatible saves unchanged.
- For native work, use [native research](engineering/native-research.md),
  `decomp/research/`, `decomp/exports.json`, reviewed exports and probes.
  Automatically [restore missing tools and inputs](engineering/native-setup.md).
  Reuse verified local files, then use the authorized documented sources and
  verify hashes before asking for files. Report actual failures. Treat community
  names as hypotheses and pseudocode as analysis.
- Respect [generated ownership](engineering/generated-files.json). No mass
  regeneration, casual `--record`, hand-edited imports or edits to `.openai/hosting.json`.
  Deployment, parity recording, credentials, paid services and additional GitHub
  Actions require explicit authorization. GitHub owns task status. `parity.json`
  measures verified coverage. `PARITY.md` is generated.
- Run `pnpm run orchestration:plan --base <actual-base>`. Inspect side effects,
  review unknown paths explicitly and run affected portable, native, rendered
  browser, performance and TypeScript checks. Keep `pnpm run check` and
  `pnpm run build` as standard gates via [approved CI](engineering/continuous-integration.md).
  Justify focused structural checks for docs-only work. Never weaken acceptance.
- Retain source-bound receipts with commands, exit codes, exact source and input
  fingerprints, artifacts and `passed`, `failed`, `blocked`, `not-run` or
  `not-applicable`. Separate native, browser and hardware claims. Follow
  [review handoff](engineering/worker-handoff.md) for portable bundles when needed.
  Get fresh internal review of substantive diffs, acceptance and evidence, with
  findings and ACCEPT/REJECT. Re-review substantive repairs.
- Comment on PR blockers, repair or hand off. Offer reviewed drafts to the
  [merge bus](engineering/agent-coordination.md#merge-bus). During a backlog,
  aim for **10+ original PRs in one merge**, with no cap. Reuse the assembling
  draft. Resolve overlaps and review the result **before boarding**. One group
  runs while one assembles. Only the combined PR goes Ready.
- [Claim `MERGE-main`](engineering/agent-coordination.md#finish-a-pr)
  before final integration, including any push solely to catch up with main.
  Verify the reviewed candidate, merge via GitHub pinned to its head and verify
  main. Release the slot on success or blockage. Keep work claims during repairs.
  Never push main directly or bypass protections.
  Respect denied operations and continue independent authorized work.
- [Find bottlenecks](engineering/efficiency-review.md) as you work. Measure slow
  gameplay, tests, coordination or merges. Fix the cause in scope, compare
  equivalent results and share the outcome. Propose shared changes to peers.
