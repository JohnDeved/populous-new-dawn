#include "../original.h"

// 004de610
/* Test whether a person stands in a finished tower. */

undefined1 person_in_completed_tower(T_person *person)

{
  undefined1 uVar1;
  uint uVar2;
  undefined2 local_2;

  uVar1 = 0;
  if ((person->flags2 & 0x800000) != 0) {
    local_2 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
    uVar2 = (local_2 & 0xfe) * 2 | local_2 & 0xfe00;
    if ((((*(byte *)((int)&game_state.cells[0].flags + uVar2 * 4 + 1) & 2) != 0) &&
        (object_by_id[(&game_state.cells[0].building)[uVar2 * 2] & 0x3ff]->model == 4)) &&
       (object_by_id[(&game_state.cells[0].building)[uVar2 * 2] & 0x3ff]->state == 2)) {
      uVar1 = 1;
    }
  }
  return uVar1;
}
