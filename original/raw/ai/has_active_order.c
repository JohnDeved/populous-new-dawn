#include "../original.h"

// 004f62c0
/* Person is in state 10 or 33 and his current, not cancelled order is the given command */

undefined4 has_active_order(T_person *person,uint param_2)

{
  uint uVar1;
  T_order *poVar2;

  if ((person->state == 10) || (person->state == 0x21)) {
    poVar2 = (T_order *)0x0;
    uVar1 = (uint)person->immediate_order;
    if ((uVar1 != 0) || (uVar1 = (uint)person->orders[person->order_cursor], uVar1 != 0)) {
      poVar2 = game_state.orders + uVar1;
    }
    if (((poVar2 != (T_order *)0x0) && ((poVar2->flags & 1) == 0)) && (poVar2->command == param_2)) {
      return 1;
    }
  }
  return 0;
}
