#include "../original.h"

// 004f1fe0
/* Script: mark the wild people in a square with protect_wild_person */

void protect_wild_people_in_area(char param_1,char param_2,int param_3)

{
  int iVar1;
  T_object *poVar2;
  int iVar3;
  int iVar4;
  undefined2 local_6;

  param_2 = param_2 + (char)param_3 * -2;
  iVar1 = param_3 * 2 + 1;
  for (iVar3 = iVar1; local_6 = CONCAT11(param_2,param_1 + (char)param_3 * -2), iVar4 = iVar1,
      iVar3 != 0; iVar3 = iVar3 + -1) {
    for (; iVar4 != 0; iVar4 = iVar4 + -1) {
      for (poVar2 = object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_6 & 0xfe) * 2 | local_6 & 0xfe00) * 2]];
          poVar2 != (T_object *)0x0; poVar2 = object_by_id[poVar2->cell_next]) {
        if ((poVar2->class == 1) && (poVar2->model == 1)) {
          protect_wild_person(poVar2);
        }
      }
      local_6 = CONCAT11(PART(local_6,1,1),(char)local_6 + '\x02');
    }
    param_2 = PART(local_6,1,1) + '\x02';
  }
  return;
}
