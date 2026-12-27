#include "../original.h"

// 00450520
/* Distance between two positions including height, across the wrapped map edges */

int calc_distance_3d(T_position *a,T_position *b)

{
  int iVar1;
  int iVar2;
  int iVar3;
  int iVar4;
  int iVar5;

  iVar3 = (int)(short)b->x - (int)(short)a->x;
  iVar4 = (int)b->height - (int)a->height;
  iVar5 = (int)(short)b->y - (int)(short)a->y;
  iVar1 = iVar3;
  if (iVar3 < 0) {
    iVar1 = -iVar3;
  }
  iVar2 = iVar5;
  if (iVar5 < 0) {
    iVar2 = -iVar5;
  }
  if (0x8000 < iVar1) {
    iVar3 = 0x10000 - iVar1;
  }
  if (0x8000 < iVar2) {
    iVar5 = 0x10000 - iVar2;
  }
  iVar1 = isqrt(iVar5 * iVar5 + iVar4 * iVar4 + iVar3 * iVar3);
  return iVar1;
}
