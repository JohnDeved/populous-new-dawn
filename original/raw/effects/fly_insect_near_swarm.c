#include "../original.h"

// 00511020
/* Pull an insect toward its swarm */

void fly_insect_near_swarm(T_object *object,T_object *object2)

{
  short sVar1;
  int iVar2;
  short sVar3;
  int iVar4;
  int iVar5;
  int iVar6;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  iVar2 = (int)(short)object2->x - (int)(short)object->x;
  if (iVar2 < 0x8001) {
    if (iVar2 < -0x8000) {
      iVar2 = iVar2 + 0x10000;
    }
  }
  else {
    iVar2 = iVar2 + -0x10000;
  }
  iVar6 = (int)(short)object2->y - (int)(short)object->y;
  if (iVar6 < 0x8001) {
    if (iVar6 < -0x8000) {
      iVar6 = iVar6 + 0x10000;
    }
  }
  else {
    iVar6 = iVar6 + -0x10000;
  }
  iVar4 = iVar2;
  if (iVar2 < 0) {
    iVar4 = -iVar2;
  }
  iVar5 = iVar6;
  if (iVar6 < 0) {
    iVar5 = -iVar6;
  }
  iVar4 = iVar4 + iVar5;
  if (iVar4 == 0) {
    iVar4 = 1;
  }
  sVar3 = object->push_x + (short)((iVar2 << 5) / iVar4);
  object->push_x = sVar3;
  sVar1 = (short)((iVar6 << 5) / iVar4) + object->push_y;
  object->push_y = sVar1;
  if (sVar3 < -0x80) {
    object->push_x = -0x80;
  }
  if (0x80 < object->push_x) {
    object->push_x = 0x80;
  }
  if (sVar1 < -0x80) {
    object->push_y = -0x80;
  }
  if (0x80 < object->push_y) {
    object->push_y = 0x80;
  }
  frame_8.local_8.x = object->push_x + object->x;
  frame_8.local_8.height = object->height;
  frame_8.local_8.y = object->push_y + object->y;
  move_object(object,&frame_8.local_8);
  iVar2 = calc_point_height(object->x,object->y);
  sVar1 = (short)iVar2;
  iVar2 = (int)*(short *)&object->field_0x72 + (int)sVar1;
  if ((iVar2 < object->height) &&
     (sVar3 = object->height + -0x23, object->height = sVar3, sVar3 < iVar2)) {
    object->height = *(short *)&object->field_0x72 + sVar1;
  }
  if ((int)object->height < (int)sVar1) {
    object->height = sVar1 + 2;
  }
  return;
}
