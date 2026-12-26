#include "../original.h"

// 004ee470
/* Put an object first in the object list of the cell at a position */

void insert_object_in_cell(T_object *object,ushort *pos)

{
  ushort uVar1;
  ushort uVar2;
  uint uVar3;
  undefined2 local_2;

  uVar1 = object->id;
  local_2 = CONCAT11((char)(pos[1] >> 8),(char)(*pos >> 8));
  uVar3 = (local_2 & 0xfe) * 2 | local_2 & 0xfe00;
  object->cell_previous = 0;
  uVar2 = (&game_state.cells[0].first_object)[uVar3 * 2];
  object->cell_next = uVar2;
  if (uVar2 != 0) {
    object_by_id[uVar2]->cell_previous = uVar1;
  }
  (&game_state.cells[0].first_object)[uVar3 * 2] = uVar1;
  object->flags2 = object->flags2 | 0x20000;
  return;
}
