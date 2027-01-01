# How the C++ is written

The C in `converted/` becomes C++ that a stranger can read, with the same results to the bit: state, random numbers, order of effects, quirks. [PLAN.md](../PLAN.md) says which parts of C++ are allowed, and it wins over this page.

## Before and after

```c
void draw_walk_speed(int param_1)
{
  short sVar1; uint uVar2; uint uVar3;
  uVar3 = (int)movement_types[*(byte *)(param_1 + 0x30)].speed >> 2;
  if (uVar3 == 0) {
    uVar3 = 1;
  }
  uVar2 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
  sVar1 = movement_types[*(byte *)(param_1 + 0x30)].speed + (short)(game_state.random % uVar3);
  *(short *)(param_1 + 0x5f) = sVar1;
  if ((*(byte *)(param_1 + 0x16) & 8) != 0) {
    *(short *)(param_1 + 0x5f) = sVar1 * 2;
  }
  return;
}
```

```cpp
// 004d6660
/** Draw a new walking speed: up to a quarter above the lowest. Bloodlust doubles it. */
HOOKABLE void draw_walk_speed(Object *person) {
  const i32 lowest = movement_types[person->physics].speed;
  u32 range = lowest >> 2;
  if (range == 0) range = 1;
  person->speed = lowest + next_random(game_state.random) % range;
  if (person->has(Flag3::bloodlust)) person->speed *= 2;
}
```

## Files and functions

- Records are in `records/`, code is in one file per topic, such as `paths/routes.cpp`, in the folder that `converted/` has for it. The header of a folder declares what others call, also functions that are still C. Numbers are `u8` to `u32` and `i8` to `i32`.
- **One function of the original is one function here,** with its address above it. `HOOKABLE` makes it `extern "C"` and weak. Without weak the compiler builds one function into another of the same file, and then hooks and `tests/original/swap.py` miss the call. The build turns each call into a direct one that first asks whether a mod has changed the slot. Inside one file the compiler can also build it into its caller. So functions that call each other very often belong into one file.
- **At this border only numbers, enums and pointers are passed.** Even a record of 2 bytes, passed or returned by value, breaks the call from C. Width and sign stay as in `converted/original.h`, and the build compares them. If the C has a poor type there, such as 4 bytes for a yes or no, change its line. A yes or no that comes in is a `u8` or `i8`, not a `bool`, because a mod can pass 2.
- Every function of the game is declared in the header of its folder. **What it does, its units and special results stand there,** for everybody who calls it. The `.cpp` has the reasons and quirks. Both use the same parameter names. A name that says everything needs no comment.
- Includes name the folder: `#include "records/paths.h"`, `#include "paths/paths.h"`.
- A result that is not a number or a plain yes gets an `enum class`, such as `RouteSearch::none`. Several flags of which only one can be set are an `enum class` too.
- `clang-format -i FILE` puts a file into shape, by `engine/.clang-format`.
- Helpers are `static` and small, one question or one step each: `is_past`, `can_leave_obstacle`, `count_vehicle`. Inside, a reference means that there is an object, a pointer that there may be none. Return early, no `goto`, no pointers to helpers.
- A test that the original repeats in many functions becomes one `inline` helper in the header of its topic, such as `is_friend` or `may_attack`. First compare every copy. They often differ in one detail. `enter_state`, `change_state` for people, `place_on_ground`, `take_creation_args`, `give_creation_args`, `find_living`, `tribe_at`, `cell_of`, `insert_in_own_cell` and `set_picture` are there already. For ways and angles `movement.h` and `world.h` have `angle_between`, `turned`, `direction_to`, `moved_toward`, `way_round` and `angle_when_moving`.

## Names

- A function, global or field has the name it has in `names.json`. TypeScript, the judge and mods use it too. Change a missing or wrong name there first. `class` is a word of C++, so the field is called `kind`. Fields that belong together may form a record: `goal.x` is goal_x, and `position.x` is x.
- Say what a thing is in the game: `shooter`, `lowest`, `range`. No abbreviations. Yes or no reads like a statement: `is_known_to`, `may_attack`, `flies`, `wants_route`. One thing has one word everywhere: wood is not also wood.
- Do not guess. What nobody understands is called `unknown`.
- Comments give the reason, the unit or the quirk. **A quirk always gets one,** or somebody will tidy it away: a tribe of -1 or 255 as an index (`tribe_at`), a range test that passes everything, a counter that nobody reads.

## Records

- Every object is an `Object`. Bytes 0x68 on are a union with one part for each record of `names.json`: `object.as_person.life`, `object.as_vehicle.seats`. A part is named like the record (`PersonPart`, `GuardPostPart`) and stands in the header of its topic; `objects.h` only includes it. **Never read the part of another kind.** No casts between records, no byte offsets in functions.
- Each record has a `static_assert` for its size. `engine/records.py` compares name, place, size and sign of every field with `names.json`; the build starts it. A record that is not in `names.json` is an error, except the few of our own that the script lists. Gaps are written with offsets: `u8 unknown_68[0x9c - 0x68];`. Fill a gap with the names that `names.json` has.
- **Globals are declared once, in the header of their topic in `records/`,** such as `boats` and `boat_count` in `vehicles.h`. A `.cpp` file has no `extern`. None is `const`, not even a table: the compiler would keep its value across calls, but a mod can change it. The build checks both, and the type.
- Numbers of objects are `ObjectId`, tribes `TribeId`. `find(id)` looks one up, `find_living(id)` also tests that it is still there. Use the one the original has.
- How many objects, orders or people there can be is written only in the records. No function has a 2000, an own table by object number, or a number of an object in fewer than 16 bits.

