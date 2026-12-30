#include "../original.h"

// 0050bf60
/* Set up trail effect 3 or 55: picture, 4 turns, slow speed */

void init_spell_trail(T_object *param_1)

{
  int iVar1;
  uint uVar2;

  iVar1 = calc_point_height(param_1->x,param_1->y);
  if (param_1->height < (short)iVar1) {
    param_1->height = (short)iVar1;
  }
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 3;
    init_object_state(param_1);
  }
  param_1->physics = 10;
  set_object_model(&param_1->sprite,1,0x13a);
  *(undefined2 *)&param_1->field_0x6c = 4;
  uVar2 = cosmetic_random * 0x24a1 + 0x24df;
  cosmetic_random = uVar2 >> 0xd | uVar2 * 0x80000;
  param_1->speed = 0x14;
  uVar2 = param_1->flags2;
  param_1->flags4 = param_1->flags4 | 0x100;
  param_1->turn_to_y = 0;
  param_1->flags2 = uVar2 | 0x80;
  param_1->flags2 = uVar2 | 0x40080;
  param_1->flags2 = uVar2 & 0xefffffff | 0x40080;
  param_1->flags2 = uVar2 & 0xefffffff | 0x40180;
  if ((param_1->model == 0x37) && (param_1->tribe != player_tribe)) {
    *(byte *)&param_1->render_flags = (byte)param_1->render_flags | 0x10;
  }
  return;
}
