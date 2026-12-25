#include "../original.h"

// 004e9ba0
/* Sign of the shortest turn from second to first heading: -1, 0 or 1 */

ushort turn_direction(short to,short from)

{
  uint in_EAX;
  uint uVar1;
  int iVar2;
  undefined2 uVar3;
  int iVar4;

  uVar1 = in_EAX & 0xffff0000;
  iVar4 = (int)to - (int)from;
  if (iVar4 != 0) {
    iVar2 = iVar4;
    if ((int)to < (int)from) {
      iVar2 = -iVar4;
    }
    if (0x400 < iVar2) {
      if (iVar4 < 0) {
        iVar4 = iVar4 + 0x800;
      }
      else {
        iVar4 = iVar4 + -0x800;
      }
    }
    uVar3 = (undefined2)((uint)iVar2 >> 0x10);
    uVar1 = CONCAT22(uVar3,1);
    if (iVar4 < 0) {
      uVar1 = CONCAT22(uVar3,0xffff);
    }
  }
  return uVar1;
}
