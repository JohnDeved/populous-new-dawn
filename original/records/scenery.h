// What trees, logs and other scenery have beyond every other object.
#pragma once
#include "basics.h"

enum class SceneryModel : u8 { stone_head = 9 };

#pragma pack(push, 1)

struct SceneryPart {
  i32 draw_scale;
  u8 unknown_6c[0x84 - 0x6c];
  i16 wood;
  i16 growth;
  u8 unknown_88[0xb3 - 0x88];
};
static_assert(sizeof(SceneryPart) == 0xb3 - 0x68 && offsetof(SceneryPart, wood) == 0x84 - 0x68);

struct UnitTypeScenery {
  u8 unknown_0[0x14];
  u32 flags;

  bool has_wood() const { return flags & 4; }
};
static_assert(sizeof(UnitTypeScenery) == 0x18);

#pragma pack(pop)

extern "C" {
  extern const UnitTypeScenery unit_type_array_scenery[20];
}
