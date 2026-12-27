#include "../original.h"

// 005138b0
/* Follow the converted person and count down */

void step_conversion_flash(T_object *object)

{
  T_object *poVar1;
  short sVar2;
  int iVar3;
  T_object *poVar4;

  if ((-1 < *(short *)&object->field_0x6c) &&
     (sVar2 = *(short *)&object->field_0x6c + -1, *(short *)&object->field_0x6c = sVar2, sVar2 < 1))
  {
    delete_object(object);
    return;
  }
  poVar4 = (T_object *)0x0;
  if ((*(ushort *)&object->field_0x72 != 0) &&
     ((poVar1 = object_by_id[*(ushort *)&object->field_0x72], (poVar1->flags2 & 1) == 0 &&
      (poVar1->class != 0)))) {
    poVar4 = poVar1;
  }
  if (poVar4 != (T_object *)0x0) {
    move_object(object,(T_position *)&poVar4->x);
    iVar3 = calc_point_height(object->x,object->y);
    object->flags4 = object->flags4 & 0xfffffbff;
    object->height = (short)iVar3;
  }
  return;
}
