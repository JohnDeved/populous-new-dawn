#include "../original.h"

// 004def50
/* A Spy reveals Spies of all other tribes in his cell, every 4 turns */

void reveal_spies_in_cell(T_object *object)

{
  sbyte sVar1;
  T_object *poVar2;
  undefined2 local_2;

  if ((object->model == 5) && ((object->counter & 3) == 0)) {
    sVar1 = object->tribe;
    local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
    for (poVar2 = object_by_id
                  [(short)(&game_state.cells[0].first_object)
                          [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2]]; poVar2 != (T_object *)0x0;
        poVar2 = object_by_id[poVar2->cell_next]) {
      if (((poVar2->class == 1) && (poVar2->model == 5)) && (poVar2->tribe != sVar1)) {
        poVar2->field_0xb2 = poVar2->tribe << 6;
      }
    }
  }
  return;
}
