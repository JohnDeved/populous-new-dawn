#include "../original.h"

// 004d23d0
/* Set up a new person by model, count it and put it on the ground */

void init_person(T_person *param_1)

{
  uint *puVar1;
  short *psVar2;
  sbyte sVar3;
  int iVar4;
  byte bVar5;
  uint uVar6;
  uint uVar7;
  int iVar8;
  ushort uVar9;

  sVar3 = param_1->tribe;
  param_1->flags4 = param_1->flags4 | 0x100;
  param_1->flags3 = param_1->flags3 | 0x40100;
  switch(param_1->model) {
  case 1:
    param_1->tribe = -1;
    set_up_person(param_1);
    bVar5 = person_types[param_1->model].tree_delay >> 1;
    uVar6 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar6 >> 0xd | uVar6 * 0x80000;
    param_1->tree_delay = bVar5 + (char)(game_state.random % (uint)bVar5);
    bVar5 = person_types[param_1->model].water_delay >> 1;
    uVar6 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar6 >> 0xd | uVar6 * 0x80000;
    uVar6 = game_state.random % (uint)bVar5;
    param_1->idle_turns = 0;
    param_1->flags4 = param_1->flags4 & 0xff7fffff;
    param_1->water_delay = bVar5 + (char)uVar6;
    break;
  case 2:
    set_up_person(param_1);
    if (((PART(load_level_flags,3,1) & 4) != 0) && (param_1->tribe == 0)) {
      iVar8 = person_types[param_1->model].life * 2;
      if ((person_types[param_1->model].flags & 8) != 0) {
        uVar6 = game_state.random * 0x24a1 + 0x24df;
        game_state.random = uVar6 >> 0xd | uVar6 * 0x80000;
        iVar4 = person_types[param_1->model].life * 6;
        iVar8 = game_state.random % (uint)((int)(iVar8 + (iVar8 >> 0x1f & 3U)) >> 2) +
                ((int)(iVar4 + (iVar4 >> 0x1f & 3U)) >> 2);
        param_1->max_life = (short)iVar8;
      }
      param_1->life = (short)iVar8;
    }
    break;
  case 3:
    set_up_person(param_1);
    break;
  case 4:
    set_up_person(param_1);
    break;
  case 5:
    set_up_person(param_1);
    param_1->flags4 = param_1->flags4 | 0x20;
    param_1->disguise = param_1->tribe << 6;
    break;
  case 6:
    set_up_person(param_1);
    break;
  case 7:
    set_up_person(param_1);
    game_state.tribes[param_1->tribe].shaman = param_1;
    break;
  case 8:
    set_up_person(param_1);
    play_sound(param_1,0xd8,0);
    uVar6 = param_1->flags2;
    param_1->flags2 = uVar6 | 0x40000;
    param_1->flags2 = uVar6 | 0x44000;
    uVar6 = param_1->flags4;
    param_1->flags4 = uVar6 | 0x80;
    param_1->flags4 = uVar6 & 0xff7fffff | 0x80;
    uVar7 = game_state.random * 0x24a1 + 0x24df;
    uVar6 = uVar7 >> 0xd;
    game_state.random = uVar6 | uVar7 * 0x80000;
    uVar9 = (ushort)uVar6 & 0x7ff;
    if ((param_1->flags2 & 0x80) != 0) {
      param_1->turn_to_x = uVar9;
    }
    param_1->heading = uVar9;
    if ((param_1->flags2 & 0x8000) != 0) {
      uVar9 = uVar9 + 0x400 & 0x7ff;
    }
    param_1->angle = uVar9;
    set_object_model(&param_1->sprite,0,0);
    uVar9 = param_1->render_flags;
    uVar6 = param_1->flags2;
    uVar7 = uVar9 | 0x100;
    param_1->render_flags = (ushort)uVar7;
    param_1->flags2 = uVar6 | 0x10000000;
    param_1->render_flags = (ushort)CONCAT31((int3)(uVar7 >> 8),(char)uVar9) | 0x10;
    param_1->substate = 0;
    param_1->flags2 = uVar6 | 0x50000000;
  }
  if ((param_1->model != 1) && (param_1->model != 8)) {
    puVar1 = &game_state.tribes[sVar3].people_count;
    *puVar1 = *puVar1 + 1;
    psVar2 = (short *)(sVar3 * 0xc65 + 0x89dbef + (uint)param_1->model * 2);
    *psVar2 = *psVar2 + 1;
  }
  iVar8 = calc_point_height(param_1->x,param_1->y);
  param_1->height = (short)iVar8;
  param_1->flags4 = param_1->flags4 & 0xfffffbff;
  return;
}
