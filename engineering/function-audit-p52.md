# Function audit P52: HUD dispatch, tutorial, ignition and combat producers

Reviewed against the application tree of `59fcdd4cc0743a99fe1083c8d4201bd766785609`,
unchanged in base `cc668d503eb943958738d776fa7941ce01ba0d39`. Native data are from
`D3DPopTB.exe` SHA-256 `3a5065c7420b3fcde208bf220bc86dfbac95e025ab2492caf9c7ea5308dfbe4f`.
Static native controls are not claims of executing the original game. No application or denominator changes.

| Address | Evidence and limits |
| --- | --- |
| `0044ac00` | `00522570` invokes the HUD. Raw `0044aecb` checks panel state 2; `0044aef1`–`0044af0d` require callback, draw-enabled, live and owner fields, not input enabled. Undiscovered spell row runs its draw callback despite input flag zero. Exact JSX with original spell draw helper and real React elements yields M1 3/0/0/3 and M16 16/0/0/16 draw calls across Spells, Buildings, Followers, Spells. Two undiscovered cards in each do not select; Blast still toggles. Same-tree #1380 physical hosted archive 16004238200 has four passed browser sprite-to-reference crops; this does not prove a native render result or empty-slot suppression. |
| `00492d20` | Native `0048cc60` case 0x73 (1143 minus 1028) reads an operand and invokes this selector. Values 0/1/2 select native records 0x27/0x26/0x28 and clear peers. Normal authored Tutorial stage is 0 through T7; the first eligible opcode 1143 resolves token 109 to argument 2, and T8 reaches stage 1 with welcome string 525. Exact command on separate real Tutorial world gives byte-identical serialized state; values outside the supported gate are not ordinary claims. Both tutorial tests pass. Missing interface state mutation, not missing text. |
| `004a6210` | Ordinary Lightning contact reaches `004a7b60` state 5, class dispatch then defaults remaining to 76 at native `004a6316`. Exact unmodified M6 public charging earns one Lightning at T2988; accepted cast spends it on authored tree 186, table slot 194. T2999/3000 remaining 76, T3001 75 and logs 3.96, others unchanged. Do not duplicate the explicit timer override or full burn update. |
| `004e5950` | Native original table bytes at 0x59d8c8 map producer 5 to `004e5950`: gate type 3, find eligible person, allocate with their ID. Real unmodified M1 T62 visit has state 0x12066b, type 9 only, nine free slots; authored Brave 35 is eligible. Attempts increase to 1 without type 3 appearing. Prior turn has no attempt, copied bit-3-off and seeded duplicate arms would fail original predicates, with no new allocation. No promise of original exact selected ID, scheduler or later effects. |
| `0051fcd0` | Raw `0051fcd4` tests reload byte with compare/carry and returns true iff zero; ordinary scanner at `004d4787` skips target evaluation while reloading. Exact M10 authored Firewarrior 9 after T128 baseline, same controlled target 158 added to both arms. T132 ready arm immediate record 22 and two aimed shots, cooling arm no order and no shots; 13 adjacent cooldown tests. No complete reload or target behavior claim. |

Not counted: discovery-only pause and world-selector leaves, already-rated camera branches,
controlled-only Angel terrain ring, unverified native-state admission for unsupported coastal trees.
