#include "../original.h"

// 00511180
/* Fly an insect toward a point; returns 1 once it is near */

undefined4 fly_insect_to_target(T_object *object,short *param_2,int param_3,int param_4)

{
  short sVar1;
  int iVar2;
  int iVar3;
  short sVar4;
  int iVar5;
  int iVar6;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  iVar5 = (int)*param_2 - (int)(short)object->x;
  iVar6 = (int)param_2[1] - (int)(short)object->y;
  if (param_3 != 0) {
    object->push_x = (short)(iVar5 / 2);
    object->push_y = (short)(iVar6 / 2);
  }
  iVar2 = iVar5;
  if (iVar5 < 0) {
    iVar2 = -iVar5;
  }
  iVar3 = iVar6;
  if (iVar6 < 0) {
    iVar3 = -iVar6;
  }
  iVar2 = iVar2 + iVar3;
  if (iVar2 < param_4) {
    return 1;
  }
  sVar4 = object->push_x + (short)((iVar5 * 0x20) / iVar2);
  object->push_x = sVar4;
  sVar1 = (short)((iVar6 * 0x20) / iVar2) + object->push_y;
  object->push_y = sVar1;
  if (sVar4 < -0x40) {
    object->push_x = -0x40;
  }
  if (0x40 < object->push_x) {
    object->push_x = 0x40;
  }
  if (sVar1 < -0x40) {
    object->push_y = -0x40;
  }
  if (0x40 < object->push_y) {
    object->push_y = 0x40;
  }
  frame_8.local_8.height = object->height;
  frame_8.local_8.x = object->push_x + object->x;
  frame_8.local_8.y = object->push_y + object->y;
  move_object(object,&frame_8.local_8);
  iVar5 = calc_point_height(object->x,object->y);
  sVar1 = (short)iVar5;
  iVar5 = (int)*(short *)&object->field_0x72 + (int)sVar1;
  if ((iVar5 < object->height) &&
     (sVar4 = object->height + -0x23, object->height = sVar4, sVar4 < iVar5)) {
    object->height = *(short *)&object->field_0x72 + sVar1;
  }
  if ((int)object->height < (int)sVar1) {
    object->height = sVar1 + 2;
  }
  return 0;
}
