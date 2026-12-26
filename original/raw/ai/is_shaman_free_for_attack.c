#include "../original.h"

// 004f2840
/* True when the Shaman lives, has no task and no attack task includes her */

undefined4 is_shaman_free_for_attack(T_tribe *tribe)

{
  uint *puVar1;
  int iVar2;

  iVar2 = 0;
  if ((tribe->shaman != (T_person *)0x0) && (tribe->shaman->task == 0)) {
    puVar1 = &tribe->tasks[0].flags;
    while ((((*puVar1 & 1) == 0 || (*(byte *)((int)puVar1 + 0x11) != 0x14)) ||
           (*(byte *)((int)puVar1 + 0xf) == 0))) {
      puVar1 = (uint *)((int)puVar1 + 0x52);
      iVar2 = iVar2 + 1;
      if (9 < iVar2) {
        return 1;
      }
    }
    return 0;
  }
  return 0;
}
