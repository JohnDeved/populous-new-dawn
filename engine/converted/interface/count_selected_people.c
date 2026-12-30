#include "../original.h"

// 00418d70
/* Count selected people of a tribe */

int count_selected_people(T_tribe *tribe)

{
  T_person *ppVar1;
  int iVar2;

  iVar2 = 0;
  for (ppVar1 = tribe->people; ppVar1 != (T_person *)0x0; ppVar1 = (T_person *)ppVar1->next_in_list) {
    if ((ppVar1->selection_flags & 0x80) != 0) {
      iVar2 = iVar2 + 1;
    }
  }
  return iVar2;
}
