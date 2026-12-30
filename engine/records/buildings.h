// What a building and a building plan have beyond every other object.
#pragma once
#include "records/land.h"

enum class BuildingModel : u8 {
  none,
  small_hut,
  medium_hut,
  large_hut,
  guard_tower,
  temple,
  spy_school,
  warrior_school,
  firewarrior_school,
  conversion_centre,  // 9 to 12 are not used
  wall,
  gate,
  ignored,
  boat_house,
  second_boat_house,
  balloon_house,
  second_balloon_house,
  guard_post,  // only a menu entry. The post itself is a helper
  vault,
  prison,
};
constexpr int building_models = 20;

enum class BuildingState : u8 { damaged = 1, finished, collapses, burns, vault_sinks, follows_link };

enum class BuildingFlag : u16 {
  unknown_1 = 0x1,  // cleared in each step, but nothing sets it
  shakes = 0x2,
  unknown_4 = 0x4,  // set every 32 turns, but nothing reads it
  finished = 0x8,
  under_assault = 0x10,
  staffed = 0x20,
  self_destructs = 0x40,
  trains = 0x80,
  has_just_trained = 0x400,
  queue_must_close_up = 0x2000,
  birth_is_due = 0x4000,
  is_dismantled = 0x8000,
};

enum class PlanFlag : u8 { builders_changed = 0x1 };

#pragma pack(push, 1)

struct BuildingPart {
  u8 unknown_68[0x6c - 0x68];
  i16 tilt;
  i16 roll;
  u8 unknown_70[0x76 - 0x70];
  u16 morph_to;  // vaults: 3D object that the door moves to
  i8 stage;      // 0 to 4, 4 is finished
  u8 unknown_79;
  MapPoint anchor;  // map corner of the placed cell
  u32 last_activity;
  ObjectId plan;       // for repair or construction
  ObjectId workpiece;  // vehicle that is being built
  ObjectId occupants[6];
  ObjectId smoke;
  ObjectId annex;
  u16 training_cost;
  u16 stored_mana;
  u16 training_timer;
  u16 building_flags;
  i16 damage;  // not applied yet
  u16 growth;
  ObjectId queue_head;
  i16 progress;  // work for a birth, wood in a workshop, or the trigger of a vault
  i8 inside;     // number of occupants
  i8 phase_timer;
  u8 unknown_a8[0xab - 0xa8];
  u8 entry_delay;
  u8 queue_from;
  i8 entering;
  u8 entry_timer;
  TribeId attacker;
  u8 unknown_b0[0xb3 - 0xb0];

  bool has(BuildingFlag flag) const { return building_flags & u16(flag); }
  void set(BuildingFlag flag) { building_flags |= u16(flag); }
  void clear(BuildingFlag flag) { building_flags &= ~u16(flag); }
};
static_assert(sizeof(BuildingPart) == 0xb3 - 0x68);

struct BuildingPlanPart {
  PackedCell cell;
  ObjectId builders[20];
  ObjectId building;  // none until it stands
  i16 repair_wait;
  i16 wood;  // delivered. It is also the health
  u8 unknown_98[0x9a - 0x98];
  u8 worker_count;
  u8 shape;  // row of `shapes`
  u8 plan_flags;
  u8 idle_checks;
  BuildingModel building_model;
  u8 quarter_turn;
  TribeId attacker;
  u8 unknown_a1[0xb3 - 0xa1];

  bool has(PlanFlag flag) const { return plan_flags & u8(flag); }
  void set(PlanFlag flag) { plan_flags |= u8(flag); }
  void clear(PlanFlag flag) { plan_flags &= ~u8(flag); }
};
static_assert(sizeof(BuildingPlanPart) == 0xb3 - 0x68);

enum class BuildingTypeFlag : u32 {
  school = 0x1,
  housing = 0x20,
  workshop = 0x40,
  counts_unfinished = 0x100,  // as own ground, and with its full shade
  needs_shore = 0x200,
  has_births = 0x400,
  has_queue = 0x800,
  smokes = 0x1000,
  has_looks = 0x2000,  // three at random for each tribe
  has_tribe_model = 0x4000,
  indestructible = 0x8000,
  fireproof = 0x10000,
  on_average_height = 0x20000,
  grades_border = 0x40000,
  falls_at_first_hit = 0x80000,
  open_to_all_tribes = 0x100000,
};

struct BuildingType {
  u16 first_model;
  i16 button_tooltip;
  i16 own_tooltip;
  i16 foreign_tooltip;
  i16 plan_tooltip;
  u16 reward_sprite;
  u8 draw_type;
  u8 unknown_d;
  i16 button;
  u16 cursor;
  u16 builders_minimum;
  u16 builders_maximum;
  u16 builders_wanted;
  u16 wood_to_start;
  u16 wood_cost;
  u8 unknown_1c[0x1f - 0x1c];
  u8 levelers_maximum;
  u8 slots;
  u8 attackers_maximum;
  u16 site_radius;
  u16 workshop_radius;
  u16 platform_height;
  u8 unknown_28[0x2c - 0x28];
  u16 conversion_time;
  u16 damage_per_log;
  u8 unknown_30;
  u8 product;  // model of a person or vehicle
  u8 unknown_32;
  i8 socket;
  i8 next_hut;
  i8 shade;
  u16 growth_needed;
  u16 mana_factor;
  u16 population;
  u16 birth_work;
  u16 annex_allowed;
  u8 unknown_40[0x42 - 0x40];
  i16 hammer_step;
  i16 settle_step;
  i16 collapse_error;
  u32 flags;

  bool has(BuildingTypeFlag flag) const { return flags & u32(flag); }
};
static_assert(sizeof(BuildingType) == 0x4c);

struct HutAnnexModel {
  u32 model;
  u16 draw_type;
  u8 unknown_6[0xc - 0x6];
};
static_assert(sizeof(HutAnnexModel) == 0xc);

enum class ShapeCell : u8 {
  building = 0x1,
  corner = 0x2,
  border = 0x4,
  dock_land = 0x8,
  launch = 0x10,
  sabotage = 0x20,
  dock_corner = 0x80,
};

/** The ground plan of a building or a piece of scenery, for one of the four directions. */
struct ShapeEntry {
  u8 width, depth;
  u8 origin_x, origin_y;  // units of 256, so half cells
  i8 inside_x, inside_y;  // units of 64
  i8 outside_x, outside_y;
  u8 sockets[18];      // 6 times x, height, y in units of 32, 16, 32
  u8 fire_points[18];  // 6 times x, flame size, y
  u8 *mask;            // a ShapeCell for each cell, row by row
};
static_assert(sizeof(ShapeEntry) == 0x30);

#pragma pack(pop)

extern "C" {
  extern Object *prison;  // of mission 15
  extern BuildingType building_types[building_models];
  extern HutAnnexModel hut_annex_models[4];
  extern ShapeEntry *shapes;
  extern i32 build_alt_diff2, boat_hut_alt_diff2;  // most height between the corners of a cell that is built on
  extern i32 birth_work_bands[20];                 // share of 256, by number of followers in steps of 10
}
