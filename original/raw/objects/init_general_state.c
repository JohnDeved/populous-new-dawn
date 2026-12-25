#include "../original.h"

// 004fa7f0
/* Start the current state of a class 6 object, mostly by putting it on the ground */

void init_general_state(T_object *object)

{
  int iVar1;

  switch(object->state) {
  case 1:
    iVar1 = calc_point_height(object->x,object->y);
    object->height = (short)iVar1;
    object->flags4 = object->flags4 & 0xfffffbff;
    return;
  case 2:
    iVar1 = calc_point_height(object->x,object->y);
    object->flags4 = object->flags4 & 0xfffffbff;
    object->height = (short)iVar1;
    *(ushort *)&object->field_0x7a = object->x;
    *(ushort *)&object->field_0x7c = object->y;
    *(ushort *)&object->field_0x7a = object->x & 0xfe00;
    *(ushort *)&object->field_0x7c = object->y & 0xfe00;
    object->field_0x7e =
         (char)((int)((int)(short)object->angle + ((int)(short)object->angle >> 0x1f & 0x1ffU)) >> 9
               );
    align_model_to_cell(object);
    return;
  case 3:
    iVar1 = calc_point_height(object->x,object->y);
    object->height = (short)iVar1;
    object->flags4 = object->flags4 & 0xfffffbff;
    return;
  case 6:
    object->flags3 = object->flags3 | 0x4000000;
    return;
  case 10:
    init_object_link(object,&object->field_0xa4);
  }
  return;
}
