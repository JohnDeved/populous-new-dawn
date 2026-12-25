#include "../original.h"

// 004df0e0
/* Test whether a person's current order is a sermon order (17, 31 or 32). */

uint has_sermon_order(T_person *person)

{
  byte bVar1;
  undefined4 in_EAX;
  uint uVar2;
  uint uVar3;
  undefined3 uVar4;
  T_order *poVar5;

  bVar1 = person->state;
  uVar2 = CONCAT31((int3)((uint)in_EAX >> 8),bVar1);
  if ((bVar1 == 10) || (bVar1 == 0x21)) {
    poVar5 = (T_order *)0x0;
    uVar3 = (uint)person->immediate_order;
    if ((uVar3 != 0) || (uVar3 = (uint)person->orders[person->order_cursor], uVar2 = 0, uVar3 != 0))
    {
      uVar2 = uVar3 * 5;
      poVar5 = game_state.orders + uVar3;
    }
    if ((poVar5 != (T_order *)0x0) && ((poVar5->flags & 1) == 0)) {
      bVar1 = poVar5->command;
      uVar4 = (undefined3)(uVar2 >> 8);
      uVar2 = CONCAT31(uVar4,bVar1);
      if ((bVar1 == 0x11) || ((bVar1 == 0x1f || (bVar1 == 0x20)))) {
        return CONCAT31(uVar4,1);
      }
    }
  }
  return uVar2 & 0xffffff00;
}
