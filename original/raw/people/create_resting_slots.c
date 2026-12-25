#include "../original.h"

// 0042c210
/* Build the resting circle positions for one to eight people */

void create_resting_slots(void)

{
  ushort *puVar1;
  int iVar2;
  int iVar3;
  int iVar4;
  uint uVar5;
  int local_38;
  T_position local_34;
  int local_2c;
  int local_28;
  int local_24 [9];

  iVar4 = 0;
  iVar3 = 1;
  resting_circles[0] = (short *)0x0;
  do {
    iVar2 = iVar4 * 2;
    iVar3 = iVar3 + 1;
    iVar4 = iVar4 + iVar3;
    (&pnts0_mem_end)[iVar3] = (uint)(resting_points + iVar2);
  } while (iVar3 < 9);
  local_24[0] = 0;
  local_24[1] = 0;
  local_24[2] = 0x50;
  local_24[3] = 100;
  local_24[4] = 0x78;
  local_24[5] = 0x82;
  local_24[6] = 0x8c;
  local_24[7] = 0x96;
  local_24[8] = 0xa0;
  local_38 = 1;
  iVar3 = 4;
  do {
    uVar5 = 0;
    local_2c = (int)(0x800 / (longlong)local_38);
    if (3 < iVar3) {
      iVar4 = *(int *)((int)local_24 + iVar3);
      local_28 = local_38;
      puVar1 = *(ushort **)((int)resting_circles + iVar3);
      do {
        local_34.x = 0;
        local_34.y = 0;
        if (iVar4 != 0) {
          move_by_angle(&local_34,(ushort)uVar5,(short)iVar4);
        }
        puVar1[2] = local_34.x;
        uVar5 = uVar5 + local_2c & 0x7ff;
        puVar1[3] = local_34.y;
        local_28 = local_28 + -1;
        puVar1 = puVar1 + 2;
      } while (local_28 != 0);
    }
    iVar3 = iVar3 + 4;
    local_38 = local_38 + 1;
  } while (iVar3 < 0x21);
  return;
}
