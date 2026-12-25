#include "../original.h"

// 00493f10
/* First tree or log in a cell, unless fog hides the cell from the local player */

T_object * first_timber_in_cell(byte *param_1,sbyte param_2)

{
  bool bVar1;
  T_object *poVar2;
  T_object *poVar3;
  T_object *poVar4;

  poVar3 = (T_object *)0x0;
  bVar1 = true;
  if ((((((byte)session_flags & 8) == 0) && (player_tribe == param_2)) &&
      (((byte)level_flags & 4) != 0)) && ((*param_1 & 8) == 0)) {
    bVar1 = false;
  }
  poVar4 = poVar3;
  if ((bVar1) &&
     (poVar2 = object_by_id[*(short *)(param_1 + 6)],
     object_by_id[*(short *)(param_1 + 6)] != (T_object *)0x0)) {
    while ((poVar4 = poVar2, poVar4->class != 5 ||
           ((unit_type_array_scenery[poVar4->model].flags & 4) == 0))) {
      poVar2 = object_by_id[poVar4->cell_next];
      if (object_by_id[poVar4->cell_next] == (T_object *)0x0) {
        return poVar3;
      }
    }
  }
  return poVar4;
}
