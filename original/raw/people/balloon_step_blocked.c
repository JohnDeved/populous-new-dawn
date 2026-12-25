#include "../original.h"

// 00517e50
/* 6 when another balloon is in the cell */

undefined4 balloon_step_blocked(T_object *param_1,undefined2 *param_2)

{
  undefined4 uVar1;
  T_object *poVar2;
  ushort local_2;

  uVar1 = 0;
  local_2 = CONCAT11((char)((ushort)param_2[1] >> 8),(char)((ushort)*param_2 >> 8)) & 0xfefe;
  poVar2 = object_by_id
           [(short)(&game_state.cells[0].first_object)
                   [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2]];
  if (poVar2 != (T_object *)0x0) {
    while ((((poVar2->class != 4 || (param_1 == poVar2)) || (poVar2->field_0x9f != '\0')) ||
           ((unit_type_array_vehicle[poVar2->model].flags & 1) == 0))) {
      poVar2 = object_by_id[poVar2->cell_next];
      if (poVar2 == (T_object *)0x0) {
        return uVar1;
      }
    }
    uVar1 = 6;
  }
  return uVar1;
}
