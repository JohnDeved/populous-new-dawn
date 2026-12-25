#include "../original.h"

// 0049c7a0
/* List all cells within search radius 3 of a position. An entry is a pointer to the cell and its
   position, 8 bytes */

void list_cells_around(undefined2 *position,undefined4 *list,int *count_out)

{
  byte index;
  int count;
  ushort center;
  ushort cell;
  uint x;
  uint y;

  count = 0;
  index = start_cell_search('\x02',0,0,3);
  if (index != 0) {
    center = CONCAT11(position[1] >> 8,position[0] >> 8) & 0xfefe;
    while (next_search_cell(index,&x,&y) != '\0') {
      cell = CONCAT11((char)y * 2 + (center >> 8),(char)x * 2 + (char)center);
      *(ushort *)&list[1] = cell;
      list[0] = (undefined4)&game_state.cells[(cell & 0xfe) >> 1 | (cell & 0xfe00) >> 2];
      count = count + 1;
      list = list + 2;
    }
    cell_search_ARRAY_0089290d[index].enabled = 0;
  }
  *count_out = count;
}
