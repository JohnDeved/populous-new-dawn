# Mission 20 Boat House at (-18, -38)

[Issue #1335](https://github.com/JohnDeved/populous-new-dawn/issues/1335)
has two distinct questions. Does a player have a way to finish the site?
Does the original scheduler allow the same progression?

## Browser observation

Start Mission 20 through All Missions, leave the Shaman selected and use
Buildings to place a default-orientation Boat House at (-18, -38). Six Braves
take the order. The footprint includes Wildman 242 at (-17, -41). Focus
Convert Wild charging with Ctrl + right-click. Once the first log is in,
wait for a shot and cast it on that Wildman.

The [two initial runs](https://github.com/JohnDeved/populous-new-dawn/issues/1335#issuecomment-7638648390)
on `e0bd82029af63c8dca399ab95fd5cf17270fea76` used different click times.
Without intervention the plan remained at zero progress through turn 885.
With intervention the cast registered on 483, Wildman 242 was absent on
494 and construction began on 606. The change to vertex 2301 from height
2 to 1 coincided with foundation allocation. The fifth log completed the
building on 862. These turns describe the observations, not deadlines.

Run the bounded intervention check from the checkout root with a fresh
output directory, an available port and a local Playwright Chromium binary.

```sh
node scripts/local-render/harness.mjs --mission 20 --port 4256 --timeout 420000 \
  --scenario scripts/local-render/mission20-dock-grade.mjs \
  --browser "$CHROMIUM" --output "$OUTPUT"
```

The check uses camera focus and projection to find the canvas pixels. It
observes turns after placement, including the waiting interval before casting.
There are no injected actors, spells, terrain edits, forced turns or direct
simulation commands. See `site.json`, `cast.json`, the rendered frames and
the harness receipt. A missing target, untrusted input or skipped turn fails
the check. The observation starts after the placement click.

In the live preparation path, `prepareBuildingSite` applies a single height
tolerance to every vertex. The scan counts the Wildman as an opposing person.
Task 5 immediately returns to Work. At this site it can recur every 16 counts
while the Wildman remains and the terrain passes the uniform tolerance.

## Isolated original decisions

Run `python -B scripts/check-native-m20-boat-grading.py "$EXE"` in the
documented native environment. The probe checks the executable, Mission 20
level, balance, geometry and animation inputs. It uses object 83, shape 43,
angle 0, the actual 14-vertex footprint for grading and six supplied workers.
Land vertices 2042 and 2170 stay at 2. Vertex 2301 starts at 2 in the level
file. Only its height varies within each group.

| Height at 2301 | Empty site, ready workers | New worker scan | Allocation requested with six workers in departure phase 6 | Ready workers with Wildman on site |
| --- | --- | --- | --- | --- |
| 0 or 1 | Work | No grading requested | Yes | One task 5, five Work |
| 2 | Six Level | All return 2 without a choice | No | Six Level |
| 3 | Six Level | All choose index 13 | No | Six Level |

The scheduler at `004b8470` calls `004043f0` and uses shoreline target zero.
The worker scan at `00497030` uses plan height one and rejects differences
of one or less. A retained index during repeated strikes is distinct from a
fresh scan. Here the vertex stayed at two through the observed preparation
interval. The test supplies phase entry, work, cell contents and crew slots.
It refuses the allocation request and does not run movement between phases,
natural Wildman behavior, an entire native mission or the browser's foundation
pass. Replacing only the scheduler leaves these workers without a grading
target. No gameplay or parity change is established by this probe.
