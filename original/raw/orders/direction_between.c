#include "../original.h"

// 004324c0
/* WARNING: Removing unreachable block (ram,0x004324e3) */
/* WARNING: Removing unreachable block (ram,0x004324ed) */
/* Angle from one point to another, wrapped around the world */

uint direction_between(short *param_1,short *param_2)

{
  uint uVar1;
  uint uVar2;

  uVar2 = (uint)(ushort)(*param_2 - *param_1);
  uVar1 = (uint)(ushort)(param_2[1] - param_1[1]);
  if (0x7fff < uVar2) {
    uVar2 = uVar2 - 0x10000;
  }
  if (0x7fff < uVar1) {
    uVar1 = uVar1 - 0x10000;
  }
  uVar2 = calc_angle(uVar2,-uVar1);
  return uVar2 & 0xffff07ff;
}
