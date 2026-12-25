#include "../original.h"

// 00515d80
/* Test whether an effect of a model is at a point */

undefined4 effect_at_point(ushort *param_1,byte param_2)

{
  undefined4 uVar1;
  T_object *poVar2;
  undefined2 local_2;

  uVar1 = 0;
  local_2 = CONCAT11((char)(param_1[1] >> 8),(char)(*param_1 >> 8));
  poVar2 = object_by_id
           [(short)(&game_state.cells[0].first_object)
                   [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2]];
  if (poVar2 != (T_object *)0x0) {
    while ((((poVar2->class != 7 || (poVar2->model != param_2)) ||
            ((poVar2->x & 0xff80) != (*param_1 & 0xff80))) ||
           ((poVar2->y & 0xff80) != (param_1[1] & 0xff80)))) {
      poVar2 = object_by_id[poVar2->cell_next];
      if (poVar2 == (T_object *)0x0) {
        return uVar1;
      }
    }
    uVar1 = 1;
  }
  return uVar1;
}
