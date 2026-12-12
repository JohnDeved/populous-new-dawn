# Mission 9 Matak opening timber request

## Scope

The current script interpreter reads 1165 and 1166 for Mission 9 Yellow. The original handler at 0048cc60 cases 0x89 and 0x8a distinguishes literal enable tokens from field references. The four references resolve to 5, 40, 0, 0. 00491490 passes those values to 004f2220, which writes the first two low bytes as search radii and packs the last two into the center word. A zero center uses the tribe origin. 004f2260 reads the 0x20000 flag. 004627f0 and 004e5810 require state bit 1 and fewer than two active type-1 tasks.

The browser starts from All missions → Mission 9. On `32c1b963114f72045e6cbf18504ee53d6bc3a0c3`, turns 11 through 260 kept both commands pending with six idle Braves, ten free task slots and no attempts by producer 11. Replaying the three orders separately reached an unsupported live order 9 after commands 7 and 3 succeeded. The fix binds the existing early-response and housing producers to this opening, adds the alternate timber request, and lets the ordinary queue carry the third command through to its arrival callback.

## Original comparison

Run `python -B scripts/check-native-mission9-matak-timber.py "$POPULOUS_EXE"` with the repository native environment and Node available. The script verifies the D3D executable SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`, script 028 SHA-256 `4590b31dec6abf71273d37e20d66c3a445f18377e20f1c8c5dca8d9436b0c40e`, level header and data, constants and animation inputs. It checks all 86 browser trees against the level records. Startup grid and walk masks have SHA-256 `2eab2a2bd28542dbfb3d367863dcd89f90c1408562bbe32c3ddf4826597c548d`. Tree roster SHA-256 is `dd9d6cc33286bfac42e21e89609e529c084016ef95ed398066e104185321adb3`.

Unicorn runs 0048c6b0 and the actual producer and dispatch routines. Hooks observe without replacing any callees. The comparison supplies three tribes, alliance masks, the Shaman's origin 0x5046, six state-19 Braves at spawn in the stated list order, terrain, tree links, empty enemy lists and the scheduled calls to 00461f90, 004625e0 and 004623e0. It omits person movement and recurring scripts. The visit numbers below apply to these inputs. They do not prove the natural original mission clock.

| Visit | Observed behavior |
| --- | --- |
| 62 | Type 9 takes slot 0. Housing takes slot 1 and gets no home. |
| 126 | Type 9 and alternate type 1 coexist. Search starts at 80 with limit 6479. |
| 128, 130 | 004f89d0 visits at most 40 entries each time. The index reaches 120 and then 132 after finding tree 147 at 0x5c50. |
| 132, 134 | 004c7a60 takes the selection lock and checks two Braves through 004f7dc0 and 004f3a20. |
| 136, 138 | Phases 6 and 8. The concurrent response scan still consumes intervening turns. |
| 140, 142 | 00435730 receives 7 to 0x5c50, then 3 and 9 to 0x5046. The slot is released on its following visit. |

With the supplied list reversed, 13 and 12 replace 8 and 9. One Brave receives the same orders at 138. No available Brave produces no commands. In a separate empty-map control, the search releases on its 162nd dispatch. The first exploratory setup omitted the three-tribe count and issued the pair at 138. That result is superseded.

## Boundaries

The order-9 case already in the person update evaluates the even counter and both signed distances below 112. Its live callback now follows 00432590 → 004d58c0, publishing the existing loose timber and sound path. The probe records dispatch only. The later harvest, drop positions, object allocation, sound and turn numbers are browser observations. The probe does not establish scenery allocation limits. Acquisition of a person carrying timber, delivery into an existing building, attribute-31 follow-up actions, arbitrary territory encounters and general computer behavior remain open. Player order-7 replacement and original executable inputs are unchanged.


## Browser continuation

At 69e9838eb21fa372637191eb055f522858b91e59 the local render harness ran `scripts/local-render/mission9-matak-timber.mjs` with `--mission 9` from All missions. The two workers had orders 7, 3 and 9 at turn 140. Public Save at 159 and Load restored the same state. The restored run matched 142 samples through turn 300, including one loose log at 264 and a second at 282. The harness observes the existing simulation clock without injecting actors or orders. The Mission 9 save validator requires the authored Yellow timber search state. Older development checkpoints that lack it are incompatible. `tests/mission9-matak-timber.test.mjs` checks rejection without replacing stored data and current-format continuation.
