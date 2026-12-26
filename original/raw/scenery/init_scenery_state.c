#include "../original.h"

// 004a6210
/* Prepare a scenery object for the state it has just entered. */

void init_scenery_state(T_scenery *scenery)

{
  uint uVar1;
  byte bVar2;
  uint uVar3;
  int iVar4;

  bVar2 = scenery->scenery_flags & 0xf9;
  scenery->scenery_flags = bVar2;
  scenery->substate = 0;
  switch(scenery->state) {
  case 1:
    set_scenery_model((T_object *)scenery,(byte)unit_type_array_scenery[scenery->model].draw_type,
                      unit_type_array_scenery[scenery->model].model);
    iVar4 = calc_point_height(scenery->x,scenery->y);
    scenery->height = (short)iVar4;
    scenery->flags4 = scenery->flags4 & 0xfffffbff;
    return;
  case 2:
    iVar4 = calc_point_height(scenery->x,scenery->y);
    scenery->flags4 = scenery->flags4 & 0xfffffbff;
    scenery->height = (short)iVar4;
    scenery->flags3 = scenery->flags3 | 0x200000;
    *(undefined2 *)&scenery->field_0x6c = 0;
    scenery->render_flags = scenery->render_flags & 0xffdf;
    *(undefined2 *)&scenery->field_0x6e = 0;
    return;
  case 3:
    iVar4 = calc_point_height(scenery->x,scenery->y);
    scenery->height = (short)iVar4;
    scenery->flags4 = scenery->flags4 & 0xfffffbff;
    return;
  case 4:
    iVar4 = calc_point_height(scenery->x,scenery->y);
    scenery->height = (short)iVar4;
    scenery->flags4 = scenery->flags4 & 0xfffffbff;
    return;
  case 5:
    scenery->scenery_flags = bVar2 | 4;
    scenery->burn_timer = 0x4c;
    iVar4 = calc_point_height(scenery->x,scenery->y);
    scenery->height = (short)iVar4;
    scenery->flags4 = scenery->flags4 & 0xfffffbff;
    return;
  case 6:
    set_scenery_model((T_object *)scenery,(byte)unit_type_array_scenery[scenery->model].draw_type,
                      unit_type_array_scenery[scenery->model].model);
    iVar4 = calc_point_height(scenery->x,scenery->y);
    scenery->height = (short)iVar4;
    scenery->flags4 = scenery->flags4 & 0xfffffbff;
    return;
  case 7:
    uVar3 = game_state.random * 0x24a1 + 0x24df;
    uVar1 = uVar3 >> 0xd;
    game_state.random = uVar1 | uVar3 * 0x80000;
    scenery->speed = ((ushort)uVar1 & 0x7f) + 0x80;
    return;
  case 8:
    set_scenery_model((T_object *)scenery,(byte)unit_type_array_scenery[scenery->model].draw_type,
                      unit_type_array_scenery[scenery->model].model);
    scenery->height = 0;
    return;
  case 10:
    iVar4 = calc_point_height(scenery->x,scenery->y);
    scenery->height = (short)iVar4;
    scenery->flags4 = scenery->flags4 & 0xfffffbff;
    return;
  case 0xb:
    init_head_motion((T_object *)scenery);
    return;
  case 0xc:
    init_head_motion((T_object *)scenery);
    return;
  case 0xd:
    init_object_link(scenery,&scenery->field_0x95);
  }
  return;
}
