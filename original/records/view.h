// How the world is seen.
#pragma once
#include "basics.h"

#pragma pack(push, 1)

struct ViewSettings {
  i32 curvature;
  i32 draw_diameter;
  i32 scale;
  u8 unknown_c[0x20 - 0xc];
  i16 pitch;
  u8 unknown_22[0x5e - 0x22];
};
static_assert(sizeof(ViewSettings) == 0x5e && offsetof(ViewSettings, pitch) == 0x20);

#pragma pack(pop)

extern "C" {
  extern ViewSettings current_view;
}
