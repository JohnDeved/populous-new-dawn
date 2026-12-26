#include "../original.h"

// 00465510
/* Test that no other vehicle is in a cell */

undefined1 vehicle_cell_free(ushort param_1,T_object *param_2)

{
  undefined1 uVar1;
  T_object *poVar2;

  uVar1 = 1;
  poVar2 = object_by_id
           [(short)(&game_state.cells[0].first_object)
                   [((param_1 & 0xfe) * 2 | param_1 & 0xfe00) * 2]];
  if (poVar2 != (T_object *)0x0) {
    while ((poVar2->class != 4 || (poVar2 == param_2))) {
      poVar2 = object_by_id[poVar2->cell_next];
      if (poVar2 == (T_object *)0x0) {
        return uVar1;
      }
    }
    uVar1 = 0;
  }
  return uVar1;
}
