#include "../original.h"

// 00511a60
/* Set up one piece of a lightning bolt */

void init_bolt_segment(T_object *param_1)

{
  int iVar1;

  iVar1 = calc_point_height(param_1->x,param_1->y);
  if (param_1->height < (short)iVar1) {
    param_1->height = (short)iVar1;
  }
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 0x27;
    init_object_state(param_1);
  }
  param_1->physics = 10;
  set_object_model(&param_1->sprite,0x23,0);
  param_1->flags4 = param_1->flags4 | 0x200;
  *(undefined2 *)&param_1->field_0x6c = 1;
  param_1->flags2 = param_1->flags2 | 0x40000;
  param_1->speed = 0;
  return;
}
