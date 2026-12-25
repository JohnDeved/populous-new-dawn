#include "../original.h"

// 004f7960
/* First person whose route is blocked and whom no fetch task goes for */

T_person * find_blocked_person(T_tribe *tribe)

{
  T_person *ppVar1;
  int iVar2;
  uint *puVar3;

  ppVar1 = tribe->people;
  do {
    if (ppVar1 == (T_person *)0x0) {
      return (T_person *)0x0;
    }
    if ((ppVar1->state == 0x21) &&
       ((ppVar1->substate == 3 || ((ppVar1->substate == 2 && (4 < ppVar1->animation_mode)))))) {
      iVar2 = 0;
      puVar3 = &tribe->tasks[0].flags;
      while ((((*puVar3 & 1) == 0 || (*(byte *)((int)puVar3 + 0x11) != 0x11)) ||
             ((uint)ppVar1->id != puVar3[-3]))) {
        puVar3 = (uint *)((int)puVar3 + 0x52);
        iVar2 = iVar2 + 1;
        if (9 < iVar2) {
          return ppVar1;
        }
      }
    }
    ppVar1 = (T_person *)ppVar1->next_in_list;
  } while( true );
}
