#include "../original.h"

// 004e9700
/* Set an object's push velocity to 0 on all axes */

void clear_push_velocity(T_object *object)

{
  object->push_x = 0;
  object->push_height = 0;
  object->push_y = 0;
  return;
}
