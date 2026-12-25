#include "../original.h"

// 004f1590
/* Undo init_object_link */

void detach_linked_object(int param_1,undefined2 *param_2)

{
  uint uVar1;
  uint uVar2;

  uVar1 = *(uint *)(param_1 + 0xc);
  uVar2 = *(uint *)(param_1 + 0x14);
  *(uint *)(param_1 + 0xc) = uVar1 & 0xffefffff;
  *(uint *)(param_1 + 0x14) = uVar2 & 0xffffbfff;
  *(uint *)(param_1 + 0x14) = uVar2 & 0xffdfbfff;
  *(uint *)(param_1 + 0xc) = uVar1 & 0xfdefffff;
  *param_2 = 0;
  *(undefined2 *)(param_1 + 0x1c) = 0;
  return;
}
