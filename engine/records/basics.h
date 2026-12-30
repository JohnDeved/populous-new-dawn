// Small types and helpers that everything else uses.
#pragma once
#include <stddef.h>
#include <stdint.h>

using u8 = uint8_t;
using u16 = uint16_t;
using u32 = uint32_t;
using i8 = int8_t;
using i16 = int16_t;
using i32 = int32_t;
using i64 = int64_t;  // only inside a calculation

/**
 * Stands before every function that the original has: mods can hook it, and the judge can compare it.
 * Everybody calls it by its name. It is weak, or else the compiler would build it into others of the
 * same file, and nobody could step in there.
 */
#define HOOKABLE extern "C" [[gnu::weak]]

/** One of the tribes. Wild people and neutral things belong to nobody. */
enum class TribeId : i8 { nobody = -1, blue, dakini, chumara, matak };
constexpr int max_tribes = 4;

/** Objects refer to each other by number. 0 is no object. */
enum class ObjectId : u16 { none = 0 };
struct Object;

constexpr i32 smaller(i32 a, i32 b) { return a < b ? a : b; }
constexpr i32 larger(i32 a, i32 b) { return a > b ? a : b; }
constexpr i32 distance(i32 a, i32 b) { return a < b ? b - a : a - b; }
/** Without its sign. */
constexpr i32 absolute(i32 number) { return number < 0 ? -number : number; }
constexpr i32 limited(i32 number, i32 lowest, i32 highest) { return smaller(larger(number, lowest), highest); }

/** `share` 256 is all of it. Rounded toward zero; `>> 8` would round down. */
constexpr i32 share_of_256(i32 number, i32 share) { return number * share / 256; }

/** Draw a number. The original repeats this wherever it draws. */
inline u32 next_random(u32 &random) {
  const u32 next = random * 0x24a1 + 0x24df;
  random = next >> 13 | next << 19;
  return random;
}
