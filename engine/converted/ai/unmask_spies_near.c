#include "../original.h"

// 004f35b0
/* Drop the disguise of Spies around a cell */

void unmask_spies_near(T_tribe *tribe,uint param_2,int param_3)

{
  int iVar1;
  int iVar2;
  byte bVar3;
  T_person *person;
  byte bVar4;
  int iVar5;
  int iVar6;
  char local_c;
  char cStack_b;
  undefined2 local_a;

  local_c = (char)param_2;
  cStack_b = (char)(param_2 >> 8);
  cStack_b = cStack_b + (char)param_3 * -2;
  iVar1 = param_3 * 2 + 1;
  for (iVar2 = iVar1; local_a = CONCAT11(cStack_b,local_c + (char)param_3 * -2), iVar6 = iVar1,
      iVar2 != 0; iVar2 = iVar2 + -1) {
    for (; iVar6 != 0; iVar6 = iVar6 + -1) {
      for (person = (T_person *)
                    object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_a & 0xfe) * 2 | local_a & 0xfe00) * 2]];
          person != (T_person *)0x0; person = (T_person *)object_by_id[person->cell_next]) {
        if (person->class == 1) {
          bVar3 = tribe->index;
          bVar4 = person->tribe;
          if (bVar3 != bVar4) {
            if (((bVar3 == 0xff) || (bVar4 == 0xff)) || (bVar3 == bVar4)) {
              bVar4 = 1;
            }
            else {
              bVar4 = game_state.alliances[(char)bVar3] & '\x01' << (bVar4 & 0x1f);
            }
            if (((bVar4 == 0) && (iVar5 = spy_shows_tribe(person,(int)(char)bVar3), iVar5 != 0)) &&
               ((person->flags4 & 0x1000) == 0)) {
              drop_spy_disguise(person);
            }
          }
        }
      }
      local_a = CONCAT11(PART(local_a,1,1),(char)local_a + '\x02');
    }
    cStack_b = PART(local_a,1,1) + '\x02';
  }
  return;
}
