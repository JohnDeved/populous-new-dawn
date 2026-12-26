#include "../original.h"

// 004982e0
/* Random waiting point on a site */

void site_waiting_point(T_building_plan *param_1,T_position *param_2)

{
  uint uVar1;
  ushort length;
  uint uVar2;

  building_plan_inside_point(param_1,(short *)param_2);
  uVar2 = game_state.random * 0x24a1 + 0x24df;
  uVar1 = uVar2 >> 0xd;
  game_state.random = uVar1 | uVar2 * 0x80000;
  length = unit_type_array_building[param_1->building_model].site_radius;
  if (param_1->building == 0) {
    length = (ushort)((int)(uint)length >> 1);
  }
  move_by_angle(param_2,(ushort)uVar1 & 0x7ff,length);
  return;
}
