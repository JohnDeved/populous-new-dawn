#include "../original.h"

// 00465580
/* Heading along the shore of a cell, or the given one */

uint coast_heading(undefined2 *param_1,ushort param_2)

{
  undefined2 local_2;

  local_2 = CONCAT11((char)((ushort)param_1[1] >> 8),(char)((ushort)*param_1 >> 8));
  if (terrain_categories
      [(&game_state.cells[0].category)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4] & 0xf].
      shore_direction < 0) {
    return param_2 & 0x7ff;
  }
  return ((int)terrain_categories
               [(&game_state.cells[0].category)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4] & 0xf
               ].shore_direction + 4U & 7) << 8;
}
