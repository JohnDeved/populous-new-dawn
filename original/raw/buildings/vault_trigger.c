#include "../original.h"

// 00508f70
/* Trigger object in the cell of a Vault */

T_object * vault_trigger(T_object *object)

{
  T_object *poVar1;
  undefined2 local_2;

  local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
  poVar1 = object_by_id
           [(short)(&game_state.cells[0].first_object)
                   [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2]];
  while( true ) {
    if (poVar1 == (T_object *)0x0) {
      return (T_object *)0x0;
    }
    if ((poVar1->class == 6) && (poVar1->model == 6)) break;
    poVar1 = object_by_id[poVar1->cell_next];
  }
  return poVar1;
}
