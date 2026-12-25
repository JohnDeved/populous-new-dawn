#include "../original.h"

// 004e9d80
/* Plan a person's route to a point and turn to its first waypoint */

uint32_t set_planned_person_destination(T_person *param_1,uint *param_2)

{
  uint uVar1;
  ushort uVar2;
  uint local_4;

  local_4 = *param_2;
  adjust_vehicle_destination(param_1,(short *)&local_4);
  plan_person_destination(param_1,&local_4);
  uVar2 = param_1->waypoint_y;
  param_1->turn_x = param_1->waypoint_x;
  param_1->turn_y = uVar2;
  uVar1 = param_1->flags2;
  param_1->flags2 = uVar1 | 0x1000;
  param_1->flags2 = uVar1 & 0xffffff7f | 0x1000;
  return;
}
