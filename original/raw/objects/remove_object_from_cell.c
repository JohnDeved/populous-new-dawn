#include "../original.h"

// 004ee4f0
/* Take an object out of its cell's object list */

void remove_object_from_cell(T_object *object)

{
  ushort *puVar1;
  undefined2 local_2;

  local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
  puVar1 = &object->cell_next;
  if (object->cell_previous == 0) {
    (&game_state.cells[0].first_object)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2] = *puVar1;
  }
  else {
    object_by_id[object->cell_previous]->cell_next = *puVar1;
  }
  if (*puVar1 != 0) {
    object_by_id[*puVar1]->cell_previous = object->cell_previous;
  }
  object->flags2 = object->flags2 & 0xfffdffff;
  return;
}
