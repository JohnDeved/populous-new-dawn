#include "../original.h"

// 0042c130
/* Clear the terrain category byte of every cell, including its Warrior tower bits */

void clear_cell_categories(void)

{
  int iVar1;
  int iVar2;

  iVar1 = 0x8a03e4;
  iVar2 = 0x4000;
  do {
    *(undefined1 *)(iVar1 + 0xc) = 0;
    iVar1 = iVar1 + 0x10;
    iVar2 = iVar2 + -1;
  } while (iVar2 != 0);
  return;
}
