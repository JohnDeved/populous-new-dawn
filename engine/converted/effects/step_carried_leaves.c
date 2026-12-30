#include "../original.h"

// 00513930
/* Leaves of a tree carried by a tornado */

void step_carried_leaves(T_object *object)

{
  short sVar1;
  undefined2 uVar2;
  undefined2 uVar3;
  char cVar4;
  int iVar5;
  short local_8;
  short sStack_6;

  sVar1 = object->height;
  uVar2 = object->x;
  uVar3 = object->y;
  if ((object->flags4 & 0x400) == 0) {
    if ((object->flags2 & 4) != 0) {
      object->height = object->height + -0x20;
      iVar5 = calc_point_height(object->x,object->y);
      if (object->height <= (short)iVar5) {
        object->flags2 = object->flags2 & 0xfffffffb;
        object->height = (short)iVar5;
      }
    }
  }
  else {
    if (*(ushort *)&object->field_0x72 != 0) {
      cVar4 = step_tornado_carry(object,*(ushort *)&object->field_0x72);
      if (cVar4 == '\0') {
        *(undefined2 *)&object->field_0x72 = 0;
      }
    }
    step_physics((T_person *)object);
    if ((object->flags4 & 0x400) == 0) {
      remove_object(object);
    }
  }
  if ((object->flags2 & 1) == 0) {
    object->velocity_x = object->x - uVar2;
    object->velocity_y = object->y - uVar3;
    object->velocity_height = object->height - sVar1;
  }
  return;
}
