#include "../original.h"

// 00436ca0
/* Drop all queued orders and the immediate order of a person */

void clear_person_orders(T_person *person)

{
  int iVar1;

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
  return;
}
