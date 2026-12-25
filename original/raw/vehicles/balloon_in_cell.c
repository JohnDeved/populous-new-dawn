#include "../original.h"

// 00466630
/* First balloon in a cell */

T_object * balloon_in_cell(int coord)

{
  T_object *poVar1;
  T_object *poVar2;
  T_object *poVar3;

  poVar2 = (T_object *)0x0;
  poVar3 = poVar2;
  if ((balloon_count != 0) &&
     (poVar1 = object_by_id[*(short *)(coord + 6)],
     object_by_id[*(short *)(coord + 6)] != (T_object *)0x0)) {
    while ((poVar3 = poVar1, poVar3->class != 4 ||
           ((unit_type_array_vehicle[poVar3->model].flags & 1) == 0))) {
      poVar1 = object_by_id[poVar3->cell_next];
      if (object_by_id[poVar3->cell_next] == (T_object *)0x0) {
        return poVar2;
      }
    }
  }
  return poVar3;
}
