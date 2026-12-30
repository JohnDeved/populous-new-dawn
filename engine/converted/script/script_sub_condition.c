#include "../original.h"

// 0048f060
/* One operand of AND or OR */

undefined4 script_sub_condition(undefined4 param_1,int param_2)

{
  short sVar1;
  undefined4 uVar2;
  int iVar3;
  int iVar4;

  uVar2 = 0;
  sVar1 = **(short **)(param_2 + 0x3104);
  switch(sVar1) {
  case 0x3f4:
  case 0x3f5:
  case 0x3f6:
  case 0x3f7:
  case 0x3f8:
  case 0x3f9:
    uVar2 = script_compare(param_1,param_2);
    return uVar2;
  case 0x3fc:
  case 0x3fd:
    *(short **)(param_2 + 0x3104) = *(short **)(param_2 + 0x3104) + 1;
    iVar3 = script_sub_condition(param_1,param_2);
    iVar4 = script_sub_condition(param_1,param_2);
    if (sVar1 == 0x3fc) {
      if ((iVar3 != 0) && (iVar4 != 0)) {
        return 1;
      }
      return 0;
    }
    if (sVar1 != 0x3fd) {
      return 0;
    }
    if ((iVar3 == 0) && (iVar4 == 0)) {
      return 0;
    }
    uVar2 = 1;
  }
  return uVar2;
}
