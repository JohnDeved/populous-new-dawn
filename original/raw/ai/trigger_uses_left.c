#include "../original.h"

// 004f2900
/* Uses left of the trigger in a cell; 0 when there is none */

int trigger_uses_left(undefined1 param_1,undefined1 param_2)

{
  T_object *poVar1;
  undefined2 local_2;

  local_2 = CONCAT11(param_2,param_1);
  poVar1 = object_by_id
           [(short)(&game_state.cells[0].first_object)
                   [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2]];
  while( true ) {
    if (poVar1 == (T_object *)0x0) {
      return 0;
    }
    if ((poVar1->class == 6) && (poVar1->model == 6)) break;
    poVar1 = object_by_id[poVar1->cell_next];
  }
  return (int)(char)poVar1->field_0x6b;
}
