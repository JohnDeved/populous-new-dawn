#include "../original.h"

// 0044fa50
/* Test a cell for scenery that forbids building */

undefined1 cell_has_blocking_scenery(ushort param_1)

{
  undefined1 uVar1;
  uint uVar2;
  T_object *poVar3;

  uVar1 = 0;
  uVar2 = (param_1 & 0xfe) * 2 | param_1 & 0xfe00;
  if ((((&game_state.cells[0].flags)[uVar2] & 2) != 0) &&
     (poVar3 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar2 * 2]],
     poVar3 != (T_object *)0x0)) {
    while ((poVar3->class != 5 || ((unit_type_array_scenery[poVar3->model].flags & 0x200000) == 0)))
    {
      poVar3 = object_by_id[poVar3->cell_next];
      if (poVar3 == (T_object *)0x0) {
        return uVar1;
      }
    }
    uVar1 = 1;
  }
  return uVar1;
}
