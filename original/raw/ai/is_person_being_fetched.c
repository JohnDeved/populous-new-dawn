#include "../original.h"

// 004f7920
/* Whether a running fetch task already goes for this person */

undefined4 is_person_being_fetched(T_tribe *tribe,T_person *person)

{
  uint *puVar1;
  int iVar2;

  iVar2 = 0;
  puVar1 = &tribe->tasks[0].flags;
  while ((((*puVar1 & 1) == 0 || (*(byte *)((int)puVar1 + 0x11) != 0x11)) ||
         ((uint)person->id != puVar1[-3]))) {
    puVar1 = (uint *)((int)puVar1 + 0x52);
    iVar2 = iVar2 + 1;
    if (9 < iVar2) {
      return 0;
    }
  }
  return 1;
}
