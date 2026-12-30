#include "../original.h"

// 004d3e00
/* Drop the route and turn to an angle */

void turn_to_heading(T_object *param_1,ushort param_2)

{
  uint uVar1;

  release_route(param_1);
  param_1->turn_to_x = param_2;
  uVar1 = param_1->flags2;
  param_1->flags2 = uVar1 | 0x80;
  param_1->flags2 = uVar1 | 0x1080;
  return;
}
