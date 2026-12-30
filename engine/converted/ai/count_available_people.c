#include "../original.h"

// 004f67b0
/* Count available people */

int count_available_people(T_tribe *tribe)

{
  T_person *ppVar1;
  int iVar2;

  iVar2 = 0;
  for (ppVar1 = tribe->people; ppVar1 != (T_person *)0x0; ppVar1 = (T_person *)ppVar1->next_in_list) {
    if ((((*(uint *)&person_state_types[ppVar1->state].flags & 8) != 0) && (ppVar1->task == 0)) &&
       (ppVar1->model != 7)) {
      iVar2 = iVar2 + 1;
    }
  }
  return iVar2;
}
