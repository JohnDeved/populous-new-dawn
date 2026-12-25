#include "../original.h"

// 004a6cc0
/* Set up one log on the ground near a point */

void drop_loose_timber(T_object *param_1)

{
  ushort *point;
  uint uVar1;
  uint uVar2;

  param_1->tribe = -1;
  point = &param_1->x;
  find_log_drop_cell(point);
  *point = (*point & 0xfe00) + 0x100;
  param_1->y = (param_1->y & 0xfe00) + 0x100;
  shift_point_to_door(point);
  uVar2 = game_state.random * 0x24a1 + 0x24df;
  uVar1 = uVar2 >> 0xd;
  game_state.random = uVar1 | uVar2 * 0x80000;
  *point = *point + (0x20 - ((ushort)uVar1 & 0x3f));
  uVar2 = game_state.random * 0x24a1 + 0x24df;
  uVar1 = uVar2 >> 0xd;
  game_state.random = uVar1 | uVar2 * 0x80000;
  param_1->y = param_1->y + (0x20 - ((ushort)uVar1 & 0x3f));
  insert_object_in_cell(param_1,point);
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 4;
    init_object_state(param_1);
  }
  uVar1 = param_1->flags3;
  param_1->flags3 = uVar1 | 0x100;
  param_1->flags3 = uVar1 | 0x300;
  set_scenery_model(param_1,(byte)unit_type_array_scenery[param_1->model].draw_type,
                    unit_type_array_scenery[param_1->model].model);
  param_1->support_height = -0x20;
  take_timber(param_1,(int)unit_type_array_scenery[param_1->model].wood,-1);
  return;
}
