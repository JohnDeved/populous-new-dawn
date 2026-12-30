#include "../original.h"

// 004d44e0
/* Test whether a person may start fighting by himself */

undefined1 can_auto_engage(T_person *person)

{
  bool bVar1;
  bool bVar2;
  uint uVar3;
  int iVar4;
  T_order *poVar5;
  byte bVar6;
  byte local_4;
  undefined1 local_2;

  poVar5 = (T_order *)0x0;
  local_2 = 0;
  bVar6 = 0;
  local_4 = 0;
  if ((person->vehicle == 0) || (person->model == 6)) {
    if ((person->state == 10) || (person->state == 0x21)) {
      bVar1 = true;
    }
    else {
      bVar1 = false;
    }
    if (bVar1) {
      poVar5 = (T_order *)0x0;
      uVar3 = (uint)person->immediate_order;
      if ((uVar3 != 0) || (uVar3 = (uint)person->orders[person->order_cursor], uVar3 != 0)) {
        poVar5 = game_state.orders + uVar3;
      }
      if ((poVar5 != (T_order *)0x0) && ((poVar5->flags & 1) == 0)) {
        local_4 = poVar5->flags & 0x40;
        bVar6 = poVar5->command;
      }
    }
    if ((((((person->flags4 & 0x1000) == 0) || ((bVar1 && (bVar6 == 0x1c)))) &&
         ((person->assignment & 4) == 0)) && ((person_state_types[person->state].flags & 0x40) == 0)
        ) && (((!bVar1 || ((bVar6 != 0x13 && (bVar6 != 0x15)))) ||
              ((person->substate != 1 &&
               ((person->substate != 3 ||
                ((person->animation_mode != 0x2e && (person->animation_mode != 0x35)))))))))) {
      bVar2 = false;
      if ((!bVar1) ||
         (((bVar6 != 0x1b || (person->substate == 0)) ||
          ((iVar4 = vault_trigger(object_by_id[poVar5->a]), iVar4 != 0 &&
           (1 < *(byte *)((int)&person->life + 1))))))) {
        bVar2 = true;
      }
      if ((bVar2) &&
         ((((!bVar1 || ((bVar6 != 0x15 && (bVar6 != 0xb)))) && ((person->flags4 & 0x400) == 0)) &&
          ((person->flags2 & 0x80000) == 0)))) {
        if (bVar1) {
          if (bVar6 == 0x1e) {
            return 1;
          }
          if ((local_4 != 0) && ((person_types[person->model].flags & 0x800) != 0)) {
            return 0;
          }
        }
        local_2 = 1;
      }
    }
  }
  return local_2;
}
