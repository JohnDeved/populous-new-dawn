#include "../original.h"

// 0044ddf0
/* Mark cells in a radius for a terrain update */

void queue_terrain_update(undefined4 cell,undefined4 radius,undefined4 redraw)

{
  byte *marked;
  int size;
  int rows;
  int columns;
  byte left;
  byte x;
  byte y;

  left = (byte)cell - (byte)radius * 2;
  y = (byte)(cell >> 8) - (byte)radius * 2;
  size = (short)radius * 2 + 1;
  for (rows = size; rows != 0; rows = rows + -1) {
    x = left;
    for (columns = size; columns != 0; columns = columns + -1) {
      _DAT_0068c6d0 = _DAT_0068c6d0 + 1;
      marked = (byte *)update_landscape_block_array + (y >> 1) * 0x80 + (x >> 1);
      if (*marked == 0) {
        marked_cells[level_land_counter_1] = CONCAT11(y,x);
        ((byte *)land_conditional_array)[level_land_counter_1] = (byte)redraw;
        level_land_counter_1 = level_land_counter_1 + 1;
        *marked = 1;
      }
      else {
        level_land_counter_2 = level_land_counter_2 + 1;
      }
      if (level_land_counter_1 == 0x400) {
        process_terrain_updates();
      }
      x = x + 2;
    }
    y = y + 2;
  }
  if ((short)radius == 0x40) {
    process_terrain_updates();
    if (whole_map_second_pass == 0) {
      whole_map_second_pass = 1;
      queue_terrain_update(cell,radius,redraw);
      whole_map_second_pass = 0;
    }
  }
}
