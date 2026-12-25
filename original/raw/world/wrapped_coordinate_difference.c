#include "../original.h"

// 00401000
/* Signed shortest difference between two 16-bit map coordinates */

uint wrapped_coordinate_difference(uint param_1,uint param_2)

{
  uint uVar1;
  uint uVar2;

  uVar1 = (param_1 & 0xffff) - (param_2 & 0xffff);
  uVar2 = uVar1;
  if ((int)uVar1 < 0) {
    uVar2 = -uVar1;
  }
  if ((uVar2 & 0x8000) != 0) {
    if (0 < (int)uVar1) {
      return uVar2 - 0x10000;
    }
    uVar1 = 0x10000 - uVar2;
  }
  return uVar1;
}
