#include "../original.h"

// 004f1500
/* Set the flags of an object that hangs on another one; no link yet */

void init_object_link(int param_1,undefined2 *param_2)

{
  uint uVar1;

  uVar1 = *(uint *)(param_1 + 0x14);
  *(uint *)(param_1 + 0x14) = uVar1 | 0x200000;
  *(uint *)(param_1 + 0x14) = uVar1 | 0x204000;
  *(uint *)(param_1 + 0xc) = *(uint *)(param_1 + 0xc) | 0x2000000;
  *param_2 = 0;
  *(uint *)(param_1 + 0xc) = *(uint *)(param_1 + 0xc) | 0x100000;
  return;
}
