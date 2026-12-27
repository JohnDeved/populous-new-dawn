#pragma once
#include "../records/objects.h"

extern "C" {
  Object *create_object(Kind kind, u8 model, u8 tribe, const Position *place);
  u32 move_object(Object *object, const Position *to);
}
