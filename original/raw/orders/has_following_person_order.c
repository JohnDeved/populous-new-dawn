#include "../original.h"

// 0043b120
/* Test whether a valid order waits in the slots after the cursor */

undefined1 has_following_person_order(T_person *person)

{
  uint uVar1;
  int iVar2;
  ushort *puVar3;

  iVar2 = 0;
  uVar1 = (uint)person->order_cursor;
  puVar3 = person->orders + uVar1 + 1;
  while( true ) {
    uVar1 = uVar1 + 1;
    if (7 < (int)uVar1) {
      return 0;
    }
    if ((*puVar3 != 0) && ((game_state.orders[*puVar3].flags & 1) == 0)) break;
    iVar2 = iVar2 + 1;
    puVar3 = puVar3 + 1;
    if (7 < iVar2) {
      return 0;
    }
  }
  return 1;
}
