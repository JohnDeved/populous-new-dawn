#include "../original.h"

// 004f3dc0
/* Whether a cell lies on the tribe's allowed side of the search centre */

undefined4 is_on_build_side(T_tribe *tribe,ushort centre,ushort cell)

{
  undefined4 uVar1;
  int iVar2;
  int iVar3;
  byte local_4;
  byte bStack_3;
  byte local_2;
  byte bStack_1;

  local_2 = (byte)centre;
  local_4 = (byte)cell;
  iVar2 = (uint)local_4 - (uint)local_2;
  if (iVar2 < -0x80) {
    iVar2 = iVar2 + 0x100;
  }
  else if (0x80 < iVar2) {
    iVar2 = iVar2 + -0x100;
  }
  bStack_3 = (byte)(cell >> 8);
  bStack_1 = (byte)(centre >> 8);
  iVar3 = (uint)bStack_3 - (uint)bStack_1;
  if (iVar3 < -0x80) {
    iVar3 = iVar3 + 0x100;
  }
  else if (0x80 < iVar3) {
    iVar3 = iVar3 + -0x100;
  }
  switch(tribe->build_side) {
  case 0:
    return 1;
  case 1:
    uVar1 = 1;
    if (iVar3 < 0) {
      return 0;
    }
    break;
  case 2:
    uVar1 = 1;
    if (0 < iVar3) {
      return 0;
    }
    break;
  case 3:
    uVar1 = 1;
    if (iVar2 < 0) {
      return 0;
    }
    break;
  case 4:
    uVar1 = 1;
    if (0 < iVar2) {
      return 0;
    }
    break;
  case 5:
    uVar1 = 1;
    if (iVar3 < iVar2) {
      return 0;
    }
    break;
  case 6:
    uVar1 = 1;
    if (-iVar2 != iVar3 && iVar2 <= -iVar3) {
      return 0;
    }
    break;
  case 7:
    uVar1 = 1;
    if (-iVar3 < iVar2) {
      return 0;
    }
    break;
  case 8:
    uVar1 = 1;
    if (iVar2 < iVar3) {
      uVar1 = 0;
    }
    break;
  default:
    return 0;
  }
  return uVar1;
}
