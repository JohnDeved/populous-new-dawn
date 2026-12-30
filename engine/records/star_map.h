// The star map: one body for each level, and a panel with a button for each.
#pragma once
#include "records/basics.h"

enum class StarMapFlag : u32 {
  new_palette = 0x2,
  starts_level = 0x8,
  menu_open = 0x100,
};

#pragma pack(push, 1)

struct StarMapBody {
  u8 unknown_0[0x28];
  i32 level;
  u8 unknown_2c[0x34 - 0x2c];
};
static_assert(sizeof(StarMapBody) == 0x34);

struct StarMapButton {
  i32 kind;  // 0 small, 1 middle, 2 large
  i32 x, y;
  i16 box[4];
  i32 pointed;
  i32 pressed;  // for one picture
};
static_assert(sizeof(StarMapButton) == 0x1c);

#pragma pack(pop)

extern "C" {
  extern StarMapBody *star_map_bodies;
  extern i32 star_map_body;  // where the player is, or comes from
  extern StarMapButton star_map_buttons[26];
  extern i32 star_map_button_count;
  extern i32 start_button_pressed;  // for one picture
  extern u32 star_map_flags;
  extern i32 star_map_pointer[2];
  extern u32 star_map_time;  // of the last step, in milliseconds
  extern float star_map_seconds;
  extern void *star_map_handlers[2];  // for keys and for mouse buttons

  extern u32 *pal0_mem;
  extern u8 global_palette_indexes;
}

inline bool has(StarMapFlag flag) { return star_map_flags & u32(flag); }
inline void clear(StarMapFlag flag) { star_map_flags &= ~u32(flag); }
