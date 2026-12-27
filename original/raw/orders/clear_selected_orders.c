#include "../original.h"

// 00435c40
/* Drop all orders of the tribe's selected people */

void clear_selected_orders(T_tribe *tribe)

{
  T_person *person;
  int iVar1;

  for (person = tribe->people; person != (T_person *)0x0; person = (T_person *)person->next_in_list) {
    if ((person->selection_flags & 0x80) != 0) {
      iVar1 = 0;
      person->order_cursor = 0;
      do {
        if (person->orders[iVar1] != 0) {
          remove_person_order(person,(char)iVar1);
        }
        iVar1 = iVar1 + 1;
      } while (iVar1 < 8);
      if (person->immediate_order != 0) {
        remove_person_order(person,-1);
      }
      person->flags2 = person->flags2 & 0xf7ffffff;
      person->flags4 = person->flags4 & 0xfffffdff;
    }
  }
  return;
}
