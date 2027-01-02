// What the game keeps about each tribe.
#pragma once
#include "records/matrices.h"
#include "records/objects.h"
#include "records/orders.h"
#include "records/spells.h"

enum class TribeFlag : u32 {
  site_wave_runs = 0x1,
  has_started = 0x2,        // the Shaman has done her opening walk
  uses_vehicles = 0x20,     // routes may lead over boats and balloons
  only_nearby = 0x80,       // the panel counts only what the camera sees
  went_to_shaman = 0x1000,  // by her portrait, a lesson asks. Always in the first tribe
  has_trainees = 0x4000,
  was_attacked = 0x8000,
  no_reincarnation = 0x10000,
  lost_by_script = 0x20000,
  won_by_script = 0x40000,
  casts_without_shaman = 0x80000,

  // Why building_cell_valid refuses a cell
  building_in_the_way = 0x800000,
  water_in_the_way = 0x1000000,
  site_in_the_way = 0x4000000,
  ground_is_burnt = 0x8000000,
  too_steep = 0x10000000,
  scenery_in_the_way = 0x20000000,
  not_explored = 0x40000000,
};
enum class TribeFlag2 : u32 {
  has_celebrated = 0x1,
  converts_vanish = 0x2,
  camera_places = 0x3c,  // the four that the player has stored
  forced_attack = 0x40,  // no script and no computer player while it is set
  attacks_shaman = 0x80,
  has_boats = 0x100,
  has_balloons = 0x200,
  repeats_attack = 0x400,
};
enum class PlayerType : u8 { computer = 1, human = 2 };

constexpr int follower_tasks = 6;
constexpr int any_task = 0, selected_task = 1;

#pragma pack(push, 1)

/** Boats or balloons that carry a certain model of person. [0] counts all. */
using ByPassenger = u16[person_models];

/** recount_tribes counts these anew in every turn. */
struct TribeCounts {
  u16 people_by_model[person_models];
  u16 people_near_camera_by_model[person_models];
  u16 people_by_state[45];
  u16 people_by_model_and_task[person_models][follower_tasks];
  u16 near_camera_by_model_and_task[person_models][follower_tasks];
  u16 completed_buildings_by_model[building_models];
  u16 vehicles_by_model[vehicle_models];
  u16 buildings_by_model[building_models];
  ByPassenger boats_by_passenger;
  ByPassenger boats_near_camera;
  ByPassenger balloons_by_passenger;
  ByPassenger balloons_near_camera;
};
static_assert(sizeof(TribeCounts) == 0xc1f - 0xa27);

struct ComputerTask {
  i32 scratch;  // the first 0x32 bytes mean something else for each type
  i32 selected;
  i32 remaining;
  i32 elapsed;
  u8 unknown_10[0x26 - 0x10];
  u8 travel;
  u8 unknown_27[0x32 - 0x27];
  i32 target;
  i32 requested;
  i32 extra;
  u32 flags;
  u16 phase;
  u16 next_phase;
  u8 unknown_46[0x48 - 0x46];
  u8 shares[6];
  u8 unknown_4e;
  u8 type;
  u8 unknown_50[0x52 - 0x50];
};
static_assert(sizeof(ComputerTask) == 0x52);

struct Tribe {
  Matrix3x3 camera_rotation;
  MapPoint camera;
  i16 camera_height;  // of the ground there
  i32 camera_scale;
  i16 camera_pitch;
  u8 unknown_30[0x32 - 0x30];
  u16 camera_angle;
  u8 unknown_34[0x36 - 0x34];
  ComputerTask tasks[10];
  u16 base_cell;
  u8 base_radius;
  u8 unknown_36d[0x5be - 0x36d];
  u8 defense_radius;              // of the territory around buildings, in cells
  u8 unknown_5bf[0x5c9 - 0x5bf];  // what a computer player remembers ends here
  u8 unknown_5c9[0x881 - 0x5c9];

  // The lists. Each begins with the object that was added last
  Object *people;
  Object *buildings;
  Object *plans;
  Object *formations;
  Object *formations_2;
  Object *beacons;
  Object *tower_beacons;
  Object *shaman;

  u8 unknown_8a1[0x8bf - 0x8a1];
  i8 staged_total;  // orders that the next command gives, one behind the other
  i8 staged_count;
  Order staged_orders[8];
  Position start;  // where the Shaman returns
  u16 shaman_guard_count;
  i16 shaman_guard_angle;
  u8 shaman_guards_changed;
  u8 unknown_91c;
  u32 people_count;
  u32 base_housing;
  u32 building_count;
  u32 plan_count;
  u32 commanded_count;
  u32 selected_count;
  u32 converted_count;
  u32 wild_people_being_converted;
  u32 flags;
  u32 flags2;
  u32 unused_count;
  i32 defeat_timer;  // 0 alive, 1 when defeated, then 16 more every 16 turns up to 97
  i32 mana;          // stock of a computer tribe
  i32 mana_pending;  // paid out bit by bit
  i32 mana_available;
  i32 spell_progress_total;
  i32 mana_rate_previous;
  i32 mana_rate_estimated;
  u8 unknown_965[0x969 - 0x965];
  i32 spell_progress[32];
  u32 charge_focus;
  u32 ghost_count;
  u8 unknown_9f1[0xa05 - 0x9f1];
  i16 mana_release_delay;
  i16 mana_release_rate;
  PackedCell cast_cell;
  i16 site_height;
  ObjectId reincarnation_stones[8];
  u16 people_lost_to_conversion;
  u16 kills[max_tribes];

  TribeCounts counts;
  PlayerType player_type;
  u8 active;
  u8 unknown_c21;
  i8 index;
  u8 selected_models;
  u8 loss_timer;
  u8 focused_spell;
  u8 spells_cast[charging_spells];
  u8 saved_stock[spell_models];  // during land shaping
  u8 shaman_lives;               // 0 without a limit
  u8 guard_post_chain;
  u8 unknown_c5d;
  u8 cast_cooldown;
  u8 unknown_c5f[0xc65 - 0xc5f];

  bool has(TribeFlag flag) const { return flags & u32(flag); }
  bool has(TribeFlag2 flag) const { return flags2 & u32(flag); }
  void set(TribeFlag flag) { flags |= u32(flag); }
  void clear(TribeFlag flag) { flags &= ~u32(flag); }
  void set(TribeFlag2 flag) { flags2 |= u32(flag); }
  void clear(TribeFlag2 flag) { flags2 &= ~u32(flag); }
};
static_assert(sizeof(Tribe) == 0xc65);

#pragma pack(pop)

extern "C" {
  extern u32 mana_turn_mask;                           // people give mana in turns where these bits are 0
  extern i32 human_mana_adjust, computer_mana_adjust;  // share of 256
  extern i32 mana_busy_braves, mana_busy_specials, mana_idle_braves, mana_idle_specials;
  extern i32 max_mana, start_mana;
  extern i32 training_cost_bands[6];  // share of 256, by the number of people of that kind
  extern i32 land_shaping_seconds;
  extern i8 last_defeated_tribe;
  extern u8 sky_flash_counter;
}
