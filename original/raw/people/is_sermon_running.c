#include "../original.h"

// 004df140
/* Preacher stands and preaches */

undefined1 is_sermon_running(T_person *person)

{
  byte bVar1;
  undefined1 uVar2;
  uint uVar3;
  T_order *poVar4;

  uVar2 = 0;
  if ((person->state == 10) || (person->state == 0x21)) {
    poVar4 = (T_order *)0x0;
    uVar3 = (uint)person->immediate_order;
    if ((uVar3 != 0) || (uVar3 = (uint)person->orders[person->order_cursor], uVar3 != 0)) {
      poVar4 = game_state.orders + uVar3;
    }
    if (((((poVar4 != (T_order *)0x0) && ((poVar4->flags & 1) == 0)) &&
         ((bVar1 = poVar4->command, bVar1 == 0x11 || ((bVar1 == 0x1f || (bVar1 == 0x20)))))) &&
        (1 < person->substate)) && (person->speed == 0)) {
      uVar2 = 1;
    }
  }
  return uVar2;
}