## Flags, lists, cells, angles, numbers

| What | How |
| --- | --- |
| Flags | One `enum class` per flag word, `Flag2`, `Flag3`, `Flag4`: `person->has(Flag4::ghost)`, `set`, `clear`. The type finds the word. Bits that are always tested together get one name. States, models and kinds are `enum class` too |
| Lists | `for (Object *o = first; o; o = o->next_in_list)`, in a cell `o = next_in_cell(*o)`. Some loops of the original read the next object before the body, most after it. Keep that. `add_to(list, object)` puts one in front |
| Cells | `PackedCell` in records and at the border. To calculate: `unpacked(cell).moved(2, 0)`, a `HalfCell` whose `u8` wrap at the edge of the map by themselves. Then `cell_at(place)`. One cell is 2 half cells or 512 units |
| Angles | `u16`, 0 to 2047, 0 is +y and 512 is +x. After adding `& 2047`. `calc_angle` counts y the other way: use `direction_to`, or pass `dx, -dy` |
| Fixed numbers | Say the unit: `share` of 256, sines of 65536. Keep where each term is rounded and cut to 16 bits. `>> 8` rounds down, `/ 256` toward zero, and `%` of a `u32` differs from that of an `i32` |
| Random | `next_random(game_state.random)`, or `cosmetic_random` where the original uses that. As many draws, in the same order, under the same conditions. **One draw per statement:** C++ does not say which half of a sum or which argument comes first. The same goes for calls that change something |
| Tables | The original's table in memory, not a copy in the code. Mods can change it |

## What may be faster

1. **Free:** what makes the code simpler and changes no result. Locals instead of the decompiler's `frame_` records and `PART`, a formula instead of a walk, no test for a case that the formula covers.
2. **Not without the owner:** fewer or reordered calls of game functions, because a mod can hook them, also when the function only reads. Results that differ, such as better paths. Write it down as an idea.
3. **Never:** a value from memory kept in a local across a call that may change it.
4. **Everything else needs a number:** caches, tables of our own, SIMD, a second path for a common case. `tests/turns.ts` plays the same turns with several builds in turn, and the smallest time of each turn counts. Give it the old build twice, several missions, and at least two seeds for each. Report the mean, the 99 % value and the dearest turn. A gain that is not clearly larger than that difference does not count, and the simpler code stays. A trick that stays gets a comment with its reason.

The dearest turns are full of path searches that find nothing: 7 people ordered to an island try 130,000 steps in one turn. Clean C++ took a third off them, and mostly 0 to 14 % off the average turn, depending on mission and seed. Most functions cannot be felt in a turn, so write them for the reader.

## Proof, then delete

1. Read the C, the page in `docs/original/` and all callers. Write the C++ and delete the C file in the same change. Its line in `converted/original.h` stays: C callers and `tests/original/calls.py` read it.
2. Build both: `python engine/build.py` and `python engine/build.py wasm`. A new line in `converted/original.h` compiles all C anew, which takes minutes.
3. **`tests/original/prove.py .tools/game NAME` first.** It compares both machine codes with symbols instead of numbers. "proven" means the same for every input and all memory, and nothing more is needed for that function. "open" comes with a reason, such as the time that was not enough. Then the next steps are the way. "DIFFERS" is settled in the same pull request, in this order:
   - **It is a mistake until you know better.** Read both machine codes at the place that it names, and repair ours.
   - **Let ours match if that costs nothing.** Mostly it is one of these: ours writes through a pointer before a call and the original after it, ours keeps something over a call and the original reads it again, or the other way round, ours works on a copy of a place (`own_point()` gives the place itself), a counter has a sign, a loop ends one round earlier, or a type in `converted/original.h` is wider than what the function reads.
   - **What is left gets a row in the table "Where the two may differ"** of the [README](README.md), with the reason: it is ours on purpose, or the game never comes into that state. "Never" needs evidence, such as all places that call the function. The reviewer checks the reason, and looks at the row again when the function changes.

   GitHub runs `prove.py --since` for each pull request, on all clean C++ whose machine code is new. A function that DIFFERS without a row stops it.
4. `tests/original/calls.py .tools/game NAME` with missions that use the function. Look at "covered". What no game reaches needs a situation: `tests/original/invented.py` mixes up boats, wood searches, ground, objects, triggers, guards, tribes and scenery, and a system adds its own topic there. `--order` also compares what each function calls, and with what: sounds leave no trace in memory. `--invent` is a last resort. Say in the pull request what stays uncovered.
5. `tests/original/swap.py --narrow` and `tests/original/browser.py`, both with `--seed`, in several missions that use it. Without `--vehicles 30` nobody ever sits in a boat or balloon. `tests/original/input.py` too if it belongs to the interface.
6. **`tests/original/mutate.py .tools/game NAME` with the comparisons you rely on:** `--calls 5,12` for real calls, `--topic boats` for invented ones, `--play 12` for games. It puts ten small mistakes into a copy of your C++, one after the other. Look at each "MISSED". Either it makes no difference in any state of the game, or your comparisons have a gap. Then use another mission or extend `invented.py`. Do this for every function that is not proven.
7. Somebody else compares it with the C line by line: signs, order of calls, quirks. `pnpm run check` passes.
