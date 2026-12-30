#include "../original.h"

// 004ba640
/* 1 when a Guard Post other than the preview stands in the cell */

byte guard_post_in_cell(ushort cell)

{
  T_object *poVar1;
  byte bVar2;

  bVar2 = 0;
  poVar1 = object_by_id
           [(short)(&game_state.cells[0].first_object)[((cell & 0xfe) * 2 | cell & 0xfe00) * 2]];
  while ((poVar1 != (T_object *)0x0 && (bVar2 == 0))) {
    if ((guard_post_preview != poVar1) && ((poVar1->class == 10 && (poVar1->model == 0x10)))) {
      bVar2 = 1;
    }
    poVar1 = object_by_id[poVar1->cell_next];
  }
  return bVar2;
}
