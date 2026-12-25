#include "../original.h"

// 004f25e0
/* Test that a person is not listening to an enemy sermon (state 23) */

bool is_not_being_converted(T_object *object)

{
  return object->state != 0x17;
}
