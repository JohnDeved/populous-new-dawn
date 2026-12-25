#include "../original.h"

// 00408d20
/* Population value of occupants who can still be trained; 0 if too few. */

int training_occupant_weight(T_building *building)

{
  byte bVar1;
  T_object *poVar2;
  int iVar3;
  uint uVar4;
  T_object *poVar5;
  int iVar6;
  ushort *puVar7;

  iVar6 = 0;
  iVar3 = 0;
  if (building->inside != 0) {
    bVar1 = building->model;
    if (unit_type_array_building[bVar1].slots != 0) {
      puVar7 = building->occupants;
      uVar4 = (uint)unit_type_array_building[bVar1].slots;
      do {
        poVar5 = (T_object *)0x0;
        if (((*puVar7 != 0) && (poVar2 = object_by_id[*puVar7], (poVar2->flags2 & 1) == 0)) &&
           (poVar2->class != 0)) {
          poVar5 = poVar2;
        }
        if (poVar5 != (T_object *)0x0) {
          if (unit_type_array_building[bVar1].product != poVar5->model) {
            iVar6 = iVar6 + (short)person_types[poVar5->model].population_value;
          }
        }
        puVar7 = puVar7 + 1;
        uVar4 = uVar4 - 1;
      } while (uVar4 != 0);
    }
    if ((short)person_types[unit_type_array_building[bVar1].product].population_value <= iVar6) {
      iVar3 = iVar6;
    }
  }
  return iVar3;
}
