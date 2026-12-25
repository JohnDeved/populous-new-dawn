#include "../original.h"

// 004f0d50
/* Another object of the same class and model in an object's cell */

T_object * same_model_in_cell(T_object *param_1)

{
  T_object *poVar1;
  T_object *poVar2;
  undefined2 local_2;

  local_2 = CONCAT11((char)(param_1->y >> 8),(char)(param_1->x >> 8));
  poVar2 = (T_object *)0x0;
  poVar1 = object_by_id
           [(short)(&game_state.cells[0].first_object)
                   [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2]];
  if (object_by_id
      [(short)(&game_state.cells[0].first_object)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2]] !=
      (T_object *)0x0) {
    while (((poVar2 = poVar1, poVar2 == param_1 || (poVar2->class != param_1->class)) ||
           (poVar2->model != param_1->model))) {
      poVar1 = object_by_id[poVar2->cell_next];
      if (object_by_id[poVar2->cell_next] == (T_object *)0x0) {
        return (T_object *)0x0;
      }
    }
  }
  return poVar2;
}
