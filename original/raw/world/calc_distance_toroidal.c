#include "../original.h"

// 004503f0
/* Distance between two map positions across the wrapped edges */

int calc_distance_toroidal(short *a,short *b)

{
  int iVar1;
  int iVar2;
  int iVar3;
  int iVar4;

  iVar4 = (int)*b - (int)*a;
  iVar3 = (int)b[1] - (int)a[1];
  iVar1 = iVar4;
  if (iVar4 < 0) {
    iVar1 = -iVar4;
  }
  iVar2 = iVar3;
  if (iVar3 < 0) {
    iVar2 = -iVar3;
  }
  if (0x8000 < iVar1) {
    iVar4 = 0x10000 - iVar1;
  }
  if (0x8000 < iVar2) {
    iVar3 = 0x10000 - iVar2;
  }
  iVar1 = isqrt(iVar4 * iVar4 + iVar3 * iVar3);
  return iVar1;
}
