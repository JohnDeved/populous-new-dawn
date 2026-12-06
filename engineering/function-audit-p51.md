# Function audit P51: result, globe, input and effect boundaries

Reviewed against `59fcdd4cc0743a99fe1083c8d4201bd766785609` (the `#1380` squash), with
`D3DPopTB.exe` SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
Original evidence is static code/data unless specified. The seven rows classify existing behavior and
gaps; they do not supply implementations, change the selected inventory or assert overall game parity.

| Address | Matched evidence and controls |
| --- | --- |
| `00407060` | `0043c7a0` closing state case 8 starts a 40-turn morph, sets building state 5, and the original `00403280` dispatcher visits this sink routine. Delayed signed descent subtracts six and retires below minus 799. Authored M3 player sends a Shaman to Temple Vault 92 after the ordinary intro: T1061 closes; T1101, T1165, T1301 and T1661 still contain the same inactive object. Temple unlock succeeds. Untouched twin retains the active object and no reward through T2000. Both arms independently rerun. |
| `0041cee0` | Ordinary `00522570` draw mode 2 calls this overview compositor rather than ground rendering; original star stream starts at seed 123456789 with 1,000 trials. Port overview and terrain-texture readiness select the real globe BufferGeometry and projected/clipped star attributes. Eight scoped globe, atlas and parent closure tests passed; not a new browser or native-visible count. |
| `0041e3d0` | Normal `0041deb0` cell walk uses class 5 with a separate model-12 branch; raw flags for 1–6 include bit 4, model 7 lacks it. Bucket 2 feeds the already-assessed `0041e5b0` marker pass. Exact app authored M1 tree 3 model 1 and M10 tree 60 model 3 each emit six paired triangle vertices in the centered isolated draw call; absent, exhausted and wrapped-off-rim controls emit zero. Actual conversion/projection; drawing context mocked. |
| `00448fa0` | Ordinary native loss result phase 0 stops an active flyby. Exact controlled M3 true loss T31 to T32 changes flags 21 to 20 and mask 64 to 4; inactive loss stays flags 20, and active no-loss stays 21 and 64. Distinct from general UI mask semantics and separate saved-site camera tracking. |
| `004860c0` | Original caller `0041903e` sets the completion bit then passes signed level minus one at `0041904e`; `00486143`/ `00486150` copy the word to the indexed 0xa4-byte record; discovered consumer `00485e40` tests bit 0. Production store on real T447 to T448 world transitions: M6 continuation and loss remain empty, controlled M6 win records 6, repeat remains 6, M2 win adds 2; outcome was not injected. Five arms independently rerun; no live profile file or browser write. |
| `004b0870` | Original installed window procedure at `004b0d1b` routes keyboard messages to the handler; raw `004b0a78`–`004b0aaa` admits a fresh key edge and release, not repeated down. Independently fetched hosted artifact 16004238200 (SHA-256 `194f7188277402a126279b2e8bc3d5b6d4c925a643bdbc36a24447495d9ece9a`, run 47688874719) on synthetic `d065168004c0be9311297ef9c36580753ca22c85`, identical tree to reviewed squash. In both episodes Help to Options remains stable across three trusted repeats, then release and fresh Escape returns to Main. |
| `00511a60` | Segment model 42 follows model-minus-one dispatch at `00509c24`, index 0x29 and call at `00509ff9`. Native signed comparison only raises an origin below its sampled terrain. Actual Lightning step independently checked flat height 512: 487, 512 and 537 become 512, 512 and 537. Separate origin 100 on 256 clamps; 600 stays above. |

The already-assessed boat-ejection caller gained corroborating evidence, but its driver promotion
leaf is discovery-only. The Angel terrain ring remains out of this batch pending ordinary admission
evidence. The M6 incorrect result-camera target remains separate.
