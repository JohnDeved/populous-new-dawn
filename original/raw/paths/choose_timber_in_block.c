#include "../original.h"

// 00494360
/* First free tree or log in a block of four cells, nearest cell first */

T_object * __cdecl
choose_timber_in_block
          (T_timber_search *search,T_timber_candidate *candidate,byte skip_entrance,byte skip_needed)

{
  T_object *poVar1;
  bool bVar2;
  T_object *poVar3;
  char cVar4;
  uint uVar5;
  ushort *puVar6;
  T_object *local_14;
  undefined1 local_10 [2];
  ushort local_e [7];

  local_14 = (T_object *)0x0;
  ordered_timber_cells(local_10,search->cell,candidate->cell);
  puVar6 = local_e;
  do {
    if (local_14 != (T_object *)0x0) {
      return local_14;
    }
    poVar3 = local_14;
    if (((skip_entrance == 0) || (*puVar6 != search->cell)) &&
       ((skip_needed == 0 ||
        (cVar4 = timber_needed_by_neighbors(*puVar6,search->tribe), cVar4 == '\0')))) {
      uVar5 = (*puVar6 & 0xfe) * 2 | *puVar6 & 0xfe00;
      bVar2 = true;
      if ((((((byte)session_flags & 8) == 0) && (search->tribe == player_tribe)) &&
          ((level_flags & 4) != 0)) && (((&game_state.cells[0].flags)[uVar5] & 8) == 0)) {
        bVar2 = false;
      }
      if (bVar2) {
        poVar1 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar5 * 2]];
        while ((poVar3 = local_14, poVar1 != (T_object *)0x0 &&
               (((poVar1->class != 5 || ((unit_type_array_scenery[poVar1->model].flags & 4) == 0))
                || (cVar4 = wood_is_free(poVar1), poVar3 = poVar1, cVar4 == '\0'))))) {
          poVar1 = object_by_id[poVar1->cell_next];
        }
      }
    }
    local_14 = poVar3;
    puVar6 = puVar6 + 2;
  } while (puVar6 < &stack0x00000002);
  return local_14;
}
