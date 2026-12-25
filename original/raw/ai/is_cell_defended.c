#include "../original.h"

// 004f3fa0
/* A defence task runs within 5 cells */

undefined4 is_cell_defended(int param_1,undefined2 param_2)

{
  int iVar1;
  int iVar2;
  byte *pbVar3;

  iVar2 = 0;
  pbVar3 = (byte *)(param_1 + 0x74);
  do {
    if (((*pbVar3 & 1) != 0) && (pbVar3[0x11] == 8)) {
      iVar1 = cell_distance_squared(param_2,*(undefined2 *)(pbVar3 + -0x2e));
      if (iVar1 < 0x1a) {
        return 1;
      }
    }
    pbVar3 = pbVar3 + 0x52;
    iVar2 = iVar2 + 1;
  } while (iVar2 < 10);
  return 0;
}
