#include "../original.h"

// 00499f40
/* Sort of a hint: tab or fixed tooltip, whether it is remembered, whether it expires */

undefined4
hint_kind(int param_1,undefined1 *param_2,undefined1 *param_3,undefined1 *param_4,
         undefined2 *param_5)

{
  undefined4 uVar1;
  undefined1 uVar2;
  undefined1 uVar3;
  undefined1 uVar4;
  undefined2 uVar5;

  uVar1 = 0;
  uVar2 = 0;
  uVar5 = 0;
  uVar4 = 1;
  uVar3 = 1;
  if (param_1 < 0x10001) {
    if ((param_1 != 0x10000) && (param_1 != 0x8000)) goto LAB_0049a040;
  }
  else if (param_1 < 0x40001) {
    if ((param_1 != 0x40000) && (param_1 != 0x20000)) goto LAB_0049a040;
  }
  else if (param_1 < 0x100001) {
    if ((param_1 != 0x100000) && (param_1 != 0x80000)) goto LAB_0049a040;
  }
  else if (param_1 != 0x200000) {
    if (param_1 == 0x4000000) {
      uVar5 = 0xff;
      uVar3 = 0;
      goto LAB_0049a040;
    }
    if (param_1 != 0x8000000) goto LAB_0049a040;
  }
  uVar1 = 1;
  if (param_1 < 0x10001) {
    if (param_1 == 0x10000) {
      uVar2 = 3;
      uVar4 = 0;
    }
    else if (param_1 == 0x8000) {
      uVar2 = 4;
      uVar4 = 0;
    }
  }
  else if (param_1 < 0x40001) {
    if (param_1 == 0x40000) {
      uVar2 = 6;
      uVar4 = 0;
    }
    else if (param_1 == 0x20000) {
      uVar2 = 5;
      uVar4 = 0;
    }
  }
  else if (param_1 < 0x100001) {
    if (param_1 == 0x100000) {
      uVar2 = 7;
      uVar4 = 0;
    }
    else if (param_1 == 0x80000) {
      uVar2 = 8;
      uVar4 = 0;
    }
  }
  else if (param_1 == 0x200000) {
    uVar2 = 9;
    uVar4 = 0;
  }
  else if (param_1 == 0x8000000) {
    uVar2 = 10;
    uVar4 = 0;
  }
LAB_0049a040:
  *param_2 = uVar2;
  *param_3 = uVar4;
  *param_4 = uVar3;
  *param_5 = uVar5;
  return uVar1;
}
