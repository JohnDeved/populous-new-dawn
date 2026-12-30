// Orders, and what each command is.
#pragma once
#include "records/basics.h"

enum class OrderCommand : u8 {
  none,
  walk = 3,
  follow,
  build = 6,
  fetch_wood,
  enter_building,
  drop_wood,
  dismantle,
  guard,
  burn_tree = 13,
  burn_building = 15,
  disguise,
  preach,
  shaman_start,
  attack_area,
  attack_area_by_itself = 21,
  board_vehicle,
  leave_vehicle,
  patrol = 25,
  pray = 27,
  attack_object,
  take_gift,
  guard_shaman,
  preach_at,
  preach_to_enemy,
  pray_at_vault,
  spread_over_buildings,
};

/** Bits of Order::flags. 2, 4 and 8 mean other things for other commands. */
enum class OrderBit : u8 {
  cancelled = 0x1,
  may_attack_buildings = 0x2,
  wants_tree = 0x4,
  wants_log = 0x8,
  may_choose_full_fights = 0x10,
  by_program = 0x20,
  leaves_vehicle = 0x40,  // when no order is left
  row_goes_on = 0x80,
};

enum class OrderFlag : u32 { done_from_vehicle = 0x4000 };

constexpr int most_orders = 800;

#pragma pack(push, 1)

struct Order {
  u8 command;  // row of order_types
  u8 flags;
  i16 references;
  ObjectId object;
  u16 a, b;

  bool is(OrderCommand wanted) const { return command == u8(wanted); }
  bool has(OrderBit flag) const { return flags & u8(flag); }
};
static_assert(sizeof(Order) == 0xa);

struct OrderType {
  i8 task_group;  // column in the followers panel
  u16 icon;
  u8 unknown_3[0x5 - 0x3];
  u16 cursor;
  u8 unknown_7[0x9 - 0x7];
  u8 smallest_extent;
  u8 largest_extent;
  u8 range_kind;
  u32 people;  // who can do it, bit per model
  u8 cursor_x, cursor_y;
  u32 flags;

  bool has(OrderFlag flag) const { return flags & u32(flag); }
};
static_assert(sizeof(OrderType) == 0x16);

#pragma pack(pop)

extern "C" {
  extern OrderType order_types[35];
}
