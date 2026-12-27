// Orders, and what each command is.
#pragma once
#include "records/basics.h"

enum class OrderFlag : u32 { done_from_vehicle = 0x4000 };

#pragma pack(push, 1)

struct Order {
  u8 command;  // row of order_types
  u8 flags;
  i16 references;
  ObjectId object;
  u16 a, b;
};
static_assert(sizeof(Order) == 0xa);

struct OrderType {
  u8 unknown_0[0x12];
  u32 flags;

  bool has(OrderFlag flag) const { return flags & u32(flag); }
};
static_assert(sizeof(OrderType) == 0x16);

#pragma pack(pop)

extern "C" {
  extern OrderType order_types[35];
}
