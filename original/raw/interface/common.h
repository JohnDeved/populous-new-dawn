// Small helpers for all of the interface
#pragma once
#include "../original.h"

#define SMALL static inline __attribute__((always_inline))

SMALL int key_is_down(int key) { return keys_down[key] && !keys_up[key]; }
SMALL int shift_is_down(void) { return key_is_down(0x2a) || key_is_down(0x36); }
SMALL int ctrl_is_down(void) { return key_is_down(0x1d) || key_is_down(0x9d); }
SMALL int alt_is_down(void) { return key_is_down(0x38) || key_is_down(0xb8); }

SMALL T_object *living(uint16_t id)
{
  T_object *object = id ? object_by_id[id] : 0;
  return object && !(object->flags2 & 1) && object->class ? object : 0;
}
