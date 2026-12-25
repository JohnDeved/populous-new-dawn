#include "../original.h"

// 004a7730
/* First tree to chop in a cell */

T_object * tree_in_cell(undefined2 *param_1)

{
  T_object *poVar1;
  T_object *poVar2;
  T_object *poVar3;
  uint uVar4;
  undefined2 local_2;

  poVar2 = (T_object *)0x0;
  local_2 = CONCAT11((char)((ushort)param_1[1] >> 8),(char)((ushort)*param_1 >> 8));
  uVar4 = (local_2 & 0xfe) * 2 | local_2 & 0xfe00;
  poVar3 = poVar2;
  if ((((&game_state.cells[0].flags)[uVar4] & 2) != 0) &&
     (poVar1 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar4 * 2]],
     object_by_id[(short)(&game_state.cells[0].first_object)[uVar4 * 2]] != (T_object *)0x0)) {
    while ((poVar3 = poVar1, poVar3->class != 5 ||
           ((unit_type_array_scenery[poVar3->model].flags & 0x10) == 0))) {
      poVar1 = object_by_id[poVar3->cell_next];
      if (object_by_id[poVar3->cell_next] == (T_object *)0x0) {
        return poVar2;
      }
    }
  }
  return poVar3;
}
