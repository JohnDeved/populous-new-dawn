#include "../original.h"

// 004ef100
/* Shared entry of states 2 and 27. Deletes a ghost */

uint32_t init_deadly_water_state(int param_1)

{
  uint uVar1;

  if ((*(uint *)(param_1 + 0x10) & 0x800) != 0) {
    delete_object(param_1);
    return;
  }
  uVar1 = *(uint *)(param_1 + 0xc);
  *(uint *)(param_1 + 0x10) = *(uint *)(param_1 + 0x10) | 0x80;
  *(undefined2 *)(param_1 + 0x5f) = 0;
  *(uint *)(param_1 + 0xc) = uVar1 | 2;
  *(uint *)(param_1 + 0xc) = uVar1 | 0x10002;
  return;
}
