#include "../original.h"

// 004d4690
/* Look for enemies nearby and react */

void automatic_combat_scanner(T_person *person)

{
  byte bVar1;
  char cVar2;
  int iVar3;
  uint uVar4;
  T_order *poVar5;

  if ((person->counter & person_types[person->model].scan_mask) == 0) {
    person->flags3 = person->flags3 | 0x800;
  }
  if ((person->flags3 & 0x800) != 0) {
    person->flags3 = person->flags3 & 0xfffff7ff;
    iVar3 = engagement_range(person);
    if (((iVar3 != 0) && ((PART(level_flags_2,3,1) & 2) == 0)) &&
       (cVar2 = can_auto_engage(person), cVar2 != '\0')) {
      if ((person->flags4 & 0x800) == 0) {
        bVar1 = person->model;
        if (bVar1 == 4) {
          if ((person->state == 10) || (person->state == 0x21)) {
            poVar5 = (T_order *)0x0;
            uVar4 = (uint)person->immediate_order;
            if ((uVar4 != 0) || (uVar4 = (uint)person->orders[person->order_cursor], uVar4 != 0)) {
              poVar5 = game_state.orders + uVar4;
            }
            if ((((poVar5 != (T_order *)0x0) && ((poVar5->flags & 1) == 0)) &&
                ((bVar1 = poVar5->command, bVar1 == 0x11 || ((bVar1 == 0x1f || (bVar1 == 0x20))))))
               && ((person->assignment & 0x40) != 0)) {
              return;
            }
          }
          start_preacher_response(person);
          return;
        }
        if (bVar1 == 6) {
          cVar2 = firewarrior_loaded(person);
          if (cVar2 != '\0') {
            start_firewarrior_response(person);
            return;
          }
        }
        else {
          if (bVar1 != 7) {
            start_combat_response(person);
            return;
          }
          bVar1 = person->order_state;
          if (((bVar1 == 0x1c) || (bVar1 == 0x13)) || (bVar1 == 4)) {
            start_preacher_response(person);
            return;
          }
        }
      }
      else {
        start_ghost_response((T_object *)person);
      }
    }
  }
  return;
}
