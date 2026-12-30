#include "../original.h"

// 004bc500
/* Give one volcano rock a random speed, angle and lift */

void launch_volcano_rock(T_object *param_1)

{
  uint uVar1;
  ushort uVar2;
  uint uVar3;
  int iVar4;

  insert_object_in_cell(param_1,&param_1->x);
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 7;
    init_object_state(param_1);
  }
  if (param_1->model == 7) {
    uVar2 = 0x460;
  }
  else {
    uVar2 = 0x4e0;
  }
  set_object_model(&param_1->sprite,0x1d,uVar2);
  param_1->render_flags = param_1->render_flags & 0xbfff;
  uVar3 = game_state.random * 0x24a1 + 0x24df;
  uVar1 = uVar3 >> 0xd;
  game_state.random = uVar1 | uVar3 * 0x80000;
  param_1->speed = ((ushort)uVar1 & 0x7f) + 0x60;
  uVar3 = game_state.random * 0x24a1 + 0x24df;
  uVar1 = uVar3 >> 0xd;
  game_state.random = uVar1 | uVar3 * 0x80000;
  uVar2 = (ushort)uVar1 & 0x7ff;
  param_1->heading = uVar2;
  iVar4 = (short)uVar2 * 4;
  param_1->push_x = (short)((uint)(*(int *)(sine_table + iVar4) * (int)param_1->speed) >> 0x10);
  param_1->push_y = (short)((uint)(*(int *)(cosine_table + iVar4) * (int)param_1->speed) >> 0x10);
  uVar3 = game_state.random * 0x24a1 + 0x24df;
  uVar1 = uVar3 >> 0xd;
  game_state.random = uVar1 | uVar3 * 0x80000;
  param_1->flags3 = param_1->flags3 | 0x100;
  param_1->push_height = ((ushort)uVar1 & 0x7f) + 0x100;
  play_sound(param_1,0xbc,0);
  return;
}
