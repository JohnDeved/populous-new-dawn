#include "../original.h"

// 0040ba20
/* Test whether a person is attacking this building right now */

undefined4 person_attacks_building(T_person *person,int param_2)

{
  byte bVar1;
  uint uVar2;
  T_order *poVar3;

  if (((*(byte *)(param_2 + 0x9c) & 0x10) != 0) && (person->state == 10)) {
    poVar3 = (T_order *)0x0;
    uVar2 = (uint)person->immediate_order;
    if ((uVar2 != 0) || (uVar2 = (uint)person->orders[person->order_cursor], uVar2 != 0)) {
      poVar3 = game_state.orders + uVar2;
    }
    if ((((poVar3 != (T_order *)0x0) && ((poVar3->flags & 1) == 0)) &&
        ((bVar1 = poVar3->command, bVar1 == 0x1c || ((bVar1 == 0x13 || (bVar1 == 0x15)))))) &&
       ((person->substate == 3 &&
        (((((bVar1 = person->animation_mode, bVar1 == 0x2e || (bVar1 == 0x1f)) || (bVar1 == 0x25))
          || ((bVar1 == 0x35 || (bVar1 == 0x17)))) &&
         (*(ushort *)(param_2 + 0x24) == person->work_target)))))) {
      return 1;
    }
  }
  return 0;
}
