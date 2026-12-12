# Swarm dots on the globe (#1496)

## Campaign route

In All Missions choose Mission 10. Set 2× speed through Game settings,
Options and Browser compatibility and help. Control-right-click Swarm
to focus charging. With one shot, select the Shaman, use the minimap
near (29,−5), select Swarm and click nearby open ground. Press Enter
after the insects appear. The check uses real buttons and pointer input,
reads live children and forwards the original canvas draws.

On 43625b55c4999f2e2440d6981f1661f7f773cb3a, Blue spent the earned
shot on (31,−9). Effect 1135 had 60 children at turn 700. At turn 729
the visible globe had zero insect draws. With the correction, the same
route and turn produced 360 opaque 2×2 draws at 184 distinct positions.
At turn 900 the effect and the dots were gone. The first exploratory
assertion counted both resolution branches. Native execution established
that only one branch runs, so the final scenario compares the complete
multiset of six draws per child at this viewport.

## Native comparison

The probe uses executable SHA-256
`3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`
and checks PAL0-C.DAT against the imported HUD manifest. It supplies
the view, palette index 172, the normal opaque D3D drawing mode, a
visited cell and one model 27 child with ten signed jitter words.

- 00510e1a copies the controller tribe into the child allocation.
  00510f5b starts the five offset pairs at +0x76. 00510b4c and
  00510b6a set and clear the hidden bit at +0x35 during building visits.
- 0041deb0 excludes hidden children. 004f1280 admits a local owner
  before fog and terrain checks. For a foreign owner, an unseen cell
  under fog or the owner bit in cell byte +15 suppresses the child.
  This reads the same low bits published by [Spy Towers](spy-tower-stock-radius.md).
  The region check belongs to the child cell before applying offsets.
- 0041e172 queues the center. 0041e207 calls 0041e4e0 five times and
  0041e216 restores the coordinates. Bucket 7 paints last offset first.
  At widths over 320 the path through 0041e856 emits a 2×2 quad per
  point. Otherwise 0041e9ab submits a single point. Both use the same
  dark outline color. The probe intercepts only 0047d980 or 00527d10.
- All 512 comparisons matched, including 1,068 draws with signed
  offsets, duplicate positions, seam crossings, fog, owner, region and
  hidden controls. Output SHA-256
  `ab4f54ecdcf4175a511a4aeba29be25bdd8347446649c7b82394d5219078535a`.

This checks the supplied cell and the player cast. Mixed-cell ordering,
the original outer traversal and final native pixels are unverified.
The change leaves particle motion, ground presentation, damage, sound
and the Mission 3 admission path unchanged.

## Reproduction

```sh
python -B scripts/check-native-globe-swarm.py "$EXE"
node --test tests/globe-swarm.test.mjs
node scripts/local-render/harness.mjs --mission 10 --port 4302 --timeout 600000 \
  --scenario scripts/local-render/mission10-globe-swarm.mjs \
  --browser "$CHROMIUM" --output "$FRESH_OUTPUT"
```
