#include "../original.h"

// 004e9b40
/* End obstacle steering and ask for a new heading */

uint32_t cancel_obstacle_steering(T_object *object)

{
  uint uVar1;

  uVar1 = object->flags2;
  object->flags2 = uVar1 & 0xfffff7ff;
  uVar1 = uVar1 & 0xdffff7ff;
  object->flags2 = uVar1;
  object->flags2 = uVar1 | 0x1000;
  object->motion_timer = 0;
  object->motion_mode = 0;
  return;
}
