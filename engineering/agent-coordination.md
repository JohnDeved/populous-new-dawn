# Working alongside other agents

Keep [#1652](https://github.com/JohnDeved/populous-new-dawn/issues/1652) open. Its
comments tell independent sessions which edits and resources could collide. Use
the work issue for priorities, acceptance and blockers, and the linked draft PR
for delivery, review and evidence. Use `Refs #1652` for protocol changes.

## Start or resume

1. Read the user assignment, work issue, open PRs and all pages of #1652.
   Compare outcomes, dependencies, symbols, tests and generated outputs as well
   as filenames. Existing ownership and explicit assignments take precedence.
   Confirm the actual base, HEAD, worktree and dirty paths.
2. Before writing, append one claim per isolated branch. Use a distinct session
   name even on a shared GitHub account. A parent can post for a writer and pass
   the link in the brief. Readers need no write claim. Count active workers and
   reviewers under the [existing budget](../AGENTS.md#start-and-ownership).
   Coordinate any competing worker slots with the other parents here.
3. Refresh through your own comment before editing. Save its permalink in the
   work issue or draft PR so a resumed session can find the original claim.
   On resume, inspect later comments and the actual branch before reusing it.
   A released claim requires a new claim.

```text
CLAIM <feature-branch>
<session> · #<work issue> · <outcome> · base <full SHA>
Writes <specific paths, symbols or generated outputs>
Shared <isolated, or shared host and resources>
```

With authenticated GitHub CLI access, `node scripts/coordination.mjs` reads
all comment pages once. It shows original claims, their latest updates, duplicate
branch names and links to notes needing manual review. Read those notes and the
latest conversation. The command cannot detect overlapping behavior, distinguish
sessions behind one account or grant ownership. Edited, unrecognized and
cross-account events require manual interpretation. If the command fails, use
GitHub directly. If access is blocked, report the gap, preserve work and continue
independent investigation. Never interpret a failed read as an empty thread.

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
