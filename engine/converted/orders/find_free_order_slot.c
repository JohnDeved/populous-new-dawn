#include "../original.h"

// 00436be0
/* Find the first empty queue slot from the cursor on, -1 if all are full */

undefined1 find_free_order_slot(T_person *person)

{
  int iVar1;
  uint uVar2;

  iVar1 = 0;
  uVar2 = (uint)person->order_cursor;
  while( true ) {
    if (7 < (int)uVar2) {
      uVar2 = 0;
    }
    if (person->orders[uVar2] == 0) break;
    iVar1 = iVar1 + 1;
    uVar2 = uVar2 + 1;
    if (7 < iVar1) {
      return 0xff;
    }
  }
  return (char)uVar2;
}
