#include "../original.h"

// 004465f0
/* WARNING: Removing unreachable block (ram,0x004466f4) */
/* State 3: walk to the reserved coast cell, then refill the water counter */

undefined4 step_creature_walk_to_water(T_object *object)

{
  ulonglong uVar1;
  short sVar2;
  uint uVar3;
  undefined1 uVar4;
  uint uVar5;
  undefined2 local_6;

  uVar4 = 0;
  sVar2 = *(short *)&object->field_0x84 + -1;
  *(short *)&object->field_0x84 = sVar2;
  if (sVar2 < 1) {
    uVar3 = *(uint *)&object->field_0x7a;
    uVar5 = uVar3;
    if (uVar3 != 0xffffffff) {
      uVar5 = uVar3 & 0xfe;
      game_state.cells[((uVar3 & 0xfe00) >> 1 | uVar5) >> 1].flags =
           game_state.cells[((uVar3 & 0xfe00) >> 1 | uVar5) >> 1].flags & 0xffff7fff;
      *(undefined4 *)&object->field_0x7a = 0xffffffff;
    }
    uVar4 = 2;
  }
  else {
    local_6 = CONCAT11((char)(object->goal_y >> 8),(char)(object->goal_x >> 8));
    if ((terrain_categories
         [(&game_state.cells[0].category)[((local_6 & 0xfe) * 2 | local_6 & 0xfe00) * 4] & 0xf].kind
        & 0x3c) == 0) {
      uVar3 = *(uint *)&object->field_0x7a;
      uVar5 = uVar3;
      if (uVar3 != 0xffffffff) {
        uVar5 = uVar3 & 0xfe;
        game_state.cells[((uVar3 & 0xfe00) >> 1 | uVar5) >> 1].flags =
             game_state.cells[((uVar3 & 0xfe00) >> 1 | uVar5) >> 1].flags & 0xffff7fff;
        *(undefined4 *)&object->field_0x7a = 0xffffffff;
      }
      return CONCAT31((int3)(uVar5 >> 8),2);
    }
    uVar3 = (int)(short)object->goal_x - (int)(short)object->x;
    uVar5 = (int)uVar3 >> 0x1f;
    uVar5 = (uVar3 ^ uVar5) - uVar5;
    if (((int)uVar5 < 0x3a) &&
       (uVar3 = (int)(short)object->goal_y - (int)(short)object->y, uVar5 = (int)uVar3 >> 0x1f,
       uVar5 = (uVar3 ^ uVar5) - uVar5, (int)uVar5 < 0x3a)) {
      uVar3 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar3 >> 0xd | uVar3 * 0x80000;
      uVar3 = (int)(uint)*(ushort *)&unit_type_creature_ARRAY_005a7848[object->model].field_0xc >> 1
      ;
      uVar1 = (ulonglong)game_state.random;
      *(ushort *)&object->field_0x8c =
           *(ushort *)&unit_type_creature_ARRAY_005a7848[object->model].field_0xc +
           (short)(game_state.random % uVar3);
      return CONCAT31((int3)(uVar1 / uVar3 >> 8),4);
    }
  }
  return CONCAT31((int3)(uVar5 >> 8),uVar4);
}
