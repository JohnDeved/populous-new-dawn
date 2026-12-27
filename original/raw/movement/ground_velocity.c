#include "../original.h"

// 004e93f0
/* Add walking velocity for a heading, slower uphill and faster downhill */

void ground_velocity(short *velocity,T_position *position,int speed,uint heading)

{
  undefined2 uVar1;
  undefined2 uVar2;
  int iVar3;
  int iVar4;
  uint uVar5;
  short local_8;
  short sStack_6;

  uVar1 = position->x;
  uVar2 = position->y;
  if (speed != 0) {
    iVar3 = calc_point_height(position->x,position->y);
    uVar5 = heading & 0x7ff;
    iVar4 = calc_point_height(uVar1 + (short)((uint)(*(int *)(sine_table + uVar5 * 4) << 5) >> 0x10),
                              uVar2 + (short)((uint)(*(int *)(cosine_table + uVar5 * 4) << 5) >> 0x10))
    ;
    iVar4 = (int)(short)iVar3 - (int)(short)iVar4;
    iVar3 = iVar4;
    if (iVar4 < 0) {
      iVar3 = -iVar4;
    }
    if (iVar3 < 1) {
      iVar3 = 1;
    }
    if (0x10 < iVar3) {
      iVar3 = 0x10;
    }
    iVar3 = ((int)(iVar3 * 0x100 + (iVar3 * 0x100 >> 0x1f & 0xfU)) >> 4) * speed >> 8;
    if (iVar4 < 0) {
      iVar3 = -iVar3;
    }
    iVar3 = speed + iVar3;
    if (iVar3 < 3) {
      iVar3 = 3;
    }
    *velocity = *velocity + (short)((uint)(*(int *)(sine_table + uVar5 * 4) * iVar3) >> 0x10);
    velocity[2] = velocity[2] + (short)((uint)(*(int *)(cosine_table + uVar5 * 4) * iVar3) >> 0x10);
  }
  return;
}
