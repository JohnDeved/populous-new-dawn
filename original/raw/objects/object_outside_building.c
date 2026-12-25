#include "../original.h"

// 004fb180
/* Test that the cell under an object is not covered by a building */

bool object_outside_building(T_object *object)

{
  undefined2 local_2;

  local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
  return (*(byte *)((int)&game_state.cells[0].flags +
                   ((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4 + 1) & 2) == 0;
}
