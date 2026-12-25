#include "../original.h"

// 004655f0
/* Shore direction 0 to 7 of a cell, -1 for none */

int shore_direction(undefined2 *position)

{
  ushort cell = CONCAT11(position[1] >> 8,position[0] >> 8);
  T_terrain_category *category =
       terrain_categories +
       (game_state.cells[(cell & 0xfe) >> 1 | (cell & 0xfe00) >> 2].category & 0xf);

  /* its field shore_direction; the build renames that word in this file */
  return (sbyte)(&category->kind)[1];
}
