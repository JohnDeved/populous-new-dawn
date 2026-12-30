#include "../original.h"

// 004f3200
/* Is in tower */

undefined4 is_in_tower(T_object *object)

{
  T_object *poVar1;
  undefined2 local_2;

  if ((object->flags2 & 0x800000) != 0) {
    local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
    poVar1 = object_by_id
             [(&game_state.cells[0].building)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2] & 0x3ff
             ];
    if (((poVar1 != (T_object *)0x0) && (poVar1->class == 2)) && (poVar1->model == 4)) {
      return 1;
    }
  }
  return 0;
}
