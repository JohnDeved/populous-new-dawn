#include "../original.h"

// 005090f0
/* World point an info panel of a building or plan hangs on */

void panel_anchor_point(int param_1,undefined4 param_2,T_building *param_3,undefined4 *param_4)

{
  short sVar1;
  undefined2 uVar2;
  undefined2 uVar3;
  undefined2 uVar5;
  undefined2 uVar6;
  T_building *pbVar4;
  int iVar7;
  int iVar8;
  T_building *building;
  struct __attribute__((packed)) { T_position local_c; char gap_4[2]; ushort local_4; ushort local_2; } frame_c;

  building = (T_building *)0x0;
  uVar2 = param_3->x;
  uVar5 = param_3->y;
  frame_c.local_c.height = param_3->height;
  frame_c.local_c.x = uVar2;
  frame_c.local_c.y = uVar5;
  if (param_3->class == 2) {
    pbVar4 = param_3;
    if (param_3->model == 0x13) {
      uVar3 = param_3->x;
      uVar6 = param_3->y;
      frame_c.local_c.height = param_3->height;
      frame_c.local_c.x = (uVar3 & 0xfe00) + 0x100;
      frame_c.local_c.y = (uVar6 & 0xfe00) + 0x100;
LAB_005091c9:
      iVar7 = calc_point_height(frame_c.local_c.x,frame_c.local_c.y);
      frame_c.local_c.height = (short)iVar7;
      pbVar4 = building;
    }
LAB_005091d6:
    building = pbVar4;
    if (building == (T_building *)0x0) goto LAB_00509267;
  }
  else {
    pbVar4 = building;
    if (param_3->class != 9) goto LAB_005091d6;
    building = (T_building *)0x0;
    if (((param_3->smoke != 0) &&
        (pbVar4 = (T_building *)object_by_id[param_3->smoke], (pbVar4->flags2 & 1) == 0)) &&
       (pbVar4->class != 0)) {
      building = pbVar4;
    }
    if (building == (T_building *)0x0) {
      building_plan_inside_point((T_building_plan *)param_3,(short *)&frame_c.local_4);
      frame_c.local_c.height = 0;
      frame_c.local_c.x = frame_c.local_4;
      frame_c.local_c.y = frame_c.local_2;
      goto LAB_005091c9;
    }
  }
  iVar7 = building_socket_point(building,unit_type_array_building[building->model].socket,&frame_c.local_c);
  if (iVar7 == 0) {
    building_inside_point(building,(short *)&frame_c.local_4);
    frame_c.local_c.height = 0;
    frame_c.local_c.x = frame_c.local_4;
    frame_c.local_c.y = frame_c.local_2;
    iVar7 = calc_point_height(frame_c.local_4,frame_c.local_2);
    frame_c.local_c.height = (short)iVar7;
  }
  else if (building->state == 1) {
    iVar8 = building->stage * iVar7;
    frame_c.local_c.height =
         frame_c.local_c.height + ((short)((int)(iVar8 + (iVar8 >> 0x1f & 3U)) >> 2) - (short)iVar7);
  }
LAB_00509267:
  sVar1 = *(short *)(param_1 + 8);
  *param_4 = CONCAT22(frame_c.local_c.y,frame_c.local_c.x);
  *(short *)(param_4 + 1) = frame_c.local_c.height + sVar1;
  return;
}
