#include "../original.h"

// 004f4ff0
/* Clear one of an attack's 3 spells */

void remove_attack_spell(int param_1,uint param_2)

{
  int iVar1;

  iVar1 = 0;
  do {
    if (*(byte *)(param_1 + iVar1) == param_2) {
      *(undefined1 *)(param_1 + iVar1) = 0;
      return;
    }
    iVar1 = iVar1 + 1;
  } while (iVar1 < 3);
  return;
}
