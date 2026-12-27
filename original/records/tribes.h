// What the game keeps about each tribe.
#pragma once
#include "records/matrices.h"
#include "records/objects.h"

enum class TribeFlag : u32 {
  uses_vehicles = 0x20,  // routes may lead over boats and balloons
  only_nearby = 0x80,    // the panel counts only what the camera sees
  has_trainees = 0x4000,
};
enum class TribeFlag2 : u32 { has_boats = 0x100, has_balloons = 0x200 };
enum class PlayerType : u8 { computer = 1, human = 2 };

constexpr int follower_tasks = 6;
constexpr int selected_task = 1;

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

struct Tribe {
  Matrix3x3 camera_rotation;
  MapPoint camera;
  u8 unknown_28[0x2a - 0x28];
  i32 camera_scale;
  i16 camera_pitch;
  u8 unknown_30[0x32 - 0x30];
  u16 camera_angle;
  u8 unknown_34[0x881 - 0x34];

  // The lists. Each begins with the object that was added last
  Object *people;
  Object *buildings;
  Object *plans;
  Object *formations;
  Object *formations_2;
  Object *beacons;
  Object *tower_beacons;
  Object *shaman;

  u8 unknown_8a1[0x91d - 0x8a1];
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
  u8 unknown_945[0x95d - 0x945];
  i32 mana_rate_previous;
  i32 mana_rate_estimated;
  u8 unknown_965[0x9ed - 0x965];
  u32 ghost_count;
  u8 unknown_9f1[0xa27 - 0x9f1];

  TribeCounts counts;
  PlayerType player_type;
  u8 unknown_c20[0xc65 - 0xc20];

  bool has(TribeFlag flag) const { return flags & u32(flag); }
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
}
