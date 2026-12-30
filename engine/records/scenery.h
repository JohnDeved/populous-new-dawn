// What trees, logs and other scenery have beyond every other object.
#pragma once
#include "records/land.h"

enum class SceneryModel : u8 {
  tree = 1,
  second_tree,
  third_tree,
  fruit_tree,
  second_fruit_tree,
  third_fruit_tree,
  plant,
  second_plant,
  stone_head,
  flame,
  log,
  reincarnation_stone,
  rolling_rock,
  portal,
  island,
  bridge,
  regrowing_tree,  // marks where one comes back
  top_scenery,
  low_scenery,
};
constexpr int scenery_models = 20;

enum class SceneryState : u8 {
  stands = 1,
  sinks,
  flame,
  loose,
  burns,
  reincarnation_stone,
  rolls,
  at_sea_level,
  regrows,
  worshipped,
  rises,
  sinks_away,  // a Head that goes
  follows_link,
};

enum class StoneStep : u8 { stands, rises, sinks };

enum class SceneryFlag : u8 {
  building_flame = 0x1,
  stays_after_fire = 0x2,
  burning = 0x4,
  smokes_at_end = 0x10,
};

/** Which Stone Head is shown. It decides how deep it starts too. */
enum class HeadLook : u8 { shaman = 1, gives_shot, gives_knowledge, other, angel_statue };

constexpr int wood_per_log = 100;

#pragma pack(push, 1)

struct SceneryPart {
  i32 draw_scale;  // by wood. Flames: the size now
  i16 pitch;
  i16 roll;
  u8 unknown_70[0x78 - 0x70];
  u8 draw_stage;  // 4 for a Stone Head, which means finished
  u8 unknown_79[0x7c - 0x79];
  i16 burn_timer;  // until the end of a fire or of the object
  i32 flame_size;
  i16 flame_growth;
  i16 wood;
  i16 growth;  // wood per 16 turns. Heads: change of height. Stones: turns left
  u8 is_open;  // a portal
  u8 unknown_89[0x8f - 0x89];
  u8 shown_model;
  u8 scenery_flags;
  ObjectId carrier;  // the Tornado
  i16 head_offset;   // height of a moving Head over the ground
  ObjectId link;
  HeadLook head_look;
  u8 unknown_98;
  i32 age;
  u8 unknown_9d[0xb3 - 0x9d];

  bool has(SceneryFlag flag) const { return scenery_flags & u8(flag); }
  void set(SceneryFlag flag) { scenery_flags |= u8(flag); }
  void clear(SceneryFlag flag) { scenery_flags &= ~u8(flag); }
};
static_assert(sizeof(SceneryPart) == 0xb3 - 0x68);

struct RegrowingTreePart {
  u16 kind;
  u16 model;
  i32 turns_left;
  u8 unknown_70[0xb3 - 0x70];
};
static_assert(sizeof(RegrowingTreePart) == 0xb3 - 0x68);

enum class SceneryTypeFlag : u32 {
  scales = 0x1,  // like wood, but it gives none
  wood = 0x4,
  must_be_chopped = 0x10,
  burns = 0x20,
  clear_from_site = 0x40,
  clear_by_fire = 0x80,
  has_shadow = 0x100,
  ignored_near_start = 0x400,  // else its ground counts as changed there
  may_roll = 0x800,
  casts_shadow = 0x1000,    // of its own, when it is drawn
  model_by_place = 0x2000,  // one of four
  uses_first_palette = 0x4000,
  can_be_picked = 0x8000,
  low = 0x10000,  // an Angel flies over it as if it were not there
  shows_through_fog = 0x20000,
  marks_cell = 0x80000,
  blocks_walking = 0x100000,
  blocks_building = 0x200000,
  never_sinks = 0x800000,
  in_low_bank = 0x1000000,
  alternates_banks = 0x2000000,
};

struct SceneryType {
  u16 draw_type;
  u16 tooltip;
  i16 wood;
  i16 growth;
  i16 return_turns;  // 0: it does not grow back
  u16 model;
  i16 sink_step;
  i16 sink_depth;
  u8 unknown_10;
  SceneryState first_state;
  u8 physics;
  u8 shade;
  u32 flags;

  bool has(SceneryTypeFlag flag) const { return flags & u32(flag); }
  bool has_wood() const { return has(SceneryTypeFlag::wood); }
  /** Its size goes with the wood in it. */
  bool has_size() const { return flags & 5; }
};
static_assert(sizeof(SceneryType) == 0x18);

#pragma pack(pop)

extern "C" {
  extern SceneryType scenery_types[scenery_models];
  extern Object *stone_heads;
  extern i8 reincarnation_offsets[8][2];  // places of the stones around the site, in half cells
  extern u32 moved_stone_count;           // every second one makes a sound
}
