#include "../original.h"

// 00403d50
/* Move a building from its anchor to the position of its model, the only cell whose object list
   holds it */

void building_model_position(T_building *building)

{
  ushort uVar1;
  short sVar2;
  short sVar3;
  int iVar4;
  short sVar5;
  short sVar6;
  T_shape_entry *psVar7;
  ushort uVar8;
  struct __attribute__((packed)) { T_position local_10; char gap_8[2]; int local_8; int local_4; } frame_10;

  uVar1 = building->sprite;
  iVar4 = (int)(short)((int)((int)(short)building->angle +
                            ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9);
  psVar7 = shapes + objs0_mem[(short)uVar1].shapes[iVar4];
  uVar8 = frame_10.local_10.x;
  switch(iVar4) {
  case 0:
    frame_10.local_10.x = objs0_mem[(short)uVar1].f11 - objs0_mem[(short)uVar1].bounds_min[0];
    uVar8 = objs0_mem[(short)uVar1].f13 - objs0_mem[(short)uVar1].bounds_min[2];
    break;
  case 1:
    frame_10.local_10.x = objs0_mem[(short)uVar1].f13 - objs0_mem[(short)uVar1].bounds_min[2];
    uVar8 = (objs0_mem[(short)uVar1].bounds_min[0] - objs0_mem[(short)uVar1].f11) + 0x200;
    break;
  case 2:
    frame_10.local_10.x = (objs0_mem[(short)uVar1].bounds_min[0] - objs0_mem[(short)uVar1].f11) + 0x200;
    uVar8 = (objs0_mem[(short)uVar1].bounds_min[2] - objs0_mem[(short)uVar1].f13) + 0x200;
    break;
  case 3:
    frame_10.local_10.x = (objs0_mem[(short)uVar1].bounds_min[2] - objs0_mem[(short)uVar1].f13) + 0x200;
    uVar8 = objs0_mem[(short)uVar1].f11 - objs0_mem[(short)uVar1].bounds_min[0];
  }
  sVar5 = building->anchor_x + frame_10.local_10.x;
  sVar6 = building->anchor_y + uVar8;
  frame_10.local_4 = (uint)psVar7->width * 2 + -6;
  frame_10.local_8 = (uint)psVar7->depth * 2 + -6;
  sVar2 = psVar7->origin_x - 2;
  sVar3 = psVar7->origin_y - 2;
  switch(iVar4) {
  case 0:
    frame_10.local_10.x = -sVar2;
    goto LAB_00403e90;
  case 1:
    frame_10.local_10.x = -sVar2;
    uVar8 = (short)frame_10.local_8 - sVar3;
    break;
  case 2:
    frame_10.local_10.x = (short)frame_10.local_4 - sVar2;
    uVar8 = (short)frame_10.local_8 - sVar3;
    break;
  case 3:
    frame_10.local_10.x = (short)frame_10.local_4 - sVar2;
LAB_00403e90:
    uVar8 = -sVar3;
  }
  frame_10.local_10.y = sVar6 + uVar8 * 0x100;
  frame_10.local_10.x = sVar5 + frame_10.local_10.x * 0x100;
  move_object((T_object *)building,&frame_10.local_10);
  iVar4 = calc_point_height(building->x,building->y);
  building->height = (short)iVar4;
  building->flags4 = building->flags4 & 0xfffffbff;
  return;
}
