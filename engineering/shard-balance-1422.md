# Does balancing by duration shorten the last test shard?

**Keep round-robin.** With duration balancing, the longest process took
130.7 seconds longer in the [first pair](https://github.com/JohnDeved/populous-new-dawn/pull/1672#issuecomment-8026991880)
and 88.2 seconds less in the reverse order. Both pairs covered the same
tests, but the outcomes differed in each pair. The trial for
[#1422](https://github.com/JohnDeved/populous-new-dawn/issues/1422) leaves the
[Ready gate](continuous-integration.md), its four workers and its resource
policy unchanged.

## Why measure it

In [run 51508098683, attempt 1](https://github.com/JohnDeved/populous-new-dawn/actions/runs/51508098683),
the first test process to finish took 361 seconds and the last took 776.
Quality and build finished in 91 seconds. Each shard had nearly the same number
of files.

| Shard | Files | Node summaries | Before test step (s) | Test process (s) | Whole job (s) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 316 | 314 | 71 | 776.1 | 858 |
| 2 | 315 | 312 | 73 | 763.6 | 846 |
| 3 | 315 | 314 | 48 | 570.8 | 627 |
| 4 | 315 | 312 | 43 | 361.2 | 412 |

Job and step timestamps come from GitHub. Process time comes from each
shard's single test group's `wallMs`, including Node startup and teardown.
Individual Node summaries omit some of that work. The four timing ZIPs
matched GitHub's SHA-256 digests and their receipts agreed on the inventory,
runtime, source and successful execution. The hosted merge
`db1d8a21b0222b1780a61ddcedbb31bd35f922f7` and the local trial commit
`364f33e2b2531a74dd9a9f6e715fdff97b91d50c` share tree
`a98feb70eec07c802c41886f6f6425bf0a2b8e3c`.

## Freeze the assignments before measuring

Use only that hosted run for estimates. Match summaries by path and file
SHA-256. Give each of the nine files without a summary the median of the
other 1,252 durations (256.406067 ms). Distribute the remaining difference
between total process time and estimated durations equally across all 1,261
files (427.850728 ms each). Round to whole nanoseconds.

- **A** uses the existing sorted round-robin assignment.
- **B** takes the longest estimate first, breaking ties by ascending path.
  Give each file to the lightest shard, breaking ties by lowest index.
  Restore the original sorted order within each shard. The predicted loads
  are all about 618 seconds. These estimates use the training sample itself.

The [replay snippet](https://github.com/JohnDeved/populous-new-dawn/pull/1672#issuecomment-8021229881)
preserves the exact assignments and their checksums after the archives expire.

## Local comparison

I ran four passes in the order A1, B1, B2, A2 on one Linux machine with a
four-CPU quota and 16 GiB of memory. Each of the 16 processes ran alone in
a fresh checkout of the same commit, with the frozen lockfile, Node 24.19.0
and pnpm 11.25.0. All used the runner's `shared-helper-drift` decision and
file concurrency of one. Shard order was 1–2–3–4, 3–4–1–2, 2–1–4–3 and
4–3–2–1. Time for controls and other work between processes is excluded.

Each pass covered all 1,261 files once. Each produced 1,252 file summaries
and nine direct TAP passes without summaries. The names and multiplicities
of all 10,431 tests matched, including eight identical skips. The training run
and the second GitHub run below had the same tests and skips as A1 in the
same order within each shard, with 10,423 passes and zero failures.

| Pass | Four processes in shard order (s) | Longest (s) | Sum (s) | Setup range (s) | Passed | Failed |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| A1 | 1,504.6 / 1,475.1 / 1,347.1 / 1,175.7 | 1,504.6 | 5,502.5 | 7.9–9.3 | 10,422 | 1 |
| B1 | 1,438.7 / 1,635.3 / 1,307.3 / 1,485.5 | 1,635.3 | 5,866.7 | 8.4–10.6 | 10,421 | 2 |
| B2 | 1,578.3 / 1,543.1 / 1,570.6 / 1,631.3 | 1,631.3 | 6,323.2 | 8.6–13.8 | 10,420 | 3 |
| A2 | 1,719.5 / 1,572.2 / 1,477.5 / 1,359.9 | 1,719.5 | 6,129.1 | 9.3–13.6 | 10,422 | 1 |

Each value is B minus A in seconds. The change in the longest process
equals the change in the four-process mean plus the change in the slowest
process's excess above that mean. The last column also includes checkout,
installation, preflight checks and receipt handling. All changes use
unrounded times.

| Pair | Longest (s) | Sum (s) | Mean (s) | Excess above mean (s) | Longest including setup (s) |
| --- | ---: | ---: | ---: | ---: | ---: |
| B1 minus A1 | +130.7 | +364.2 | +91.1 | +39.6 | +135.6 |
| B2 minus A2 | −88.2 | +194.2 | +48.5 | −136.7 | −89.5 |

B used more total process time in both pairs. In the second pair its
slowest process was closer to the mean by 136.7 seconds, offsetting the
48.5-second rise in the mean. Even with the same assignment, the slowest
A process varied by 214.9 seconds between passes.

The [Mission 18 checkpoint test](https://github.com/JohnDeved/populous-new-dawn/issues/1696)
reached its 45-second bound in every pass and in three isolated controls.
A separate [diagnostic](https://github.com/JohnDeved/populous-new-dawn/issues/1696#issuecomment-8023198535)
retained the failure and found all 22 checkpoint comparisons equal through
turn 3,000 at 53.18 seconds.

The [Mission 22 admission test](https://github.com/JohnDeved/populous-new-dawn/issues/1673#issuecomment-8024262283)
passed in A1, A2 and three isolated runs. It exceeded its 25-second
preparation limit in B1 and B2. In B2 the case with
[one startup visit](https://github.com/JohnDeved/populous-new-dawn/issues/1673#issuecomment-8029933557)
also hit that limit. Three subsequent
[two-file controls](https://github.com/JohnDeved/populous-new-dawn/issues/1673#issuecomment-8030134344)
had different failures, four in 24 results. The controls are separate from
the table. The bound applies only to preparation within each test.

All seven failures stay in the totals. A timeout can omit later work.
This comparison cannot establish why a test timed out or predict the
elapsed time on four concurrent GitHub workers. Before changing the gate,
repeat on one candidate with matching coverage and outcomes and show a
shorter slowest job including setup.

## Estimate on a second hosted run

[Run 51511228190](https://github.com/JohnDeved/populous-new-dawn/actions/runs/51511228190)
changed only two guide files. Its test inventory, input fingerprint and
concurrency matched the first run. Shard 2 finished its tests last this time.
The longest process took 596.7 seconds, down from 776.1 with the **same**
assignment. The range of setup times was 44–53 seconds.

Keeping B fixed, sum the second run's available summaries by their new
shards. Add back the difference between process time and summary time,
including the nine unreported files. Keeping that difference on each
original host gives 596.7 seconds for A and 553.1 for B. Spreading the total
evenly per file gives 589.3 seconds for A and 548.7 for B. These are estimated
reductions of 43.6 and 40.6 seconds using the same accounting on both sides.
Both assume a file's measured duration transfers to another host. Only A ran
on GitHub in this comparison.

## What moves when files change?

I replayed placements on later successful merges with the original weights.
New or changed files get the fallback cost. The last column keeps each
unchanged path and hash from the training inventory on its original B shard.
It drops removed files and places all unrecognized paths in sorted order
on the lightest remaining shards.

| Test inventory change | A | Recompute B | Keep original B placements |
| --- | ---: | ---: | ---: |
| [One addition in #1654](https://github.com/JohnDeved/populous-new-dawn/actions/runs/51513605923) | 671 | 465 | 0 |
| [One edit in #1661](https://github.com/JohnDeved/populous-new-dawn/actions/runs/51519314749) | 0 | 740 | 1 |
| [One edit in #1682](https://github.com/JohnDeved/populous-new-dawn/actions/runs/51523108952) | 0 | 984 | 2 |
| [One addition and one edit in #1695](https://github.com/JohnDeved/populous-new-dawn/actions/runs/51526471165) | 1,171 | 712 | 2 |
| [Four edits in #1709](https://github.com/JohnDeved/populous-new-dawn/actions/runs/51536798764) | 0 | 915 | 2 |

Each cell counts unchanged files that moved since the previous merge under
the same method. Paths added or edited after training can still move in the
last column. With the [first addition](https://github.com/JohnDeved/populous-new-dawn/issues/1422#issuecomment-8021832294),
the two alternatives differed by less than a second under either estimate.

Weights can go stale. After [the PNG reader optimization](https://github.com/JohnDeved/populous-new-dawn/issues/1681#issuecomment-8022340690)
in #1682, the unchanged `integration-composed-spells.test.mjs` reported
26.7 seconds versus 67.8 in #1661. A file hash alone cannot detect a change
in the cost of a dependency.

## How much does runner speed matter?

I checked the [next six successful merges after #1654](https://github.com/JohnDeved/populous-new-dawn/issues/1422#issuecomment-8026309543).
Each layout covered every file once, including nine without summaries per run.
Across those transitions A moved 1,171 unchanged files. Recomputing B moved
3,351. Keeping each matching file on its original B shard reduced that count
to seven. A file can count again on a later transition.

The table shows how much shorter the longest test process **would be**
under B, in seconds. A negative value means B would take longer.
Only A ran on these GitHub workers.

| Assumption | Median reduction | Range | B faster |
| --- | ---: | ---: | ---: |
| Keep unreported time on each worker | 102.0 | 68.3 to 224.4 | 6 of 6 |
| Spread unreported time per file in both A and B | 88.0 | 60.5 to 217.4 | 6 of 6 |
| Adjust moved durations using #1653 as a reference | 19.9 | −190.3 to 211.2 | 4 of 6 |
| Adjust using a single local machine as a reference | 6.4 | −50.9 to 156.5 | 3 of 6 |

For the last two rows, keep unreported time on each worker. For each
worker take the median ratio of its reported file times to matching reference
times. Multiply a moved duration by the destination ratio divided by the
source ratio. The local reference uses 1,251 positive passing summaries
from the first A pass and never influences placement.

For example, #1661 took 685.8 seconds. Moving its file times unchanged
predicts 617.5 seconds, but adjusting against the local reference predicts
736.7 seconds. These ratios mix runner speed, workload, dependencies and
contention. The direction of the estimate depends on the assumptions.

The [nine files without summaries](https://github.com/JohnDeved/populous-new-dawn/issues/1422#issuecomment-8028595999)
have direct file-level passes in each TAP log set. Together they reported
0.764–0.870 seconds per run in the six later merges. For a separate check
I kept the layouts fixed and moved each of those durations from its source
worker's residual to its destination. This changed B's longest estimate by
at most 0.288 seconds with the other residuals fixed.

## How long did the gate wait for tests?

Across those six runs, the longest process always belonged to the last job
among the four shards and quality/build. The last shard was 2, 1, 3, 4, 2
and 3 respectively. It finished 684–813 seconds after quality/build.
GitHub then started Full check within 2–3 seconds. That job took 45–74
seconds, including 22–43 for checkout and 2–3 to validate the receipts.
These are whole-second job and step timestamps.

In [#1680, after that sample](https://github.com/JohnDeved/populous-new-dawn/issues/1422#issuecomment-8027977660),
the last shard finished 9 minutes 28 seconds after the browser checks.
Full check finished 79 seconds later. The process estimates above exclude
setup, queue time and this final job.
