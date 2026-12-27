#include "../original.h"

// 004f76e0
/* Test that no active fetch task of a tribe is after this vehicle */

undefined4 vehicle_not_being_fetched(int param_1,int param_2)

{
  byte *pbVar1;
  int iVar2;

  iVar2 = 0;
  pbVar1 = (byte *)(param_1 + 0x74);
  while ((((*pbVar1 & 1) == 0 || (pbVar1[0x11] != 0x12)) ||
         ((uint)*(ushort *)(param_2 + 0x24) != *(uint *)(pbVar1 + -0xc)))) {
    pbVar1 = pbVar1 + 0x52;
    iVar2 = iVar2 + 1;
    if (9 < iVar2) {
      return 1;
    }
  }
  return 0;
}
