#include "../original.h"

// 004f2670
/* Count people of a tribe who are inside huts; Towers do not count */

int count_people_in_huts(T_tribe *tribe)

{
  T_person *ppVar1;
  T_object *poVar2;
  int iVar3;
  undefined2 local_2;

  iVar3 = 0;
  for (ppVar1 = tribe->people; ppVar1 != (T_person *)0x0; ppVar1 = (T_person *)ppVar1->next_in_list) {
    if ((ppVar1->flags2 & 0x800000) != 0) {
      local_2 = CONCAT11((char)(ppVar1->y >> 8),(char)(ppVar1->x >> 8));
      poVar2 = object_by_id
               [(&game_state.cells[0].building)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2] &
                0x3ff];
      if ((((poVar2 != (T_object *)0x0) && (poVar2->class == 2)) &&
          ((unit_type_array_building[poVar2->model].flags & 0x20) != 0)) && (poVar2->model != 4)) {
        iVar3 = iVar3 + 1;
      }
    }
  }
  return iVar3;
}
