#include "../original.h"

// 00435c10
/* Copy the selected bit (7) of all people of a tribe to bit 0 */

void remember_selection(T_tribe *tribe)

{
  T_person *ppVar1;
  byte bVar2;

  for (ppVar1 = tribe->people; ppVar1 != (T_person *)0x0; ppVar1 = (T_person *)ppVar1->next_in_list) {
    bVar2 = ppVar1->selection_flags;
    if ((bVar2 & 0x80) == 0) {
      bVar2 = bVar2 & 0xfe;
    }
    else {
      bVar2 = bVar2 | 1;
    }
    ppVar1->selection_flags = bVar2;
  }
  return;
}
