#include "../original.h"

// 00460420
/* Next spiral cells around the defence post: cell the Shaman can walk to */

undefined4 __attribute__((thiscall)) find_defense_post_cell(undefined4 param_1,int param_2,T_person *param_3)

{
  short sVar1;
  undefined2 uVar2;
  int iVar3;
  int iVar4;
  ushort local_c;
  undefined2 local_a;
  undefined1 local_8;
  undefined1 local_7;
  undefined1 local_4;
  undefined1 local_3;

  iVar4 = 0;
  if (*(ushort *)(param_2 + 0x462) < *(ushort *)(param_2 + 0x464)) {
    return 2;
  }
  iVar3 = 0;
  uVar2 = (undefined2)((uint)param_1 >> 0x10);
  local_4 = (undefined1)(param_3->x >> 8);
  local_3 = (undefined1)(param_3->y >> 8);
  if (*(short *)(param_2 + 0x468) != 0) {
    do {
      if (1 < iVar4) {
        return 0x17;
      }
      local_c = *(ushort *)(param_2 + 0x45e);
      if (*(ushort *)(param_2 + 0x464) != 0) {
        local_c = spiral_cell(CONCAT22(uVar2,local_c),*(ushort *)(param_2 + 0x464) - 1,1);
      }
      *(short *)(param_2 + 0x464) = *(short *)(param_2 + 0x464) + 1;
      local_a = local_c & 0xfefe;
      local_8 = (undefined1)local_a;
      local_7 = PART(local_a,1,1);
      sVar1 = build_corrected_route(param_3,(uint *)&local_4,(uint *)&local_8,0);
      if (sVar1 != 0) {
        *(ushort *)(param_2 + 0x470) = local_c;
        return 0x16;
      }
      iVar4 = iVar4 + 1;
      iVar3 = iVar3 + 1;
      param_3->flags4 = param_3->flags4 & 0xefffffff;
      uVar2 = 0;
    } while (iVar3 < (int)(uint)*(ushort *)(param_2 + 0x468));
  }
  return 0x17;
}
