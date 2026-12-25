#include "../original.h"

// 004e6c80
/* Turn an angle toward another by at most a given step */

ushort turn_angle_toward(short angle,short wanted,short step)

{
  short sVar1;
  int iVar2;
  int iVar3;
  int iVar4;

  iVar4 = (int)wanted - (int)angle;
  iVar2 = iVar4;
  if (iVar4 < 0) {
    iVar2 = -iVar4;
  }
  if (0x400 < iVar2) {
    iVar2 = 0x800 - iVar2;
  }
  sVar1 = 0;
  if (iVar4 != 0) {
    iVar3 = iVar4;
    if (iVar4 < 0) {
      iVar3 = -iVar4;
    }
    if (0x400 < iVar3) {
      if (iVar4 < 0) {
        iVar4 = iVar4 + 0x800;
      }
      else {
        iVar4 = iVar4 + -0x800;
      }
    }
    sVar1 = 1;
    if (iVar4 < 0) {
      sVar1 = -1;
    }
  }
  if ((int)step < (int)(short)iVar2) {
    return (int)sVar1 * (int)step + (int)angle & 0x7ff;
  }
  return (int)wanted;
}
