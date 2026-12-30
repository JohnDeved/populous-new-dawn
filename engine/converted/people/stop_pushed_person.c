#include "../original.h"

// 004eefd0
/* Drop the route when pushed, in the air, or when the ground changed */

void stop_pushed_person(T_object *param_1)

{
  if ((param_1->flags2 & 0x482004) != 0) {
    cancel_obstacle_steering(param_1);
  }
  return;
}
