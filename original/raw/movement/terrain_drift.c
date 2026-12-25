#include "../original.h"

// 004ebc20
/* Downhill velocity at a point; an axis is 0 where slopes on both sides face each other */

void terrain_drift(T_position *pos,short *velocity)

{
  undefined2 uVar1;
  undefined2 uVar2;
  T_position local_30;
  T_position local_2a;
  T_position local_24;
  T_position local_1e;
  short local_18 [2];
  short local_14;
  short local_12 [3];
  short local_c [2];
  short local_8;
  short local_6 [3];

  local_30.height = pos->height;
  uVar1 = pos->x;
  uVar2 = pos->y;
  local_30.y = uVar2 + 0x4c;
  local_30.x = uVar1;
  local_2a.y = uVar2;
  local_2a.x = uVar1 + 0x4c;
  local_24.y = uVar2 - 0x4c;
  local_24.x = uVar1;
  local_1e.y = uVar2;
  local_1e.x = uVar1 - 0x4c;
  local_2a.height = local_30.height;
  local_24.height = local_30.height;
  local_1e.height = local_30.height;
  terrain_slope_velocity(&local_30,local_18);
  terrain_slope_velocity(&local_2a,local_12);
  terrain_slope_velocity(&local_24,local_c);
  terrain_slope_velocity(&local_1e,local_6);
  velocity[0] = 0;
  velocity[1] = 0;
  velocity[2] = 0;
  terrain_slope_velocity(pos,velocity);
  if ((local_12[0] < 0) && (0 < local_6[0])) {
    *velocity = 0;
  }
  if ((local_14 < 0) && (0 < local_8)) {
    velocity[2] = 0;
  }
  return;
}
