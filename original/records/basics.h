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

/**
 * Marks the functions that the original has. Everybody calls them by name, and mods can hook them.
 * They are weak, or else the compiler would build them into others of the same file.
 */
#define GAME_FUNCTION extern "C" [[gnu::weak]]

/** One of the tribes. Wild people and neutral things belong to nobody. */
enum class TribeId : i8 { nobody = -1, blue, dakini, chumara, matak };
constexpr int max_tribes = 4;

/** Objects refer to each other by number. 0 is no object. */
enum class ObjectId : u16 { none = 0 };

constexpr i32 smaller(i32 a, i32 b) { return a < b ? a : b; }
constexpr i32 larger(i32 a, i32 b) { return a > b ? a : b; }
constexpr i32 distance(i32 a, i32 b) { return a < b ? b - a : a - b; }
constexpr i32 size_of(i32 number) { return number < 0 ? -number : number; }
constexpr i32 limited(i32 number, i32 lowest, i32 highest) { return smaller(larger(number, lowest), highest); }

/** The original divides by 32 and 256 toward zero. `>> 5` and `>> 8` would round down. */
constexpr i32 percent_32(i32 number, i32 share) { return number * share / 32; }
constexpr i32 percent_256(i32 number, i32 share) { return number * share / 256; }

/** Draw a number. The original repeats this wherever it draws. */
inline u32 next_random(u32 &random) {
  const u32 next = random * 0x24a1 + 0x24df;
  random = next >> 13 | next << 19;
  return random;
}
