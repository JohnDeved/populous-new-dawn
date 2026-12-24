---
name: populous-engineering
description: Evidence-driven engineering for Populous New Dawn using GitHub issues and reviewed PRs, local native research, rendered QA, and source-bound verification.
---

# Populous engineering

Read root `AGENTS.md`, `GOAL.md`, and `engineering/README.md`. A delegated specialist
starts from the parent's bounded brief and relevant evidence, not whole task history.

Apply [README's gameplay parity and performance principle](../../../README.md#gameplay-parity-and-performance):
preserve observable gameplay and relevant deterministic outcomes, including intended
timing, targeting, RNG progression and checkpoint continuation where required.
Historical code structure, algorithms, architecture, incidental allocations and
internal representation are not parity requirements. Prefer modern, measurably
better algorithms/data structures that preserve required behavior; do not sacrifice
performance to imitate the original. A slow ray-cast path may be replaced with a
better method after validating its gameplay semantics, including relevant edge cases.
Keep native comparisons, supported-behavior regressions, and correctness requirements; change an assertion
about incidental internals only after establishing coverage of the required behavior.
Measure comparable full-frame/end-to-end cost, including setup, updates,
invalidation, deferred work and allocations as applicable. A smaller or renamed
timing bucket alone does not demonstrate an improvement.

Apply [the development save contract](../../../README.md#development-save-contract).
Do not retain old-save fallback support merely for backwards compatibility. Keep
current-format gameplay flows correct and reject incompatible saves clearly
without changing stored data. Explicit classic/native research fixtures are separate.

1. Continue the assignment or pick an open PR to finish or an issue to advance.
   Record actual base/head and existing dirty paths.
   Read [#1652](https://github.com/JohnDeved/populous-new-dawn/issues/1652)
   and [coordinate writes](../../../engineering/agent-coordination.md) before editing.
   Append `CLAIM <branch>` for writes or `CLAIM PR-<number>` for PR follow-through
   and re-read for collisions. Pass the claim link, write boundaries and shared
   resources in each writer's brief. On resume, check again.
   Use one writer per isolated branch/worktree. The parent coordinates at most
   four active workers across the entire delegation tree,
   including nested workers and reviewers, and owns integration. With the parent,
   this is five active agents total: the current usage budget, not a platform ceiling.
2. Read existing topic findings and actual callers. Use `orchestration:context` when
   helpful; follow omissions or contradictions. For native work, use
   `engineering/native-research.md`, verify local inputs/tools, and preserve useful
   exports/probes in indexed durable evidence.
   Restore missing native prerequisites automatically using
   `engineering/native-setup.md`; try its verified download/extraction path before
   asking the user for files or setup instructions.
3. Commit and push the first useful step promptly. Open a linked draft PR now,
   even for a reproducer or partial fix. Link it in #1652. Push small coherent
   commits before long checks, switching tasks or stopping. Keep the last pushed
   SHA, working and failing cases, unrun checks and next action in the draft.
   Reuse the existing PR for repairs after agreeing who owns its branch.
   Implement a playable live path. Keep acceptance and limits in the linked issue/PR.
   Optional contracts and role packets in `engineering/contracts.md` help complex
   scope; they are not required for every assignment.
4. Select checks with `pnpm run orchestration:plan --base <actual-base>`, inspect side
   effects, and serialize expensive/shared work. Preserve standard gates, affected
   native/browser/performance checks, rendered QA, and generated ownership.
   Recheck #1652 before expanding scope, taking a shared resource, pushing or
   integrating. Append `UPDATE <claim-id>` when scope, resources or delivery change.
5. Update the draft with exact source/input-bound raw receipts. Use
   `engineering/worker-handoff.md` for portable bundles when needed.
   Complete the PR template and [visual-evidence requirement](../../../engineering/README.md#visual-evidence-before-review)
   before marking ready for review; nonvisual changes need a brief non-applicability reason.
6. Give a fresh internal reviewer the full diff, acceptance, and completed evidence.
   For a blocked PR, comment with the head, evidence, owner and next fix. Repair
   it or release it and pick another PR or issue. For a reviewed candidate,
   the authorized coordinator claims `MERGE-main` in #1652, verifies the synthetic
   parents, runs or reuses the [exact Ready gate](../../../engineering/continuous-integration.md)
   and rechecks reviews, holds, checks and parents before merging via GitHub
   pinned to the reviewed head. Stop and revalidate on drift. Verify the merge
   on main. Release the slot on success or blockage. Never push main.
   At handoff, re-read #1652 and append `RELEASE <claim-id>` with the final
   head, PR, evidence or blocker
   link, resources released and next step. Leave #1652 open.

## Fast paths

- **Out-of-scope findings.** As soon as you notice one, pause your task and
  search open and closed issues and related PRs. Immediately open a focused
  issue for untracked work before returning to your task. Include
  observed impact, reproduction or evidence, source SHA, a verification step
  and a link back. Add useful new evidence to an existing issue when available.
  Link the follow-up from the draft and continue the current scope.
- **Concurrent sessions.** `node scripts/coordination.mjs --prs` reads #1652 and open PRs through
  the authenticated GitHub CLI. Inspect manual notes, the work issue and open
  PRs too. If the CLI is unavailable, use GitHub directly. Never infer ownership
  from a failed read, silence or a shared login.
- **Controls and shortcuts.** Start from the
  [native input-binding atlas](../../../decomp/research/native-input-bindings/README.md).
  For a quick lookup, run
  `python3 -B scripts/native-input-bindings.py "$POPULOUS_EXE" --markdown --key <key|0xACTION>`.
  It gives every default chord, its action and its `process_cmd` case. Do not
  re-derive bindings from fan guides.
- **Missing dependencies.** If `pnpm run` reports `ERR_PNPM_VERIFY_DEPS_BEFORE_RUN`,
  install the committed profile with `pnpm install --frozen-lockfile --ignore-scripts`
  in that checkout/worktree.
- **Parallel workers on one host.** Follow `engineering/performance-queue.md` for
  competing jobs. For ad-hoc foreground full checks, builds and browser runs inside one
  stable host scope, a shared lock is enough: `lockf -k /tmp/pnd-heavy.lock <command>`
  (macOS) or `flock /tmp/pnd-heavy.lock <command>` (Linux). Never use it for timing
  measurements, and give each browser server its own port.
- **Before review.** Run every portable check that `orchestration:plan` lists, not a
  hand-picked subset, and lint/format the changed files. Register new `app/` files in
  `scripts/integration-queue/composed-source-inputs.json`.
  - When you rebind a key, run `node scripts/key-consumers.mjs --key <k>` and reconcile
    every hit, including rendered scripts that use the key only for setup.
  - Page keyboard harness tests must supply every binding the handler evaluates.
  - A local macOS full check has host-only failures, so leave the full gate to the
    hosted Ready check.
- **Several Ready PRs that overlap.** Merging them one at a time invalidates each later
  gate. Instead, compose them in dependency order on one integration branch. Resolve
  conflicts there, run the rendered checks of each PR on the combined tree, and audit
  rebound keys across the whole tree. Then get a fresh review of the resolutions only,
  gate the combined tree once, and merge with a merge commit so every PR records as
  merged. Before `gh pr ready` and before merging, confirm that `refs/pull/<N>/merge`
  parents are current main and the head.
  After another PR merges, GitHub can keep serving a stale merge ref for many minutes.
  If the parents still show the old main, run `gh pr update-branch <N>`, which merges
  main into the head, and re-verify before `gh pr ready`.

GitHub owns task status; `parity.json` owns verified gameplay coverage. No delivery
clock, browser watcher, separate reviewer chat, or Local Dev release step is required.
Retain all evidence boundaries and permissions. A denied operation does not authorize
another route around the safeguard. Follow `engineering/efficiency-review.md` if
work repeats without reducing uncertainty or delivering accepted behavior.
