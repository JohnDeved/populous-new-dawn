#include "../original.h"

// 00409500
/* Test whether a person waits in the queue of this building */

undefined1 is_queued_at_building(int param_1,T_person *person)

{
  undefined1 uVar1;
  uint uVar2;
  T_order *poVar3;

  uVar1 = 0;
  if ((person->class == 1) && ((person->state == 10 || (person->state == 0xe)))) {
    poVar3 = (T_order *)0x0;
    uVar2 = (uint)person->immediate_order;
    if ((uVar2 != 0) || (uVar2 = (uint)person->orders[person->order_cursor], uVar2 != 0)) {
      poVar3 = game_state.orders + uVar2;
    }
    if ((((poVar3 != (T_order *)0x0) && ((poVar3->flags & 1) == 0)) && (poVar3->command == 8)) &&
       ((poVar3->a == *(ushort *)(param_1 + 0x24) && (person->substate == 3)))) {
      uVar1 = 1;
    }
  }
  return uVar1;
}
