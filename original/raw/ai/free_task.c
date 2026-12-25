#include "../original.h"

// 00462770
/* Mark a task slot as free */

uint32_t free_task(int param_1)

{
  uint uVar1;

  uVar1 = *(uint *)(param_1 + 0x3e);
  *(uint *)(param_1 + 0x3e) = uVar1 & 0xfffffffe;
  *(uint *)(param_1 + 0x3e) = uVar1 & 0xfffffffc;
  return;
}
