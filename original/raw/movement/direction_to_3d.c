#include "../original.h"

// 004e7f00
/* WARNING: Removing unreachable block (ram,0x004e7f36) */
/* WARNING: Removing unreachable block (ram,0x004e7f40) */
/* Heading and pitch from one point to another */

void direction_to_3d(ushort *param_1,ushort *param_2,short *param_3,short *param_4)

{
  short sVar1;
  short sVar2;
  ushort uVar3;
  uint uVar4;
  uint uVar5;
  uint uVar6;
  uint uVar7;

  sVar1 = param_3[2];
  uVar5 = (uint)(ushort)(*param_4 - *param_3);
  sVar2 = param_4[2];
  uVar6 = (uint)(ushort)(param_4[1] - param_3[1]);
  if (0x7fff < uVar5) {
    uVar5 = uVar5 - 0x10000;
  }
  if (0x7fff < uVar6) {
    uVar6 = uVar6 - 0x10000;
  }
  uVar7 = uVar5;
  if ((int)uVar5 < 0) {
    uVar7 = -uVar5;
  }
  uVar4 = uVar6;
  if ((int)uVar6 < 0) {
    uVar4 = -uVar6;
  }
  if ((int)uVar7 <= (int)uVar4) {
    uVar7 = uVar4;
  }
  uVar3 = calc_angle(uVar5,-uVar6);
  *param_1 = uVar3 & 0x7ff;
  uVar3 = calc_angle(uVar7,((int)sVar2 - (int)sVar1) * -2);
  *param_2 = uVar3 & 0x7ff;
  return;
}
