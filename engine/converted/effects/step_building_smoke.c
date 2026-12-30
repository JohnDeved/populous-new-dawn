#include "../original.h"

// 0050be00
/* Building smoke: grow to full size, hold, shrink in the last 16 turns, disappear */

void step_building_smoke(T_object *object)

{
  short sVar1;
  undefined2 uVar2;
  int iVar3;

  if ((object->render_flags & 0x200) != 0) {
    if (*(short *)&object->field_0x6c < 0x10) {
      iVar3 = *(short *)&object->field_0x6c * 0x100;
      uVar2 = (undefined2)((int)(iVar3 + (iVar3 >> 0x1f & 0xfU)) >> 4);
      *(undefined2 *)&object->field_0x68 = uVar2;
    }
    else {
      if (0xff < *(short *)&object->field_0x68) goto LAB_0050be5a;
      sVar1 = *(short *)&object->field_0x68 + 0x10;
      *(short *)&object->field_0x68 = sVar1;
      if (sVar1 < 0) {
        *(undefined2 *)&object->field_0x68 = 0;
      }
      if (0x100 < *(short *)&object->field_0x68) {
        *(undefined2 *)&object->field_0x68 = 0x100;
      }
      uVar2 = *(undefined2 *)&object->field_0x68;
    }
    *(undefined2 *)&object->field_0x6a = uVar2;
  }
LAB_0050be5a:
  object->flags4 = object->flags4 & 0xffbfffff;
  if ((object->flags2 & 4) != 0) {
    iVar3 = calc_point_height(object->x,object->y);
    object->flags4 = object->flags4 & 0xfffffbff;
    object->height = (short)iVar3;
    object->flags2 = object->flags2 & 0xfffffffb;
  }
  if ((-1 < *(short *)&object->field_0x6c) &&
     (sVar1 = *(short *)&object->field_0x6c + -1, *(short *)&object->field_0x6c = sVar1, sVar1 < 1))
  {
    delete_object(object);
  }
  return;
}
