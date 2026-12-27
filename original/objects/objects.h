#pragma once
#include "records/objects.h"

extern "C" {
  Object *create_object(Kind kind, u8 model, u8 tribe, const Position *place);
  u32 move_object(Object *object, const Position *to);
  /** Build all lists and counts anew, and pay mana every fourth turn. What runs before it sees the last count. */
  void recount_tribes();
}
