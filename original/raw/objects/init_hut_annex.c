#include "../original.h"

// 004fc330
/* Set up the small extra building beside a hut (class 6 model 9) */

void init_hut_annex(T_object *param_1)

{
  ushort y;
  uint uVar1;
  ushort x;
  int iVar2;
  T_creation_args *pcVar3;
  int iVar4;
  T_object *poVar5;
  int iVar6;
  uint local_20;
  T_shape_entry *local_14;
  undefined4 local_8;

  iVar4 = -1;
  iVar6 = 0;
  poVar5 = (T_object *)0x0;
  iVar2 = 0x6b;
  local_20 = 0xffffffff;
  pcVar3 = (T_creation_args *)0x0;
  if ((param_1->flags2 & 0x400) != 0) {
    param_1->flags2 = param_1->flags2 & 0xfffffbff;
    creation_args_top = creation_args_top + -1;
    pcVar3 = creation_args_top;
  }
  if (pcVar3 != (T_creation_args *)0x0) {
    iVar4 = *(int *)pcVar3;
    local_20 = *(uint *)&pcVar3->field_0x4;
    poVar5 = pcVar3->unit_ptr;
    iVar6 = (int)(short)poVar5->angle;
    iVar2 = (int)(short)poVar5->sprite;
  }
  if (iVar4 < 1) {
    uVar1 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar1 >> 0xd | uVar1 * 0x80000;
    local_20 = 0xffffffff;
    iVar4 = game_state.random % 3 + 1;
  }
  if ((int)local_20 < 0) {
    if (iVar4 == 3) {
      local_20 = 2;
    }
    else {
      uVar1 = game_state.random * 0x24a1 + 0x24df;
      local_20 = uVar1 >> 0xd;
      game_state.random = local_20 | uVar1 * 0x80000;
      local_20 = local_20 & 1;
    }
  }
  if (poVar5 == (T_object *)0x0) {
    PART(local_8,0,2) = param_1->x;
    PART(local_8,2,2) = param_1->y;
  }
  else {
    local_14 = shapes + objs0_mem[iVar2].shapes[(int)(iVar6 + (iVar6 >> 0x1f & 0x1ffU)) >> 9];
    local_8 = CONCAT22(*(short *)&poVar5->field_0x7c + (ushort)local_14->origin_y * -0x100,
                       *(short *)&poVar5->field_0x7a + (ushort)local_14->origin_x * -0x100);
  }
  x = (ushort)local_14->sockets[local_20 * 3 + 9] * 0x20 + (short)local_8;
  y = (ushort)local_14->sockets[local_20 * 3 + 0xb] * 0x20 + PART(local_8,2,2);
  iVar2 = calc_point_height(x,y);
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 7;
    init_object_state(param_1);
  }
  param_1->x = x;
  param_1->y = y;
  param_1->height = (short)iVar2;
  insert_object_in_cell(param_1,&param_1->x);
  iVar2 = calc_point_height(param_1->x,param_1->y);
  param_1->height = (short)iVar2;
  param_1->flags4 = param_1->flags4 & 0xfffffbff;
  param_1->angle = (ushort)iVar6;
  param_1->substate = (byte)iVar4;
  param_1->field_0xa7 = (undefined1)local_20;
  set_object_model(&param_1->sprite,(byte)*(undefined4 *)&hut_annex_models[iVar4].draw_type,
                   (ushort)hut_annex_models[iVar4].model);
  return;
}
