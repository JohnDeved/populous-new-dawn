# Populous New Dawn engineering

Recreate Populous: The Beginning for modern desktop browsers. Preserve playable
behavior, evidence quality, and existing user work. Read `GOAL.md` for direction and
`engineering/README.md` for the operational protocol; use `$populous-engineering`.

## Start and ownership

- Record HEAD and `git status --short` before editing. Never reset, clean, or
  overwrite pre-existing work. Verify the actual executor, tools, and paths.
- Read [agent coordination #1652](https://github.com/JohnDeved/populous-new-dawn/issues/1652),
  open PRs and work issues. Continue an explicit assignment first. Otherwise
  pick a PR to finish or an issue to advance. Follow the [coordination protocol](engineering/agent-coordination.md).
  Post `CLAIM <branch>` for writes or `CLAIM PR-<number>` for PR follow-through.
  Refresh before acting. Recheck on resume, scope or resource changes, pushes,
  Ready transitions, merges and handoffs. Append `UPDATE <claim-id>` for changes
  and `RELEASE <claim-id>` for each claim when done or yielding. Keep #1652 open.
- Commit the first useful step promptly, push the feature branch and open a
  linked draft PR immediately, even when incomplete. Push small coherent steps,
  especially before long checks or stopping. Keep the draft resumable with the
  pushed SHA, known failures, checks still needed and next concrete action.
- The moment you notice work outside your scope, pause and search issues and PRs.
  Immediately open a missing issue or add useful new evidence to the existing
  one before resuming your task. Include impact, observations, a verification
  step and a link to the discovery. Do not defer reporting to handoff.
- For a PR, verify the full diff, holds, reviews, dependencies, checks and
  evidence. Comment on concrete blockers and fix them or hand off and pick
  another task. An authorized coordinator claims `MERGE-main` in #1652 before
  the Ready gate, verifies the exact current candidate and merges through GitHub
  pinned to the reviewed head. Confirm the result on main and release the slot.
  Revalidate if either parent changes. Never bypass reviews or required checks.
- For native research, automatically restore missing tools and original inputs
  using [native environment setup](engineering/native-setup.md). Reuse verified
  local files first; otherwise download from the documented sources and verify
  hashes. This setup is authorized: do not ask the user to repeat setup instructions
  or upload files before trying the documented recovery. Report actual download,
  access, extraction, or identity failures; never bypass denied access.
- GitHub issues, labels, and linked draft PRs own priorities, ownership, blockers,
  and delivery status. Continue the assigned issue; do not duplicate that board in
  local timers, chat watchers, or status files. `parity.json` measures verified
  gameplay coverage, not task status; `PARITY.md` is generated, never hand-edited.
- Use one writer per isolated branch/worktree. The current operating budget is at
  most four active AI workers across the entire delegation tree, including nested
  workers and reviewers, plus the coordinating parent (five active agents total).
  This is a usage budget, not a platform ceiling. The parent reviews finished PRs
  and owns integration and authorized main merges.
  Never push main directly.
- Give specialists a bounded question, exact base/head, relevant sources, permitted
  writes, acceptance, and a stop condition. Use an internal fresh reviewer for
  substantive changes. No separate ChatGPT reviewer conversations or browser
  wake/watch routing. Repository work uses the available executor, without a
  mandatory Local Dev project binding or release ritual.
- Serialize shared Ghidra projects, full checks/builds, fixture recording, fixed
  ports/capture paths, and performance measurements. Independent source work can
  proceed concurrently. Use `engineering/performance-queue.md` when jobs compete:
  isolated foreground receipts for fresh cloud execution scopes, detached queue
  only within a stable shared process/network scope. Preserve unknown old runs.

## Evidence and acceptance

- Trace the shipped UI/campaign/system entry point through changed code and tests.
  Isolated helpers and injected entities do not complete a playable feature.
- Follow [the development save contract](README.md#development-save-contract):
  current-format saves only, clear incompatible-save rejection without stored-data
  changes, and correct current new-game/restart/save/load continuation.
- Reuse `decomp/research/`, `decomp/exports.json`, reviewed exports, and native probes.
  Follow `engineering/native-research.md` for executable hashes, tool provenance,
  local input recovery, scoped exports, intercepted boundaries, and durable findings.
  Community names are hypotheses; pseudocode is not recovered source.
- Preserve source ownership in `engineering/generated-files.json`. Do not
  mass-regenerate evidence, casually append `--record`, or hand-edit imported assets.
  Leave `.openai/hosting.json` untouched. Deployment, parity recording, credentials,
  paid services, and additional GitHub Actions need explicit authorization. The
  approved ready-PR full gate is documented in `engineering/continuous-integration.md`.
- Select checks with `pnpm run orchestration:plan --base <actual-base>` and inspect their
  commands/side effects. Unknown changed paths require explicit review, never an
  empty check set. Context/contract/audit helpers are optional aids, not a second
  project-management system; see `engineering/contracts.md` when using them.
- Keep `pnpm run check` and `pnpm run build` as standard code-change gates. Add
  affected native, local rendered browser, performance, and TypeScript quality
  checks. Docs-only work may use focused structural checks with a stated rationale.
  Never weaken assertions, expected pixels, or parity scope to obtain a pass.
- Record command, exit code, exact tested source/input fingerprint, artifacts, and
  `passed`/`failed`/`blocked`/`not-run`/`not-applicable`. Required missing evidence
  blocks the corresponding claim. Native helper equivalence, browser consistency,
  and hardware performance are different claims.
- Keep raw source-bound receipts and export a portable review bundle when the
  reviewer cannot access them; follow `engineering/worker-handoff.md`. The reviewer
  inspects the full diff, acceptance, and relevant evidence, then returns concrete
  findings and ACCEPT/REJECT. Re-review substantive repairs.

Keep tasks outcome-focused. Diagnose repeated unchanged checks, helper-only progress,
or recurring cleanup using `engineering/efficiency-review.md`; do not cut acceptance.
A denied operation blocks that operation: preserve its reason, respect the safeguard,
and continue independently authorized work. Report a concrete blocker rather than
inventing evidence or stopping useful unrelated work.
