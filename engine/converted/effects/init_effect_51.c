#include "../original.h"

// 005137c0
/* Set up dust of a sinking stone */

void init_effect_51(T_object *param_1)

{
  int iVar1;

  iVar1 = calc_point_height(param_1->x,param_1->y);
  param_1->height = (short)iVar1;
  param_1->height = param_1->height + -0x70;
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 0x2a;
    init_object_state(param_1);
  }
  set_object_model(&param_1->sprite,0x25,0x488);
  param_1->palette = 4;
  *(undefined2 *)&param_1->field_0x6c = 0x14;
  param_1->speed = 0;
  return;
}
