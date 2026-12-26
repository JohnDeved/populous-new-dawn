#include "../original.h"

// 00409dd0
/* Point one cell beyond the outside point */

void point_beyond_door(T_building *building,ushort *param_2)

{
  sbyte sVar1;
  T_shape_entry *psVar2;
  ushort uVar3;
  ushort uVar4;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  psVar2 = shapes;
  if (building->class == 9) {
    building_plan_outside_point(building,param_2);
  }
  else {
    sVar1 = objs0_mem[(short)building->sprite].shapes
            [(short)((int)((int)(short)building->angle +
                          ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
    uVar4 = building->anchor_x + (ushort)shapes[sVar1].origin_x * -0x100;
    *param_2 = uVar4;
    uVar3 = building->anchor_y + (ushort)psVar2[sVar1].origin_y * -0x100;
    param_2[1] = uVar3;
    *param_2 = psVar2[sVar1].outside_x * 0x40 + uVar4;
    param_2[1] = psVar2[sVar1].outside_y * 0x40 + uVar3;
  }
  frame_8.local_8.x = *param_2;
  frame_8.local_8.height = 0;
  frame_8.local_8.y = param_2[1];
  move_by_angle(&frame_8.local_8,building->angle + 0x200 & 0x7ff,0x200);
  *param_2 = frame_8.local_8.x;
  param_2[1] = frame_8.local_8.y;
  return;
}
