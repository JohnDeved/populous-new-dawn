#include "../original.h"

// 004f21f0
/* People in state 23 */

int count_people_being_converted(T_tribe *tribe)

{
  T_person *ppVar1;
  int iVar2;

  iVar2 = 0;
  for (ppVar1 = tribe->people; ppVar1 != (T_person *)0x0; ppVar1 = (T_person *)ppVar1->next_in_list) {
    if (ppVar1->state == 0x17) {
      iVar2 = iVar2 + 1;
    }
  }
  return iVar2;
}
