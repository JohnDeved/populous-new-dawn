#include "../original.h"

// 004f5020
/* Invisibility or Shield in an attack's spell list */

undefined1 next_protection_spell(int param_1)

{
  int iVar1;

  iVar1 = 0;
  while ((*(char *)(param_1 + iVar1) != '\x06' && (*(char *)(param_1 + iVar1) != '\x13'))) {
    iVar1 = iVar1 + 1;
    if (2 < iVar1) {
      return 0;
    }
  }
  return *(undefined1 *)(param_1 + iVar1);
}
