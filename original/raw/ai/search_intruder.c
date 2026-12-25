#include "../original.h"

// 004f8e10
/* Check one enemy tribe's people or buildings */

int search_intruder(T_tribe *param_1,int param_2)

{
  uint uVar1;
  ushort uVar2;
  ushort uVar3;
  T_person *person;
  bool bVar4;
  byte bVar5;
  undefined3 extraout_var;
  int iVar6;
  uint uVar7;
  undefined2 local_c;
  ushort local_a;

  bVar4 = false;
  if (1 < *(byte *)(param_2 + 0x10)) {
    return 2;
  }
  do {
    bVar5 = *(byte *)(param_2 + 0x11);
    if (game_state.tribe_count <= bVar5) break;
    if (((int)param_1->index != (uint)bVar5) &&
       (bVar5 = is_ally(param_1,bVar5), CONCAT31(extraout_var,bVar5) == 0)) {
      if (*(char *)(param_2 + 0x10) == '\x01') {
        person = (T_person *)game_state.tribes[*(byte *)(param_2 + 0x11)].buildings;
      }
      else {
        person = game_state.tribes[*(byte *)(param_2 + 0x11)].people;
      }
      for (; person != (T_person *)0x0; person = (T_person *)person->next_in_list) {
        local_c = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
        uVar1 = ((local_c & 0xfe) * 2 | local_c & 0xfe00) * 4;
        iVar6 = is_own_territory(param_1,uVar1 + 0x8a03e4);
        if (iVar6 != 0) {
          if ((person->class == 2) ||
             (iVar6 = spy_shows_tribe(person,(int)param_1->index), iVar6 == 0)) {
            iVar6 = is_intruder_answered((int)param_1,(T_object *)person);
            if (iVar6 == 0) {
              *(ushort *)(param_2 + 6) = person->id;
              uVar2 = person->x;
              uVar3 = person->y;
              *(char *)(param_2 + 0x11) = *(char *)(param_2 + 0x11) + '\x01';
              local_a = CONCAT11((char)(uVar3 >> 8),(char)(uVar2 >> 8)) & 0xfefe;
              *(ushort *)(param_2 + 8) = local_a;
              return 0xd - (uint)(*(char *)(param_2 + 0x10) == '\x01');
            }
          }
          else {
            uVar7 = game_state.random * 0x24a1 + 0x24df;
            game_state.random = uVar7 >> 0xd | uVar7 * 0x80000;
            if ((game_state.random % 100 <
                 (uint)game_state.computer_attributes[param_1->index][0x28]) ||
               ((ushort)game_state.computer_attributes[param_1->index][0x18] < person->idle_turns))
            {
              unmask_spies_near(param_1,(int)((uVar1 & 0x7f0) >> 1 | uVar1 & 0xfffff803) >> 2,1);
            }
          }
        }
      }
      bVar4 = true;
    }
    *(char *)(param_2 + 0x11) = *(char *)(param_2 + 0x11) + '\x01';
  } while (!bVar4);
  if (game_state.tribe_count <= *(byte *)(param_2 + 0x11)) {
    *(undefined1 *)(param_2 + 0x11) = 0;
    *(char *)(param_2 + 0x10) = *(char *)(param_2 + 0x10) + '\x01';
  }
  return 0xf;
}
