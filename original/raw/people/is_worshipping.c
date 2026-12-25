#include "../original.h"

// 004da240
/* True when worship order 27 is past its first step */

undefined1 is_worshipping(T_person *person)

{
  uint uVar1;
  undefined1 uVar2;
  T_order *poVar3;

  uVar2 = 0;
  if ((person->state == 10) || (person->state == 0x21)) {
    poVar3 = (T_order *)0x0;
    uVar1 = (uint)person->immediate_order;
    if ((uVar1 != 0) || (uVar1 = (uint)person->orders[person->order_cursor], uVar1 != 0)) {
      poVar3 = game_state.orders + uVar1;
    }
    if ((((poVar3 != (T_order *)0x0) && ((poVar3->flags & 1) == 0)) && (poVar3->command == 0x1b)) &&
       (person->substate != 0)) {
      uVar2 = 1;
    }
  }
  return uVar2;
}
