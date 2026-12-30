#include "../original.h"

// 004366b0
/* Move to the next order in the queue */

char advance_person_order(T_person *person)

{
  char cVar1;
  uint uVar2;
  byte bVar3;
  int iVar4;
  int iVar5;
  char local_5;
  int local_4;

  local_5 = '\0';
  if ((order_types[person->order_state].flags & 0x8000) == 0) {
    local_4 = 0;
    iVar4 = person->order_cursor + 1;
    do {
      if (7 < iVar4) {
        iVar4 = 0;
      }
      if (person->orders[iVar4] != 0) {
        if ((game_state.orders[person->orders[iVar4]].flags & 1) == 0) {
          local_5 = '\x01';
          break;
        }
        remove_person_order(person,(char)iVar4);
      }
      iVar4 = iVar4 + 1;
      local_4 = local_4 + 1;
    } while (local_4 < 8);
    bVar3 = (byte)iVar4;
    if (local_5 == '\0') {
      cVar1 = resume_saved_vehicle(person);
      if (cVar1 != '\0') {
        local_5 = '\x01';
        bVar3 = 0;
      }
      if (local_5 != '\0') goto LAB_0043676b;
      cVar1 = resume_saved_hut(person);
      if (cVar1 != '\0') {
        local_5 = '\x01';
        bVar3 = 0;
      }
    }
    if (local_5 != '\0') {
LAB_0043676b:
      person->order_cursor = bVar3;
      convert_queued_sermon(person);
      configure_person_order(person);
      start_walking(person);
      return local_5;
    }
  }
  else {
    iVar5 = 0;
    iVar4 = person->order_cursor + 1;
    do {
      if (7 < iVar4) {
        iVar4 = 0;
      }
      uVar2 = (uint)person->orders[iVar4];
      if (uVar2 != 0) {
        if ((game_state.orders[uVar2].flags & 1) == 0) {
          if (person->order_state == game_state.orders[uVar2].command) {
            local_5 = '\x01';
            break;
          }
        }
        else {
          remove_person_order(person,(char)iVar4);
        }
      }
      iVar5 = iVar5 + 1;
      iVar4 = iVar4 + 1;
    } while (iVar5 < 8);
    if (local_5 != '\0') {
      person->order_cursor = (byte)iVar4;
      configure_person_order(person);
      start_walking(person);
      return local_5;
    }
    iVar4 = 0;
    person->order_cursor = 0;
    do {
      if (person->orders[iVar4] != 0) {
        remove_person_order(person,(char)iVar4);
      }
      iVar4 = iVar4 + 1;
    } while (iVar4 < 8);
    if (person->immediate_order != 0) {
      remove_person_order(person,-1);
    }
    person->flags2 = person->flags2 & 0xf7ffffff;
    person->flags4 = person->flags4 & 0xfffffdff;
  }
  return local_5;
}
