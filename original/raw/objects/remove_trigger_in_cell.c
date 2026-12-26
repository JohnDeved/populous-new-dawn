#include "../original.h"

// 004f2160
/* Delete the first trigger found in a cell */

void remove_trigger_in_cell(undefined1 param_1,undefined1 param_2)

{
  T_object *poVar1;
  undefined2 local_2;

  local_2 = CONCAT11(param_2,param_1);
  poVar1 = object_by_id
           [(short)(&game_state.cells[0].first_object)
                   [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2]];
  if (poVar1 != (T_object *)0x0) {
    while ((poVar1->class != 6 || (poVar1->model != 6))) {
      poVar1 = object_by_id[poVar1->cell_next];
      if (poVar1 == (T_object *)0x0) {
        return;
      }
    }
    delete_object(poVar1);
  }
  return;
}
