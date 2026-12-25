#include "../original.h"

// 004fb1d0
/* Create a trigger (class 6 model 6) */

void init_trigger(T_object *param_1)

{
  int iVar1;

  insert_object_in_cell(param_1,&param_1->x);
  iVar1 = calc_point_height(param_1->x,param_1->y);
  param_1->flags4 = param_1->flags4 & 0xfffffbff;
  param_1->height = (short)iVar1;
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 5;
    init_object_state(param_1);
  }
  set_object_model(&param_1->sprite,2,0x1f);
  param_1->flags2 = param_1->flags2 | 0x10000000;
  *(byte *)&param_1->render_flags = (byte)param_1->render_flags | 0x10;
  param_1->field_0x6e = 1;
  if ((param_1->flags3 & 4) == 0) {
    *(undefined2 *)&param_1->field_0x8e = 1;
    param_1->field_0x69 = 1;
    param_1->field_0x6b = 1;
    param_1->field_0x6d = param_1->field_0x6d | 1;
    *(undefined4 *)&param_1->field_0x9a = 0xc0;
    param_1->field_0x6e = 2;
    param_1->field_0xa0 = 0xff;
  }
  return;
}
