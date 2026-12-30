#include "../original.h"

// 004f3350
/* Count people of a tribe whose current order is to guard the Shaman (30) */

int count_shaman_guards(T_tribe *tribe)

{
  T_person *ppVar1;
  int iVar2;
  uint uVar3;
  T_order *poVar4;

  iVar2 = 0;
  for (ppVar1 = tribe->people; ppVar1 != (T_person *)0x0; ppVar1 = (T_person *)ppVar1->next_in_list) {
    if ((ppVar1->state == 10) || (ppVar1->state == 0x21)) {
      poVar4 = (T_order *)0x0;
      uVar3 = (uint)ppVar1->immediate_order;
      if ((uVar3 != 0) || (uVar3 = (uint)ppVar1->orders[ppVar1->order_cursor], uVar3 != 0)) {
        poVar4 = game_state.orders + uVar3;
      }
      if (((poVar4 != (T_order *)0x0) && ((poVar4->flags & 1) == 0)) && (poVar4->command == 0x1e)) {
        iVar2 = iVar2 + 1;
      }
    }
  }
  return iVar2;
}
