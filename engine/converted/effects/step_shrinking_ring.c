#include "../original.h"

// 0050bc10
/* Effect 2: shrink a drawn ring from 16 to 2 in 7 turns, stay above changed ground, then disappear
    */

void step_shrinking_ring(T_object *object)

{
  short sVar1;
  int iVar2;

  sVar1 = *(short *)&object->field_0x6a;
  *(short *)&object->field_0x6a = sVar1 + -1;
  if (sVar1 == 0) {
    remove_object(object);
    return;
  }
  sVar1 = *(short *)&object->field_0x6c + *(short *)&object->field_0x72;
  *(short *)&object->field_0x6c = sVar1;
  if (*(short *)&object->field_0x72 < 1) {
    if (*(short *)&object->field_0x70 <= sVar1) goto LAB_0050bc51;
  }
  else if (sVar1 <= *(short *)&object->field_0x70) goto LAB_0050bc51;
  *(undefined2 *)&object->field_0x6c = *(undefined2 *)&object->field_0x6e;
LAB_0050bc51:
  if ((object->flags2 & 4) == 0) {
    return;
  }
  object->flags2 = object->flags2 & 0xfffffffb;
  iVar2 = calc_point_height(object->x,object->y);
  object->height = (short)iVar2;
  object->flags4 = object->flags4 & 0xfffffbff;
  object->height = object->height + 0x40;
  return;
}
