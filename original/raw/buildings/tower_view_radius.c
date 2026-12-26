#include "../original.h"

// 0040b450
/* View radius in cells of a manned tower: the last occupant's radius plus a height bonus. 0 when
   empty */

int tower_view_radius(T_building *building)

{
  T_object *poVar1;
  int iVar2;
  T_object *poVar3;
  uint uVar4;
  ushort *puVar5;

  iVar2 = 0;
  if ((building->inside != 0) && (unit_type_array_building[4].slots != 0)) {
    puVar5 = building->occupants;
    uVar4 = (uint)unit_type_array_building[4].slots;
    do {
      poVar3 = (T_object *)0x0;
      if (((*puVar5 != 0) && (poVar1 = object_by_id[*puVar5], (poVar1->flags2 & 1) == 0)) &&
         (poVar1->class != 0)) {
        poVar3 = poVar1;
      }
      if (poVar3 != (T_object *)0x0) {
        iVar2 = (int)building->height;
        iVar2 = (uint)person_types[poVar3->model].tower_radius +
                ((int)(((((int)(iVar2 * 0x10000 + (iVar2 / 0x8001 + (iVar2 >> 0x1f) & 0x3ffU)) >> 10
                         ) * 0x32) / 100) * (uint)person_types[poVar3->model].tower_radius) >> 0x10)
        ;
      }
      puVar5 = puVar5 + 1;
      uVar4 = uVar4 - 1;
    } while (uVar4 != 0);
  }
  return iVar2;
}
