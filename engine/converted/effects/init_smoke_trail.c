#include "../original.h"

// 0050c490
/* Set up trail effect 68 */

void init_smoke_trail(T_object *param_1)

{
  uint uVar1;
  int iVar2;

  iVar2 = calc_point_height(param_1->x,param_1->y);
  if (param_1->height < (short)iVar2) {
    param_1->height = (short)iVar2;
  }
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 0x37;
    init_object_state(param_1);
  }
  param_1->flags2 = param_1->flags2 & 0xefffffff;
  set_object_model(&param_1->sprite,0x28,0x4e0);
  uVar1 = param_1->flags2;
  param_1->render_flags = param_1->render_flags & 0xbfff;
  *(undefined2 *)&param_1->field_0x6c = 0x10;
  param_1->flags2 = uVar1 | 0x40000;
  param_1->flags2 = uVar1 | 0x40080;
  return;
}
