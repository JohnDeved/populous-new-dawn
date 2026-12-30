#include "../original.h"

// 004f79d0
/* Count wild people near */

int count_wild_people_near(undefined2 param_1,int param_2)

{
  int iVar1;
  T_object *poVar2;
  int iVar3;
  int iVar4;
  int iVar5;
  char local_8;
  char cStack_7;
  undefined2 local_6;

  iVar3 = 0;
  local_8 = (char)param_1;
  cStack_7 = (char)((ushort)param_1 >> 8);
  cStack_7 = cStack_7 + (char)param_2 * -2;
  iVar1 = param_2 * 2 + 1;
  for (iVar4 = iVar1; local_6 = CONCAT11(cStack_7,local_8 + (char)param_2 * -2), iVar5 = iVar1,
      iVar4 != 0; iVar4 = iVar4 + -1) {
    for (; iVar5 != 0; iVar5 = iVar5 + -1) {
      for (poVar2 = object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_6 & 0xfe) * 2 | local_6 & 0xfe00) * 2]];
          poVar2 != (T_object *)0x0; poVar2 = object_by_id[poVar2->cell_next]) {
        if ((poVar2->class == 1) && (poVar2->model == 1)) {
          iVar3 = iVar3 + 1;
        }
      }
      local_6 = CONCAT11(PART(local_6,1,1),(char)local_6 + '\x02');
    }
    cStack_7 = PART(local_6,1,1) + '\x02';
  }
  return iVar3;
}
