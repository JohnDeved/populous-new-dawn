#include "../original.h"

// 0050c050
/* Set up trail effect 85 */

void init_drifting_trail(T_object *param_1)

{
  short sVar1;
  int iVar2;
  uint uVar3;

  iVar2 = calc_point_height(param_1->x,param_1->y);
  if (param_1->height < (short)iVar2) {
    param_1->height = (short)iVar2;
  }
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 0xb;
    init_object_state(param_1);
  }
  param_1->physics = 10;
  set_object_model(&param_1->sprite,0x33,0x626);
  uVar3 = cosmetic_random * 0x24a1 + 0x24df;
  cosmetic_random = uVar3 >> 0xd | uVar3 * 0x80000;
  uVar3 = cosmetic_random % (uint)(int)draw_types[0x33].frame_count;
  sVar1 = (short)draw_types[0x33].step;
  *(undefined2 *)&param_1->field_0x6c = 4;
  param_1->frame_time = param_1->frame_time + (short)uVar3 * sVar1;
  uVar3 = param_1->flags2;
  param_1->speed = 0x14;
  param_1->flags4 = param_1->flags4 | 0x100;
  param_1->turn_to_y = 0;
  param_1->flags2 = uVar3 | 0x80;
  param_1->flags2 = uVar3 | 0x40080;
  param_1->flags2 = uVar3 & 0xefffffff | 0x40080;
  param_1->flags2 = uVar3 & 0xefffffff | 0x40180;
  if ((param_1->model == 0x37) && (param_1->tribe != player_tribe)) {
    *(byte *)&param_1->render_flags = (byte)param_1->render_flags | 0x10;
  }
  return;
}
