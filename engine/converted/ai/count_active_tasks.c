#include "../original.h"

// 00462750
/* Number of active tasks. Task clocks add it at each visit */

int count_active_tasks(T_tribe *tribe)

{
  int iVar1;
  int iVar2;
  uint *puVar3;

  iVar1 = 0;
  puVar3 = &tribe->tasks[0].flags;
  iVar2 = 10;
  do {
    if ((*puVar3 & 1) != 0) {
      iVar1 = iVar1 + 1;
    }
    puVar3 = (uint *)((int)puVar3 + 0x52);
    iVar2 = iVar2 + -1;
  } while (iVar2 != 0);
  return iVar1;
}
