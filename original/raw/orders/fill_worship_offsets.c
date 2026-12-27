#include "../original.h"

// 00429ad0
/* Fill the table of 50 worship places, in arcs of 3, 5, 7 and more */

void fill_worship_offsets(void)

{
  int iVar1;
  ushort *puVar2;
  int iVar3;
  int iVar4;
  int local_18;
  int local_14;
  struct __attribute__((packed)) { T_position local_10; char gap_8[2]; int local_8; int local_4; } frame_10;

  local_14 = 0;
  local_18 = 3;
  frame_10.local_8 = 0x1c0;
  do {
    iVar4 = 0;
    iVar3 = 0;
    frame_10.local_4 = (int)(0x11c / (longlong)(local_18 + -1));
    if (0 < local_18) {
      iVar1 = 1;
      puVar2 = (ushort *)((uint8_t *)&DAT_00974048 + local_14 * 4);
      do {
        if ((ushort *)0x97410f < puVar2) break;
        if (iVar1 < 0) {
          iVar4 = iVar4 + frame_10.local_4;
        }
        iVar3 = iVar3 + 1;
        frame_10.local_10.x = 0;
        frame_10.local_10.y = 0;
        move_by_angle(&frame_10.local_10,(short)iVar1 * (short)iVar4 & 0x7ff,-(short)frame_10.local_8);
        local_14 = local_14 + 1;
        *puVar2 = frame_10.local_10.x;
        puVar2[1] = frame_10.local_10.y;
        iVar1 = -iVar1;
        puVar2 = puVar2 + 2;
      } while (iVar3 < local_18);
    }
    local_18 = local_18 + 2;
    frame_10.local_8 = frame_10.local_8 + 0x100;
    if (0x31 < local_14) {
      return;
    }
  } while( true );
}
