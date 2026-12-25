#include "../original.h"

// 004e9650
/* Slow a horizontal velocity down */

void apply_friction(short *param_1,int param_2)

{
  short sVar1;
  short sVar2;
  short sVar3;
  int iVar4;
  int iVar5;
  int iVar6;

  sVar2 = *param_1;
  iVar5 = (int)sVar2;
  sVar1 = param_1[2];
  iVar6 = (int)sVar1;
  iVar4 = iVar5;
  if (iVar5 < 0) {
    iVar4 = -iVar5;
  }
  sVar3 = (short)param_2;
  if (iVar4 < param_2) {
    sVar2 = 0;
  }
  else if (iVar5 < 1) {
    sVar2 = sVar2 + sVar3;
  }
  else {
    sVar2 = sVar2 - sVar3;
  }
  *param_1 = sVar2;
  iVar4 = iVar6;
  if (iVar6 < 0) {
    iVar4 = -iVar6;
  }
  if (param_2 <= iVar4) {
    if (0 < iVar6) {
      param_1[2] = sVar1 - sVar3;
      return;
    }
    param_1[2] = sVar1 + sVar3;
    return;
  }
  param_1[2] = 0;
  return;
}
