#include "../original.h"

// 004fbf40
/* Set flag 2 of the first trigger in a cell, so that it fires without worshippers */

void force_trigger(ushort cell)

{
  T_object *poVar1;

  poVar1 = object_by_id
           [(short)(&game_state.cells[0].first_object)[((cell & 0xfe) * 2 | cell & 0xfe00) * 2]];
  if (poVar1 != (T_object *)0x0) {
    while ((poVar1->class != 6 || (poVar1->model != 6))) {
      poVar1 = object_by_id[poVar1->cell_next];
      if (poVar1 == (T_object *)0x0) {
        return;
      }
    }
    poVar1->field_0x6d = poVar1->field_0x6d | 2;
  }
  return;
}
