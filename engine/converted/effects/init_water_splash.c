#include "../original.h"

// 00513830
/* Set up a water splash (effect 0x41) */

void init_water_splash(T_object *param_1)

{
  uint uVar1;
  int iVar2;

  iVar2 = calc_point_height(param_1->x,param_1->y);
  param_1->height = (short)iVar2;
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 0x34;
    init_object_state(param_1);
  }
  play_sound(param_1,0x2c,0);
  set_object_model(&param_1->sprite,0x2c,0x518);
  uVar1 = param_1->flags3;
  param_1->morph = -0x2d;
  *(undefined2 *)&param_1->field_0x6c = 0x10;
  param_1->speed = 0;
  param_1->flags3 = uVar1 | 0x400;
  param_1->flags3 = uVar1 | 0x40400;
  return;
}
