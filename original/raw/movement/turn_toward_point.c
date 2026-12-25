#include "../original.h"

// 004e6bc0
/* WARNING: Removing unreachable block (ram,0x004e6be3) */
/* WARNING: Removing unreachable block (ram,0x004e6bed) */
/* Turn an angle toward a point by at most a given step */

ushort turn_toward_point(short *param_1,short *param_2,short param_3,short param_4)

{
  ushort uVar1;
  uint uVar2;
  int iVar3;
  int iVar4;
  int iVar5;
  uint uVar6;

  uVar6 = (uint)(ushort)(*param_2 - *param_1);
  uVar2 = (uint)(ushort)(param_2[1] - param_1[1]);
  if (0x7fff < uVar6) {
    uVar6 = uVar6 - 0x10000;
  }
  if (0x7fff < uVar2) {
    uVar2 = uVar2 - 0x10000;
  }
  uVar1 = calc_angle(uVar6,-uVar2);
  iVar4 = (uVar1 & 0x7ff) - (int)param_3;
  iVar5 = iVar4;
  if (iVar4 < 0) {
    iVar5 = -iVar4;
  }
  if (0x400 < iVar5) {
    iVar4 = -0x800;
    if (0x800 - iVar5 < 0) {
      iVar4 = 0x800;
    }
    iVar4 = (0x800 - iVar5) + iVar4;
  }
  if (iVar4 < 1) {
    iVar3 = -1;
    if (-1 < iVar4) {
      iVar3 = 0;
    }
  }
  else {
    iVar3 = 1;
  }
  if (param_4 < iVar5) {
    iVar5 = (int)param_4;
  }
  return iVar3 * iVar5 + (int)param_3 & 0x7ff;
}
