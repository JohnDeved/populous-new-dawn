#include "../original.h"

// 005134c0
/* Make one cell hot */

void init_hot_ground(T_object *param_1)

{
  uint *puVar1;
  ushort uVar2;
  int iVar3;
  uint uVar4;
  undefined2 unaff_retaddr;
  ushort local_2;

  iVar3 = calc_point_height(param_1->x,param_1->y);
  param_1->flags4 = param_1->flags4 & 0xfffffbff;
  param_1->height = (short)iVar3;
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 0x26;
    init_object_state(param_1);
  }
  uVar2 = CONCAT11((char)(param_1->y >> 8),(char)(param_1->x >> 8));
  local_2 = uVar2 & 0xfefe;
  uVar4 = (local_2 & 0xfe) * 2 | local_2 & 0xfe00;
  puVar1 = &game_state.cells[0].flags + uVar4;
  *puVar1 = *puVar1 | 0x4000000;
  (&game_state.cells[0].cliff)[uVar4 * 4] = 0xc4;
  queue_terrain_update(CONCAT22(unaff_retaddr,uVar2) & 0xfffffefe,1,1);
  return;
}
