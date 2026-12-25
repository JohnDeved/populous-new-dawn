#include "../original.h"

// 004a7d80
/* WARNING: Removing unreachable block (ram,0x004a7e2c) */
/* WARNING: Removing unreachable block (ram,0x004a7e36) */
/* Set up one stone of a reincarnation site and start raising it. */

void init_reincarnation_stone(T_scenery *scenery)

{
  ushort *pos;
  sbyte sVar1;
  ushort uVar2;
  uint uVar3;
  uint uVar4;

  sVar1 = scenery->tribe;
  if ((scenery->flags2 & 0x100000) == 0) {
    empty_unit_function(scenery);
    scenery->state = 6;
    init_object_state((T_object *)scenery);
  }
  pos = &scenery->x;
  insert_object_in_cell((T_object *)scenery,pos);
  *pos = (*pos & 0xfe00) + 0x100;
  scenery->y = (scenery->y & 0xfe00) + 0x100;
  set_scenery_model((T_object *)scenery,(byte)unit_type_array_scenery[scenery->model].draw_type,
                    unit_type_array_scenery[scenery->model].model);
  uVar4 = (uint)(ushort)(*pos - game_state.tribes[sVar1].start_x);
  uVar3 = (uint)(ushort)(scenery->y - game_state.tribes[sVar1].start_y);
  if (0x7fff < uVar4) {
    uVar4 = uVar4 - 0x10000;
  }
  if (0x7fff < uVar3) {
    uVar3 = uVar3 - 0x10000;
  }
  uVar2 = calc_angle(uVar4,-uVar3);
  scenery->flags2 = scenery->flags2 | 0x40;
  scenery->angle = uVar2 & 0x7ff;
  refresh_scenery_shadow((T_object *)scenery);
  scenery->substate = 1;
  scenery->flags2 = scenery->flags2 | 0x40000000;
  step_reincarnation_stone(scenery);
  return;
}
