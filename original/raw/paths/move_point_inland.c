#include "../original.h"

// 004ec630
/* Move a coast point along the coast direction */

void move_point_inland(short *param_1,short param_2)

{
  ushort uVar1;
  int iVar2;

  uVar1 = shore_direction(param_1);
  if (param_2 != 0) {
    iVar2 = (uint)(ushort)((uVar1 & 7) << 8) * 4;
    *param_1 = *param_1 + (short)((uint)(*(int *)(maybe_sin + iVar2) * (int)param_2) >> 0x10);
    param_1[1] = param_1[1] + (short)((uint)(*(int *)(maybe_cos + iVar2) * (int)param_2) >> 0x10);
  }
  return;
}
