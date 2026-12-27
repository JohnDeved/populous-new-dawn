#include "../original.h"

// 004f77e0
/* Count vehicles of two models whose own driver is idle */

int count_idle_manned_vehicles(T_tribe *tribe,uint param_2,uint param_3)

{
  T_object *poVar1;
  T_object *poVar2;
  int iVar3;
  T_object *poVar4;

  iVar3 = 0;
  for (poVar2 = objects_active; poVar2 != (T_object *)0x0; poVar2 = poVar2->next) {
    if ((poVar2->class == 4) &&
       (((param_2 == poVar2->model || (param_3 == poVar2->model)) && (poVar2->field_0x9e != '\0'))))
    {
      poVar4 = (T_object *)0x0;
      if (((*(ushort *)&poVar2->field_0x7a != 0) &&
          (poVar1 = object_by_id[*(ushort *)&poVar2->field_0x7a], (poVar1->flags2 & 1) == 0)) &&
         (poVar1->class != 0)) {
        poVar4 = poVar1;
      }
      if (((poVar4 != (T_object *)0x0) && (tribe->index == poVar4->tribe)) &&
         ((person_state_types[poVar4->state].flags & 8) != 0)) {
        iVar3 = iVar3 + 1;
      }
    }
  }
  return iVar3;
}
