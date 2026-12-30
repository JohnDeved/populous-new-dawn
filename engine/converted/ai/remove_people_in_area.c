#include "../original.h"

// 004f1e00
/* Script: delete all people around a cell */

void remove_people_in_area(char param_1,char param_2,int param_3)

{
  int iVar1;
  T_object *poVar2;
  T_object *poVar3;
  int iVar4;
  int iVar5;
  undefined2 local_6;

  param_2 = param_2 + (char)param_3 * -2;
  iVar1 = param_3 * 2 + 1;
  for (iVar4 = iVar1; local_6 = CONCAT11(param_2,param_1 + (char)param_3 * -2), iVar5 = iVar1,
      iVar4 != 0; iVar4 = iVar4 + -1) {
    for (; iVar5 != 0; iVar5 = iVar5 + -1) {
      poVar2 = object_by_id
               [(short)(&game_state.cells[0].first_object)
                       [((local_6 & 0xfe) * 2 | local_6 & 0xfe00) * 2]];
      while (poVar3 = poVar2, poVar3 != (T_object *)0x0) {
        poVar2 = object_by_id[poVar3->cell_next];
        if (poVar3->class == 1) {
          delete_object(poVar3);
        }
      }
      local_6 = CONCAT11(PART(local_6,1,1),(char)local_6 + '\x02');
    }
    param_2 = PART(local_6,1,1) + '\x02';
  }
  return;
}
