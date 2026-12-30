#include "../original.h"

// 00462730
/* First free task slot, or -1 */

int find_free_task(T_tribe *tribe)

{
  int iVar1;
  uint *puVar2;

  iVar1 = 0;
  puVar2 = &tribe->tasks[0].flags;
  do {
    if ((*puVar2 & 1) == 0) {
      return iVar1;
    }
    puVar2 = (uint *)((int)puVar2 + 0x52);
    iVar1 = iVar1 + 1;
  } while (iVar1 < 10);
  return -1;
}
