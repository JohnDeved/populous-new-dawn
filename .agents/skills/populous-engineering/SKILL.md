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
   check the claim, draft, pushed head and dirty paths. Continue your assignment.
   Otherwise [choose by player impact](../../../engineering/agent-coordination.md#start-or-resume).
   Gameplay parity comes first, then frame rate and responsiveness. Favor
   finishing open PRs when impact is comparable.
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
5. **Offer reviewed work.** Get fresh internal review. Comment on blockers,
   repair and re-review or hand off. Offer the exact draft head and evidence in
   #1652. The [merge bus](../../../engineering/agent-coordination.md#merge-bus)
   accepts unlimited PRs. During a backlog, aim for **10+ distinct originals**
   in one merge. Join the existing draft and fix blockers in parallel. Resolve
   conflicts **before boarding**. Review the resolution and the whole group.
   Keep originals in draft. One group can assemble while another runs.
6. **Finish.** The coordinator [claims `MERGE-main`](../../../engineering/agent-coordination.md#finish-a-pr)
   before final integration, including any refresh from main. Verify parents
   and the [Ready gate](../../../engineering/continuous-integration.md).
   Revalidate on drift. Merge via GitHub pinned to the reviewed head and confirm
   every original head on main. Report on each PR. Release the slot on success
   or blockage. Keep work claims during repairs. Post `RELEASE <claim-id>` when
   finished or yielding.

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
  has host-specific failures. Recheck affected rendering and key bindings.
  Only the frozen integration PR goes Ready for a group. Confirm exact parents
  before Ready and merge. Re-verify after any refresh.
