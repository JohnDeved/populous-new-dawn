#include "../original.h"

// 004655f0
/* Shore direction 0 to 7 of a cell, -1 for none */

int shore_direction(undefined2 *param_1)

{
  undefined2 local_2;

  local_2 = CONCAT11((char)((ushort)param_1[1] >> 8),(char)((ushort)*param_1 >> 8));
  return (int)terrain_categories
              [(&game_state.cells[0].category)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4] & 0xf]
              .shore_direction;
}
