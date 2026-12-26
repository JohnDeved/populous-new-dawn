#include "../original.h"

// 004f6520
/* Places in finished Huts and Towers plus those of T_building plans; a new building counts twice
   until its plan is removed */

int count_housing_places(T_tribe *tribe)

{
  T_building *pbVar1;
  T_object *poVar2;
  int iVar3;

  iVar3 = 0;
  for (pbVar1 = tribe->buildings; poVar2 = objects_active, pbVar1 != (T_building *)0x0;
      pbVar1 = (T_building *)pbVar1->next_in_list) {
    if ((pbVar1->state != 1) && ((unit_type_array_building[pbVar1->model].flags & 0x20) != 0)) {
      iVar3 = iVar3 + (uint)unit_type_array_building[pbVar1->model].slots;
    }
  }
  for (; poVar2 != (T_object *)0x0; poVar2 = poVar2->next) {
    if (((poVar2->class == 9) && (tribe->index == poVar2->tribe)) &&
       ((unit_type_array_building[(byte)poVar2->field_0x9e].flags & 0x20) != 0)) {
      iVar3 = iVar3 + (uint)unit_type_array_building[(byte)poVar2->field_0x9e].slots;
    }
  }
  return iVar3;
}
