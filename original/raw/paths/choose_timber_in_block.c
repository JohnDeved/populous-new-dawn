#include "../original.h"

// 00494360
/* First free tree or log in a block of four cells, nearest cell first */

T_object *
choose_timber_in_block
          (T_timber_search *search,T_timber_candidate *candidate,byte skip_entrance,byte skip_needed)

{
  T_object *object;
  T_object *wood;
  ushort cells [4][2]; /* distance, cell */
  ushort cell;
  uint index;
  bool visible;
  int i;

  wood = (T_object *)0x0;
  ordered_timber_cells((short *)cells,search->cell,candidate->cell);
  i = 0;
  do {
    if (wood != (T_object *)0x0) {
      return wood;
    }
    cell = cells[i][1];
    if (((skip_entrance == 0) || (cell != search->cell)) &&
       ((skip_needed == 0 || (timber_needed_by_neighbors(cell,search->tribe) == '\0')))) {
      index = (cell & 0xfe) * 2 | cell & 0xfe00;
      visible = true;
      if ((((((byte)session_flags & 8) == 0) && (search->tribe == player_tribe)) &&
          ((level_flags & 4) != 0)) && (((&game_state.cells[0].flags)[index] & 8) == 0)) {
        visible = false;
      }
      if (visible) {
        for (object = object_by_id[(short)(&game_state.cells[0].first_object)[index * 2]];
            object != (T_object *)0x0; object = object_by_id[object->cell_next]) {
          if (((object->class == 5) && ((unit_type_array_scenery[object->model].flags & 4) != 0)) &&
             (wood_is_free(object) != '\0')) {
            wood = object;
            break;
          }
        }
      }
    }
    i = i + 1;
  } while (i < 4);
  return wood;
}
