# Metadata-free discovery in the original PE32

Two fresh Ghidra 12.1.3 runs produced byte-identical verified output. This
snapshot contains **derived entry addresses and analyzer classifications** only;
it does not contain executable bytes, original assets, or decompiled code.

| Set | Entries |
| --- | ---: |
| Ghidra-discovered local executable entries | 4,212 |
| Non-thunk entries (may include compiler or library code) | 4,189 |
| Local thunks (linkage) | 23 |
| External entries excluded from the local inventory | 247 |
| Other excluded internal entries | 3 |
| Both discovered and among the selected exports | 1,284 |
| Selected but not discovered in this pass | 68 |
| Discovered but not selected (2,905 non-thunks and 23 thunks) | 2,928 |

Overlap is calculated against the 1,352 generated export addresses at
`2d0552f2`. Of the overlapping entries, 958 have an assessment in the
[progress ledger at that revision](https://github.com/JohnDeved/populous-new-dawn/blob/2d0552f2fd59ee274b19228c621c6ae3ce5128cc/decomp/function-progress.json).
An assessment need not mean implementation. Do not discard the 68 selected
addresses that the fresh pass didn't recognize; their discovery can depend on
different analysis or manual identification. Do not use 4,212 as a definitive
count of game-authored code or as a completion denominator. The selected
1,352-export progress ledger and its statuses are unchanged.

[Entry list](entries.tsv) · [Manifest, configuration, and hashes](manifest.json)

## Reproduction

Use the repository's `scripts/decomp.py inventory` with the original `D3DPopTB.exe`
identified by the manifest SHA-256, as data, Ghidra and a full JDK supplied through `GHIDRA_HOME`
and `JAVA_HOME`, and a fresh `--output` path. Both runs used the pinned
Ghidra 12.1.3 archive and Temurin 21.0.12.1+1 Linux x64; the JDK archive
SHA-256 was `ce79869e1307ed8ee1e2baa86a412b1eb5b75d10a01006d788a6f968bcfaee94`.
The original is never executed. The importer checks the PE and its loaded
section bytes, analyzes with one CPU, and requires a fresh completion receipt.
No community annotation metadata was imported. There were non-fatal analyzer
warnings about an invalid PNG candidate and a disassembly target outside the image.

To regenerate the TSV, start with the header
`entry<TAB>rva<TAB>kind<TAB>raw_section` and write the `functions` array
in its verified order, using those first three keys and `rawSection`, with
tab separators and an LF after every line. There is no absolute local path in
this published snapshot.
