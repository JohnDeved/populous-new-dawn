#include "../original.h"

// 004f3560
/* Number of a tribe's people the trigger in the Stone Head's cell counts */

int count_worshippers(T_tribe *tribe,T_object *head)

{
  int iVar1;
  int iVar2;

  iVar2 = 0;
  iVar1 = vault_trigger(head);
  if (iVar1 != 0) {
    iVar2 = (int)*(short *)(iVar1 + 0x86 + tribe->index * 2);
  }
  return iVar2;
}
