#include "../original.h"

// 00495390
/* Set the flags of a search: wood found, and wood outside the entrance cell */

void update_timber_availability(T_timber_search *search)

{
  T_timber_candidate *candidate;
  T_object *object;
  ushort cells [4];
  ushort entrance_block;
  ushort cell;
  byte x;
  byte y;
  uint index;
  bool visible;
  bool outside;
  int i;

  search->flags = search->flags & 0xcf;
  candidate = search->first;
  entrance_block = search->cell & 0xfcfc;
  if (candidate == (T_timber_candidate *)0x0) {
    return;
  }
  do {
    if ((candidate->flags & 4) == 0) {
      search->flags = search->flags | 0x10;
      cell = candidate->cell;
      if (cell != entrance_block) {
        search->flags = search->flags | 0x20;
        return;
      }
      x = (byte)cell;
      y = (byte)(cell >> 8);
      cells[0] = cell;
      cells[1] = CONCAT11(y + 2,x);
      cells[2] = CONCAT11(y + 2,x + 2);
      cells[3] = CONCAT11(y,x + 2);
      outside = false;
      i = 0;
      do {
        if (outside) goto wood_outside;
        cell = cells[i];
        if (cell != search->cell) {
          index = (cell & 0xfe) * 2 | cell & 0xfe00;
          visible = true;
          if ((((((byte)session_flags & 8) == 0) && (search->tribe == player_tribe)) &&
              ((level_flags & 4) != 0)) && (((&game_state.cells[0].flags)[index] & 8) == 0)) {
            visible = false;
          }
          if (visible) {
            object = object_by_id[(short)(&game_state.cells[0].first_object)[index * 2]];
            while ((object != (T_object *)0x0 && (!outside))) {
              if ((object->class == 5) && ((unit_type_array_scenery[object->model].flags & 4) != 0))
              {
                outside = true;
              }
              object = object_by_id[object->cell_next];
            }
          }
        }
        i = i + 1;
      } while (i < 4);
      if (outside) {
wood_outside:
        search->flags = search->flags | 0x20;
        return;
      }
    }
    candidate = candidate->next;
    if (candidate == (T_timber_candidate *)0x0) {
      return;
    }
  } while( true );
}
