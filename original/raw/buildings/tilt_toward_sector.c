#include "../original.h"

// 00503e60
/* Tilt a sinking object one step toward one of eight directions, up to a limit. */

void tilt_toward_sector(ushort direction,ushort *tilt,ushort *roll)

{
  short sVar1;
  ushort uVar2;
  ushort uVar3;
  short local_4;

  sVar1 = local_4;
  switch(direction >> 8) {
  case 0:
    local_4 = 2;
    sVar1 = 0;
    break;
  case 1:
    local_4 = 1;
    sVar1 = -1;
    break;
  case 2:
    local_4 = 0;
    sVar1 = -2;
    break;
  case 3:
    local_4 = -1;
    sVar1 = -1;
    break;
  case 4:
    local_4 = -2;
    sVar1 = 0;
    break;
  case 5:
    local_4 = -1;
    sVar1 = 1;
    break;
  case 6:
    local_4 = 0;
    sVar1 = 2;
    break;
  case 7:
    local_4 = 1;
    sVar1 = 1;
  }
  uVar2 = *tilt + local_4 * 8 & 0x7ff;
  uVar3 = *roll + sVar1 * 8 & 0x7ff;
  if (uVar2 < 0x401) {
    if (0x271 < uVar2) {
      uVar2 = 0x271;
    }
  }
  else if (uVar2 < 0x58e) {
    uVar2 = 0x58e;
  }
  if (uVar3 < 0x401) {
    if (0x271 < uVar3) {
      uVar3 = 0x271;
    }
  }
  else if (uVar3 < 0x58e) {
    uVar3 = 0x58e;
  }
  *tilt = uVar2;
  *roll = uVar3;
  return;
}
