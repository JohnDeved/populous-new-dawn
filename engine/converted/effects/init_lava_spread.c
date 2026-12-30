#include "../original.h"

// 00512a00
/* Set up lava spread */

void init_lava_spread(T_object *object)

{
  int iVar1;

  iVar1 = calc_point_height(object->x,object->y);
  object->flags4 = object->flags4 & 0xfffffbff;
  object->height = (short)iVar1;
  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 0x21;
    init_object_state(object);
  }
  *(undefined2 *)&object->field_0x74 = 3;
  *(undefined2 *)&object->field_0x6c = 0xc0;
  *(undefined2 *)&object->field_0x70 = 0xc0;
  *(undefined2 *)&object->field_0x72 = 0;
  *(undefined4 *)&object->field_0x76 = 0;
  return;
}
