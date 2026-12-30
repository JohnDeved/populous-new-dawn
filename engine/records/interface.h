// What the engine knows of screens, camera and sound.
#pragma once
#include "records/land.h"

enum class Screen : u8 {
  mission = 2,
  angel_hole = 3,  // only inside step_angel_hole: a trigger that is deleted then leaves its Stone Head
  menus = 7,
  star_map = 10,
};

enum class DemoFlag : u16 { plays_camera = 0x8, plays_orders = 0x10, plays_list = 0x20 };
enum class RenderStateFlag : u32 { camera_was_moved = 0x80 };

#pragma pack(push, 1)

struct SoundCue {
  i16 sample;
  i16 sample_alternate;
  i8 start_frame;
  u8 count;
  u8 count_alternate;
  u8 priority;
  u8 pitch_variation;
  u8 playing;
  u8 volume;
  u8 bank;
};
static_assert(sizeof(SoundCue) == 0xc);

/** Where the player looked and pointed when he gave an order. */
struct CameraPlace {
  MapPoint camera;
  i16 camera_height;
  u16 pointer_x, pointer_y;
  u16 camera_angle;
  u8 draw_mode;
  u8 flags;  // 1: it is filled in
};
static_assert(sizeof(CameraPlace) == 0xe);

/** The topics that the player has read. Back and Forward go through them. */
struct HelpHistory {
  i32 *topics;
  i32 now;
  i32 count;
  i32 room;
};
static_assert(sizeof(HelpHistory) == 0x10);

#pragma pack(pop)

extern "C" {
  extern Screen interface_state;
  extern i32 fixed_panel;  // the part of the control panel that is always open
  extern u16 demo_flags;
  extern u8 landscape_mode;
  extern u16 draw_mode;                           // 0 ground, 2 globe
  extern u32 screen_coord_3_x, screen_coord_3_y;  // the pointer
  extern u32 render_state_flags;
  extern u32 rebuild_all_near_tiles;
  extern u8 pal0_mem_2_size;
  extern char global_string_buffer[270];

  // The camera glides there by itself
  extern u16 camera_goal_x, camera_goal_y;
  extern i16 camera_goal_angle;  // -1 keeps it
  extern u8 camera_glides;
  extern i16 camera_spin;  // angle per frame

  extern HelpHistory help_history;

  extern SoundCue sound_cues[229];
}

inline bool has(DemoFlag flag) { return demo_flags & u16(flag); }
