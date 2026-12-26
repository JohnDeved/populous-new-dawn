#include "../original.h"

// 00450450
/* Squared distance between two map positions across the wrapped edges */

int calc_squared_distance_toroidal(T_position *param_1,T_position *param_2)

{
  int iVar1;
  int iVar2;
  int iVar3;
  int iVar4;

  iVar4 = (int)(short)param_2->x - (int)(short)param_1->x;
  iVar3 = (int)(short)param_2->y - (int)(short)param_1->y;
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
  return iVar4 * iVar4 + iVar3 * iVar3;
}
