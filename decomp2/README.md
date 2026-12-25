# The original program

`names.json` is the one place for names of functions, globals and records in `d3dpoptb.exe`. `decompile.py` turns the program into C with them. The C code is not committed.

    GHIDRA_HOME=... JAVA_HOME=... python3 decomp2/decompile.py path/to/d3dpoptb.exe

The first run takes about 4 minutes, later ones under 2.

| `confidence` | Meaning |
| --- | --- |
| `confirmed` | We studied it or compared a port with it |
| `hint` | Name from the community project [pop3-rev](https://github.com/hrttf111/pop3-rev), not checked |
| `library` | C runtime, recognised by Ghidra |
| `none` | Unknown. Only its group is given |

- A `hint` field next to `name` is the community name we replaced.
- `group` is the system a function belongs to. It is judged from its place in the program and its callers.
- Record fields are `[offset, type, name, note]`. Types: `u8` to `u32`, `i8` to `i32`, `f32`, `f64`, `char`, `wchar`, other records, with `*` and `[n]`.
- `object` is the common part of all 179-byte object records. `person`, `building`, `building_plan`, `vehicle`, `scenery` and `blast_wave` are the same record with the fields of that class.

There is no random number function: the program repeats `r = r * 0x24A1 + 0x24DF`, then rotates `r` right by 13 bits, wherever it draws. `game_state.random` belongs to the simulation, `cosmetic_random` to sound, messages and some effects.
