#include "../original.h"

// 004a6e20
/* Remove scenery; a lone Head sinks first */

void remove_scenery(T_object *param_1)

{
  T_object *poVar1;
  bool bVar2;
  int iVar3;
  undefined2 unaff_retaddr;
  undefined2 uStack_2;

  bVar2 = true;
  if ((param_1->model == 9) && (param_1->state != 0xc)) {
    iVar3 = 0;
    uStack_2 = CONCAT11((char)(param_1->y >> 8),(char)(param_1->x >> 8));
    for (poVar1 = object_by_id
                  [(short)(&game_state.cells[0].first_object)
                          [((uStack_2 & 0xfe) * 2 | uStack_2 & 0xfe00) * 2]];
        poVar1 != (T_object *)0x0; poVar1 = object_by_id[poVar1->cell_next]) {
      if ((poVar1->class == 5) && (poVar1->model == 9)) {
        iVar3 = iVar3 + 1;
      }
    }
    if (iVar3 < 2) {
      bVar2 = false;
      param_1->flags2 = param_1->flags2 & 0xffefffff;
      empty_unit_function(param_1);
      param_1->state = 0xc;
      init_object_state(param_1);
    }
  }
  if (bVar2) {
    remove_object(param_1);
    refresh_scenery_flags
              (CONCAT22(unaff_retaddr,CONCAT11((char)(param_1->y >> 8),(char)(param_1->x >> 8))) &
               0xfffffefe);
    if ((unit_type_array_scenery[param_1->model].flags & 0x100) != 0) {
      refresh_scenery_shadow(param_1);
    }
  }
  return;
}
