#include "../original.h"

// 0050bcd0
/* Common setup of every effect: cell, height, life -1, scale 256 */

void init_effect_base(T_object *object)

{
  ushort uVar1;
  int iVar2;

  insert_object_in_cell(object,&object->x);
  iVar2 = calc_point_height(object->x,object->y);
  if (object->height < (short)iVar2) {
    object->height = (short)iVar2;
  }
  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 0;
    init_object_state(object);
  }
  set_object_model(&object->sprite,0,0);
  uVar1 = object->render_flags;
  object->physics = 10;
  object->flags2 = object->flags2 | 0x10000000;
  *(undefined2 *)&object->field_0x6c = 0xffff;
  object->render_flags = uVar1 | 0x8000;
  object->render_flags = uVar1 | 0x8010;
  *(undefined2 *)&object->field_0x68 = 0x100;
  *(undefined2 *)&object->field_0x6a = 0x100;
  return;
}
