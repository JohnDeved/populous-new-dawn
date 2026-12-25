#include "../original.h"

// 004a77d0
/* Total wood of all trees and logs in a point's cell. */

int sum_timber_in_cell(T_position *point)

{
  T_object *poVar1;
  int iVar2;
  undefined2 local_2;

  iVar2 = 0;
  local_2 = CONCAT11((char)(point->y >> 8),(char)(point->x >> 8));
  for (poVar1 = object_by_id
                [(short)(&game_state.cells[0].first_object)
                        [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2]]; poVar1 != (T_object *)0x0;
      poVar1 = object_by_id[poVar1->cell_next]) {
    if ((poVar1->class == 5) && ((unit_type_array_scenery[poVar1->model].flags & 4) != 0)) {
      iVar2 = iVar2 + *(short *)&poVar1->field_0x84;
    }
  }
  return iVar2;
}
