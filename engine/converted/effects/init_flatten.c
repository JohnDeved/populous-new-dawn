#include "../original.h"

// 005126a0
/* Set up Flatten: 15 turns, goal is the height at the centre */

void init_flatten(T_object *object)

{
  int iVar1;

  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 0x1f;
    init_object_state(object);
  }
  *(undefined2 *)&object->field_0x6c = 0xf;
  iVar1 = calc_point_height(object->x,object->y);
  *(int *)&object->field_0x76 = (int)(short)iVar1;
  *(undefined4 *)&object->field_0x7a = 0x1400;
  play_sound(object,0xae,0);
  return;
}
