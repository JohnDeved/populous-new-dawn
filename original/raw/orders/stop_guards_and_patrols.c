#include "../original.h"

// 0043d6e0
/* Skip guard and patrol orders of a tribe's people who have another order waiting */

int stop_guards_and_patrols(char tribe_index)

{
  byte bVar1;
  T_person *person;
  bool bVar2;
  uint uVar3;
  uint uVar4;
  ushort *puVar5;
  int iVar6;
  int iVar7;
  int iVar8;
  uint local_4;

  iVar8 = 0;
  person = game_state.tribes[tribe_index].people;
  do {
    if (person == (T_person *)0x0) {
      return iVar8;
    }
    if (person->state == 10) {
      uVar4 = (uint)person->order_cursor;
      puVar5 = person->orders + uVar4;
      if ((*puVar5 != 0) &&
         ((bVar1 = game_state.orders[*puVar5].command, bVar1 == 0xb || (bVar1 == 0x19)))) {
        bVar2 = false;
        if (person->order_cursor < 8) {
          do {
            uVar3 = (uint)*puVar5;
            if ((((uVar3 != 0) && ((game_state.orders[uVar3].flags & 1) == 0)) &&
                (bVar1 = game_state.orders[uVar3].command, bVar1 != 0xb)) && (bVar1 != 0x19)) {
              bVar2 = true;
              local_4 = uVar4;
              break;
            }
            puVar5 = puVar5 + 1;
            uVar4 = uVar4 + 1;
          } while ((int)uVar4 < 8);
        }
        if (bVar2) {
          iVar6 = 0;
          if (0 < (int)local_4) {
            do {
              iVar7 = iVar6 + 1;
              remove_person_order(person,(char)iVar6);
              iVar6 = iVar7;
            } while (iVar7 < (int)local_4);
          }
          person->order_cursor = (byte)local_4;
          iVar8 = iVar8 + 1;
          configure_person_order(person);
          start_walking(person);
        }
      }
    }
    person = (T_person *)person->next_in_list;
  } while( true );
}
