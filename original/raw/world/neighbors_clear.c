#include "../original.h"

// 0044f220
/* Test that the 3x3 cells hold no other building or plan, except foreign tower plans */

undefined4 neighbors_clear(undefined2 param_1,short param_2,char param_3)

{
  ushort uVar1;
  bool bVar2;
  ushort uVar3;
  undefined4 in_EAX;
  uint uVar4;
  uint uVar5;
  int iVar6;
  int iVar7;
  undefined2 local_4;
  undefined2 local_2;

  bVar2 = true;
  PART(local_4,0,1) = (char)param_1;
  PART(local_4,0,1) = (char)local_4 + -2;
  PART(local_4,1,1) = (char)((ushort)param_1 >> 8);
  local_4 = CONCAT11(PART(local_4,1,1) + -2,(char)local_4);
  iVar7 = 3;
  uVar5 = CONCAT22((short)((uint)in_EAX >> 0x10),local_4);
  local_2 = local_4;
  do {
    if (!bVar2) break;
    iVar6 = 3;
    do {
      if (bVar2 == false) break;
      uVar4 = (local_2 & 0xfe) * 2 | local_2 & 0xfe00;
      uVar1 = (&game_state.cells[0].building)[uVar4 * 2];
      uVar3 = uVar1 & 0x3ff;
      uVar5 = uVar1 & 0xffff03ff;
      if ((uVar3 != 0) && (uVar5 = (uint)uVar3, (int)param_2 != uVar5)) {
        if ((*(byte *)((int)&game_state.cells[0].flags + uVar4 * 4 + 1) & 2) == 0) {
          uVar5 = is_foreign_tower_plan((T_building_plan *)object_by_id[uVar5],param_3);
          if ((char)uVar5 != '\0') goto LAB_0044f2bb;
        }
        bVar2 = false;
      }
LAB_0044f2bb:
      local_2 = CONCAT11(PART(local_2,1,1),(char)local_2 + '\x02');
      iVar6 = iVar6 + -1;
    } while (iVar6 != 0);
    iVar7 = iVar7 + -1;
    uVar5 = CONCAT31((int3)(uVar5 >> 8),(char)local_4);
    local_2 = CONCAT11(PART(local_2,1,1) + '\x02',(char)local_4);
  } while (iVar7 != 0);
  return CONCAT31((int3)(uVar5 >> 8),bVar2);
}
