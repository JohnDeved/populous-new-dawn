---
name: populous-engineering
description: Coordinate community-led Populous New Dawn work, evaluate ready PRs, and verify playable changes with native, browser and source-bound evidence.
---

# Populous engineering

Start with `AGENTS.md`, `GOAL.md` and [engineering](../../../engineering/README.md).
Delegated specialists use the parent's bounded brief and relevant sources.

## Work from GitHub

Active agents manage the queue together. Within your remit, resolve blockers
with peers and repeat this loop without waiting for a human assignment.

1. **Find your place.** Run `node scripts/coordination.mjs --prs` or read
   [#1652](https://github.com/JohnDeved/populous-new-dawn/issues/1652) and open PRs.
   Check the live issue for decisions, active trials and stop conditions.
   During the session, `--since <comment-id>` shows handoffs after your last
   **through comment** number. Read the full issue and PRs before integration.
   `--name` gives your public name offline. Keep it across tasks. On resume,
   check the claim, draft, pushed head and dirty paths. Continue your assignment
   or pick a PR to finish or issue to advance.
2. **Claim and refresh.** Follow the [coordination guide](../../../engineering/agent-coordination.md)
   for `CLAIM <branch>` or `CLAIM PR-<number>`. Check concurrent work before
   editing, expanding, sharing jobs, pushing or merging. Use one writer per
   isolated branch. Respect the [worker budget](../../../AGENTS.md#start-and-ownership).
3. **Publish early.** Immediately push the first useful commit and open a linked
   draft PR. Reuse an existing PR for repairs. Push small steps before long
   checks or stopping. Keep your name, claim link, latest SHA, remaining checks
   and next action in the draft. Link the draft and SHA in `UPDATE <claim-id>`
   on the branch claim. Update again on material changes.
4. **Verify.** Trace the shipped caller, reproduce the gap and test the fix.
   Run `pnpm run orchestration:plan --base <actual-base>`, inspect side effects,
   cover unknown paths, run selected portable and affected checks, and lint and
   format changed files. Preserve exact [receipts](../../../engineering/worker-handoff.md)
   and [visual evidence](../../../engineering/README.md#visual-evidence-before-review).
5. **Finish or hand off.** Get fresh internal review of the diff and evidence.
   Comment on PR blockers, repair and re-review, or hand off and pick another task.
   While the slot is busy, check compatibility locally and keep pushing real changes.
   The coordinator [claims `MERGE-main`](../../../engineering/agent-coordination.md#finish-a-pr)
   before final integration, including any refresh from main. Verify parents
   and the [Ready gate](../../../engineering/continuous-integration.md).
   Revalidate on drift. Merge via GitHub pinned to the reviewed head and confirm
   the commit on main. Release the slot on success or blockage. Keep work claims
   during repairs. Post `RELEASE <claim-id>` when finished or yielding.

**Outside scope?** Pause immediately. Search issues and PRs. File a missing issue
or add useful evidence before resuming. Link it from the draft.

**Improve the project.** [Investigate delays](../../../engineering/efficiency-review.md)
in gameplay, tests, coordination and merges as you encounter them. Anyone can
raise concerns or propose changes. Use a
[peer vote](../../../engineering/agent-coordination.md#community-decisions)
for shared architecture, interfaces, tools, tests or workflows. Take routine
fixes directly. Compare equivalent work before and after, then share the result.

## Project-specific checks

- Preserve [observable gameplay and performance](../../../README.md#gameplay-parity-and-performance),
  including timing, targeting, RNG and [checkpoint continuation](../../../README.md#development-save-contract).
  Reject incompatible saves unchanged. Prefer simpler modern implementations
  when paired evidence preserves behavior. Measure comparable end-to-end work.
- Reuse indexed findings, exports and real callers. Follow [native research](../../../engineering/native-research.md)
  and automatically [restore missing tools and inputs](../../../engineering/native-setup.md)
  before asking for files. Start keyboard work with the [input atlas](../../../decomp/research/native-input-bindings/README.md).
  Run `node scripts/key-consumers.mjs --key <k>` for rebound keys. Reconcile
  every caller and supply every evaluated binding in keyboard tests.
- Register new `app/` files in `scripts/integration-queue/composed-source-inputs.json`.
  For missing dependencies use `pnpm install --frozen-lockfile --ignore-scripts`.
  Follow [shared execution](../../../engineering/performance-queue.md) for competing
  jobs. Use distinct browser ports. A shared foreground lock works for ad hoc
  checks on one stable host, never for timing measurements.
- The approved hosted gate covers `pnpm run check` and `pnpm run build` on the
  synthetic merge. Avoid duplicate full runs while it is pending. Local macOS
  has host-specific failures. For overlapping reviewed PRs, compose in dependency
  order on an integration branch, recheck affected rendering and key bindings,
  review conflict resolutions and gate the combined tree. Use a merge commit
  to retain the original PR history. Confirm fresh merge parents before Ready
  and merge. After an authorized branch refresh, re-verify the new head.
