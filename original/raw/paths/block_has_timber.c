#include "../original.h"

// 00493d50
/* Test for wood in a block of 2 x 2 cells */

undefined1 block_has_timber(ushort cell,sbyte tribe)

{
  T_object *object;
  T_object *wood;
  T_cell *cells [4];
  byte x;
  byte y;
  ushort neighbour;
  bool visible;
  int i;

  x = (byte)cell;
  y = (byte)(cell >> 8);
  cells[0] = (T_cell *)((byte *)game_state.cells + ((cell & 0xfe) * 2 | cell & 0xfe00) * 4);
  if (((x & 0xfe) == 0xfe) || ((y & 0xfe) == 0xfe)) {
    neighbour = CONCAT11(y + 2,x);
    cells[1] = (T_cell *)((byte *)game_state.cells +
                         ((neighbour & 0xfe) * 2 | neighbour & 0xfe00) * 4);
    neighbour = CONCAT11(y + 2,x + 2);
    cells[2] = (T_cell *)((byte *)game_state.cells +
                         ((neighbour & 0xfe) * 2 | neighbour & 0xfe00) * 4);
    neighbour = CONCAT11(y,x + 2);
    cells[3] = (T_cell *)((byte *)game_state.cells +
                         ((neighbour & 0xfe) * 2 | neighbour & 0xfe00) * 4);
  }
  else {
    cells[1] = cells[0] + 0x80;
    cells[2] = cells[0] + 0x81;
    cells[3] = cells[0] + 1;
  }
  i = 0;
  while( true ) {
    visible = true;
    if (((((session_flags & 8) == 0) && (player_tribe == tribe)) && ((level_flags & 4) != 0)) &&
       ((cells[i]->flags & 8) == 0)) {
      visible = false;
    }
    wood = (T_object *)0x0;
    if (visible) {
      object = object_by_id[(short)cells[i]->first_object];
      while ((wood = (T_object *)0x0, object != (T_object *)0x0 &&
             ((object->class != 5 ||
              (wood = object, (unit_type_array_scenery[object->model].flags & 4) == 0))))) {
        object = object_by_id[object->cell_next];
      }
    }
    if (wood != (T_object *)0x0) break;
    i = i + 1;
    if (3 < i) {
      return 0;
    }
  }
  return 1;
}
