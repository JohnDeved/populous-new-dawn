// What a boat or balloon has beyond every other object.
#pragma once
#include "land.h"

enum class VehicleModel : u8 { none, boat, second_boat };
constexpr int vehicle_models = 5;

enum class NavigationFlag : u32 {
  at_landing = 0x1,
  in_landing_cell = 0x100,
  has_moved = 0x8000,  // settle it again
  is_pushed = 0x4000,
  drifts = 0x40000,  // the slope of the ground moves it too
};

#pragma pack(push, 1)

struct VehiclePart {
  u8 unknown_68[0x6c - 0x68];
  u16 pitch;
  u16 roll;
  u8 unknown_70[0x7a - 0x70];
  ObjectId seats[5];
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
  u8 unknown_a3;
  u8 blocked_steps;
  u8 unknown_a5;
  i16 replan_delay;
  u8 unknown_a8[0xb3 - 0xa8];

  bool has(NavigationFlag flag) const { return navigation_flags & u32(flag); }
  void set(NavigationFlag flag) { navigation_flags |= u32(flag); }
  void clear(NavigationFlag flag) { navigation_flags &= ~u32(flag); }
};
static_assert(sizeof(VehiclePart) == 0xb3 - 0x68 && offsetof(VehiclePart, navigation_flags) == 0x92 - 0x68);
static_assert(offsetof(VehiclePart, crew_tribe) == 0xa1 - 0x68 && offsetof(VehiclePart, replan_delay) == 0xa6 - 0x68);

struct UnitTypeVehicle {
  u32 life;
  u16 mesh;
  u8 unknown_6[0x8 - 0x6];
  i8 seats;
  u8 unknown_9[0x15 - 0x9];
  u16 flags;

  bool flies() const { return flags & 1; }
};
static_assert(sizeof(UnitTypeVehicle) == 0x17 && offsetof(UnitTypeVehicle, flags) == 0x15);

#pragma pack(pop)

extern "C" {
  extern const UnitTypeVehicle unit_type_array_vehicle[vehicle_models];
}
