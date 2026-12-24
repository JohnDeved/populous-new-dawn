# How much time can four better balanced test shards save?

[Issue #1422](https://github.com/JohnDeved/populous-new-dawn/issues/1422)
asks whether assigning slow tests first reduces the time spent waiting for
the last shard. This study leaves the [Ready gate](continuous-integration.md),
its four workers and its resource policy unchanged.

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

## Estimate on a second hosted run

[Run 51511228190](https://github.com/JohnDeved/populous-new-dawn/actions/runs/51511228190)
changed only two guide files. Its test inventory, input fingerprint and
concurrency matched the first run. Shard 2 finished its tests last this time.
The longest process took 596.7 seconds, down from 776.1 with the **same**
assignment. The range of setup times was 44–53 seconds.

Keeping B fixed, sum the second run's available summaries by their new
shards. Add back the difference between process time and summary time,
including the nine unreported files. Keeping that difference on each
original host gives a longest process of 553.1 seconds. Spreading the total
evenly per file gives 548.7 seconds. Both estimates assume a file's measured
duration transfers to another host. Only A ran on GitHub in this comparison.

## What moves when one file changes?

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

Each cell counts unchanged files that moved since the previous merge under
the same method. Paths added or edited after training can still move in the
last column. With the [first addition](https://github.com/JohnDeved/populous-new-dawn/issues/1422#issuecomment-8021832294),
the two alternatives differed by less than a second under either estimate.

Weights can go stale. After [the PNG reader optimization](https://github.com/JohnDeved/populous-new-dawn/issues/1681#issuecomment-8022340690)
in #1682, the unchanged `integration-composed-spells.test.mjs` reported
26.7 seconds versus 67.8 in #1661. A file hash alone cannot detect a change
in the cost of a dependency.

## Local comparison

Run A, B, B, A on the same Linux machine, one shard at a time. Reverse the
order of each assignment's shards for its repeat. Keep the existing runner's
`shared-helper-drift` decision and file concurrency of one throughout.
Measure setup separately. Compare the longest of the four observed test
processes in each pass and check every file and test outcome before drawing
conclusions. This design cannot measure queue delays or simultaneous runs on
four GitHub hosts.

The first A pass took 1,504.6, 1,475.1, 1,347.1 and 1,175.7 seconds in shard
order. Setup took 7.9–9.3 seconds per shard. The logs account for all 1,261
files, including direct TAP successes for the nine without summaries.
There were 10,422 passes, eight skips and one failure.

On shard 3 the [Mission 18 checkpoint test](https://github.com/JohnDeved/populous-new-dawn/issues/1696)
reached its 45-second bound. Three isolated controls failed the same way.
A separate [diagnostic](https://github.com/JohnDeved/populous-new-dawn/issues/1696#issuecomment-8023198535)
retained the failure and observed matching worlds through turn 3,000 at
53.18 seconds. The original failed process stays in the measurements. Its
time omits work after the deadline.
