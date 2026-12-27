// Helpers: formations, fights, bodies and other things that nobody sees as one.
#pragma once
#include "records/basics.h"

enum class HelperModel : u8 {
  formation = 1,
  beacon = 2,
  unused_soul = 4,  // removed as soon as it is made
  formation_2 = 6,
  fight = 8,
  melee_encounter = 9,
  guard = 10,
  body = 12,
  tower_beacon = 13,
  guard_post = 16,
};

/** What a body does. A Shaman or a new wild person comes out of it in the end. */
enum class BodyStep : u8 { falls, lies, ends, rises, waits, returns };
enum class SoulStep : u8 { waits = 8 };

#pragma pack(push, 1)

struct GuardPostPart {
  u8 unknown_68[0x70 - 0x68];
  i16 age;
  u8 unknown_72[0xb3 - 0x72];
};
static_assert(sizeof(GuardPostPart) == 0xb3 - 0x68);

struct UnusedSoulPart {
  u8 unknown_68[0x6c - 0x68];
  i16 turns_left;
  u8 unknown_6e[0xb3 - 0x6e];
};
static_assert(sizeof(UnusedSoulPart) == 0xb3 - 0x68);

#pragma pack(pop)

extern "C" {
  extern Object *fights;
  extern Object *melee_encounters;
}
