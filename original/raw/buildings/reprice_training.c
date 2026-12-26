#include "../original.h"

// 0040bbe0
/* Set the training cost again from the occupants still to be trained. */

void reprice_training(T_building *building)

{
  byte bVar1;
  T_object *poVar2;
  int iVar3;
  int iVar4;
  uint uVar5;
  ushort *puVar6;
  T_object *poVar7;
  struct __attribute__((packed)) { int local_c; int local_8; uint local_4; } frame_c;

  bVar1 = building->model;
  frame_c.local_c = 0;
  frame_c.local_4 = (uint)unit_type_array_building[bVar1].product;
  frame_c.local_8 = (int)(short)person_types[frame_c.local_4].population_value;
  iVar4 = 0;
  iVar3 = 0;
  if (building->inside != 0) {
    if (unit_type_array_building[bVar1].slots != 0) {
      puVar6 = building->occupants;
      uVar5 = (uint)unit_type_array_building[bVar1].slots;
      do {
        poVar7 = (T_object *)0x0;
        if (((*puVar6 != 0) && (poVar2 = object_by_id[*puVar6], (poVar2->flags2 & 1) == 0)) &&
           (poVar2->class != 0)) {
          poVar7 = poVar2;
        }
        if ((poVar7 != (T_object *)0x0) && (poVar7->model != unit_type_array_building[bVar1].product))
        {
          iVar4 = iVar4 + (short)person_types[poVar7->model].population_value;
        }
        puVar6 = puVar6 + 1;
        uVar5 = uVar5 - 1;
      } while (uVar5 != 0);
    }
    if (frame_c.local_8 <= iVar4) {
      iVar3 = iVar4;
    }
  }
  training_cost(building,&frame_c.local_c,frame_c.local_4,iVar3 / frame_c.local_8);
  if (0xffff < frame_c.local_c) {
    frame_c.local_c = 0xffff;
  }
  building->training_cost = (ushort)frame_c.local_c;
  return;
}
