#include "../original.h"

// 00446900
/* WARNING: Removing unreachable block (ram,0x004469eb) */
/* State 11: walk to a low land cell, then refill the food counter */

undefined4 step_creature_walk_to_pasture(T_object *object)

{
  ushort uVar1;
  ulonglong uVar2;
  short sVar3;
  undefined4 in_EAX;
  undefined2 uVar6;
  uint uVar4;
  int iVar5;
  undefined1 uVar7;
  uint uVar8;
  undefined2 local_6;

  uVar7 = 0;
  uVar6 = (undefined2)((uint)in_EAX >> 0x10);
  sVar3 = *(short *)&object->field_0x84 + -1;
  iVar5 = CONCAT22(uVar6,sVar3);
  *(short *)&object->field_0x84 = sVar3;
  if (sVar3 < 1) {
    uVar7 = 2;
  }
  else {
    uVar1 = object->goal_x;
    local_6 = CONCAT11((char)(object->goal_y >> 8),(char)(uVar1 >> 8));
    if (((&game_state.cells[0].flags)[(local_6 & 0xfe) * 2 | local_6 & 0xfe00] & 0x20) == 0) {
      return CONCAT31((int3)(CONCAT22(uVar6,uVar1) >> 8),2);
    }
    uVar4 = (int)(short)uVar1 - (int)(short)object->x;
    uVar8 = (int)uVar4 >> 0x1f;
    iVar5 = (uVar4 ^ uVar8) - uVar8;
    if ((iVar5 < 0x42) &&
       (uVar4 = (int)(short)object->goal_y - (int)(short)object->y, uVar8 = (int)uVar4 >> 0x1f,
       iVar5 = (uVar4 ^ uVar8) - uVar8, iVar5 < 0x42)) {
      uVar4 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar4 >> 0xd | uVar4 * 0x80000;
      uVar4 = (int)(uint)*(ushort *)&unit_type_creature_ARRAY_005a7848[object->model].field_0xa >> 1
      ;
      uVar2 = (ulonglong)game_state.random;
      *(ushort *)&object->field_0x8a =
           *(ushort *)&unit_type_creature_ARRAY_005a7848[object->model].field_0xa +
           (short)(game_state.random % uVar4);
      return CONCAT31((int3)(uVar2 / uVar4 >> 8),0xc);
    }
  }
  return CONCAT31((int3)((uint)iVar5 >> 8),uVar7);
}
