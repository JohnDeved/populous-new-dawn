#include "../original.h"

// 004e7980
/* Limit push velocity */

void limit_push_velocity(int param_1,short *param_2)

{
  short sVar1;
  short sVar2;
  int iVar3;

  sVar1 = movement_types[*(byte *)(param_1 + 0x30)].x1;
  iVar3 = (int)sVar1;
  sVar2 = movement_types[*(byte *)(param_1 + 0x30)].y1;
  if ((int)*param_2 < -iVar3) {
    *param_2 = -sVar1;
  }
  if (iVar3 < *param_2) {
    *param_2 = sVar1;
  }
  if ((int)param_2[2] < -iVar3) {
    param_2[2] = -sVar1;
  }
  if (iVar3 < param_2[2]) {
    param_2[2] = sVar1;
  }
  if ((int)param_2[1] < -(int)sVar2) {
    param_2[1] = -sVar2;
  }
  if ((int)sVar2 < (int)param_2[1]) {
    param_2[1] = sVar2;
  }
  return;
}
