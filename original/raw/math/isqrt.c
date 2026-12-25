#include "../original.h"

// 00586000
/* Integer square root, rounded down, by Newton steps from a table value */

undefined8 __attribute__((fastcall)) isqrt(undefined4 param_1,undefined4 param_2,uint param_3)

{
  int iVar1;
  uint uVar2;

  if (param_3 == 0) {
    uVar2 = 0;
  }
  else {
    iVar1 = 0x1f;
    if (param_3 != 0) {
      for (; param_3 >> iVar1 == 0; iVar1 = iVar1 + -1) {
      }
    }
    for (uVar2 = (uint)*(ushort *)(&DAT_00586034 + iVar1 * 2); (int)(param_3 / uVar2) < (int)uVar2;
        uVar2 = uVar2 + param_3 / uVar2 >> 1) {
    }
  }
  return CONCAT44(param_2,uVar2);
}
