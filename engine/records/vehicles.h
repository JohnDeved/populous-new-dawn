// What a boat or balloon has beyond every other object.
#pragma once
#include "records/land.h"

enum class VehicleModel : u8 { none, boat, second_boat, balloon, second_balloon };
constexpr int vehicle_models = 5;
constexpr int most_seats = 5;

enum class VehicleState : u8 {
  boat_rests = 1,
  balloon_rests,
  boat_moves,
  balloon_moves,
  sinks,
  rises_away,
  stranded,  // empty and where nobody can board
  grounded,  // a boat on dry land
  tumbles,   // nothing sets it
};

enum class NavigationFlag : u32 {
  at_landing = 0x1,
  moves_passengers = 0x2,  // their places must be set anew
  follows_goal = 0x4,      // turns only. Nothing sets it
  first_park_mark = 0x8,   // for the first tribe, then 0x10 to 0x40
  is_new = 0x80,           // it keeps its angle when it leaves
  in_landing_cell = 0x100,
  parked = 0x200,            // by a computer tribe
  first_fetch_mark = 0x400,  // for the first tribe, then 0x800 to 0x2000
  checks_boarding = 0x4000,  // look whether people can still get in
  has_moved = 0x8000,        // settle it again
  breaks = 0x10000,
  never_ages = 0x20000,
  drifts = 0x40000,   // the slope of the ground moves it too
  bounces = 0x80000,  // a balloon that has just met another
  can_unload = 0x100000,
  keeps_first_place = 0x200000,  // else a new one moves to a landing place
  broke_on_land = 0x400000,
};

#pragma pack(push, 1)

struct VehiclePart {
  u8 unknown_68[0x6c - 0x68];
  u16 pitch;
  u16 roll;
  u8 unknown_70[0x7a - 0x70];
  ObjectId seats[most_seats];  // the first is the driver's
  u8 unknown_84[0x92 - 0x84];
  u32 navigation_flags;
  u8 unknown_96[0x98 - 0x96];
  i16 life;
  i16 hold_timer;
  i16 avoid_turn;
  u8 passenger_count;
  u8 collision_timer;
  u8 dip_step;
  TribeId crew_tribe;  // of the last person who boarded or left
  u8 task;
  u8 reserved_time;
  u8 blocked_steps;
  u8 unknown_a5;
  i16 replan_delay;
  u8 unknown_a8[0xb3 - 0xa8];

  bool has(NavigationFlag flag) const { return navigation_flags & u32(flag); }
  void set(NavigationFlag flag) { navigation_flags |= u32(flag); }
  void clear(NavigationFlag flag) { navigation_flags &= ~u32(flag); }
};
static_assert(sizeof(VehiclePart) == 0xb3 - 0x68);

struct VehicleType {
  u32 life;
  u16 mesh;
  u8 unknown_6[0x8 - 0x6];
  i8 seats;
  u8 seat_layout;
  VehicleState rest_state;
  VehicleState moving_state;
  u8 unknown_c;
  i16 height_over_buildings;
  i16 height;
  u8 unknown_11[0x13 - 0x11];
  u16 wood;
  u16 flags;

  bool flies() const { return flags & 1; }
};
static_assert(sizeof(VehicleType) == 0x17);

#pragma pack(pop)

extern "C" {
  extern VehicleType vehicle_types[vehicle_models];
  extern Object *boats, *balloons;
  extern u32 boat_count, balloon_count;
  extern i16 vehicle_seats[108];  // side, forward and height per seat, for 3 layouts of 12 seats
}
