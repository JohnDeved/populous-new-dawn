#include "../original.h"

// 0050c410
/* Set up trail effect 10 of a fireball */

void init_fireball_trail(T_object *param_1)

{
  uint uVar1;
  int iVar2;

  iVar2 = calc_point_height(param_1->x,param_1->y);
  if (param_1->height < (short)iVar2) {
    param_1->height = (short)iVar2;
  }
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 9;
    init_object_state(param_1);
  }
  param_1->flags2 = param_1->flags2 & 0xefffffff;
  set_object_model(&param_1->sprite,0x1d,0x460);
  uVar1 = param_1->flags2;
  param_1->render_flags = param_1->render_flags & 0xbfff;
  *(undefined2 *)&param_1->field_0x6c = 4;
  param_1->flags2 = uVar1 | 0x40000;
  param_1->flags2 = uVar1 | 0x40080;
  return;
}
