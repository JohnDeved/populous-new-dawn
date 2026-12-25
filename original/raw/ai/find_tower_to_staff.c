#include "../original.h"

// 004f5f70
/* First built Tower with a free place, or a non-Firewarrior if Firewarriors exist */

T_building * find_tower_to_staff(T_tribe *tribe)

{
  T_building *pbVar1;
  T_object *poVar2;
  ushort *puVar3;
  T_object *poVar4;
  int iVar5;

  pbVar1 = tribe->buildings;
  do {
    if (pbVar1 == (T_building *)0x0) {
      return (T_building *)0x0;
    }
    if ((pbVar1->model == 4) && (pbVar1->state != 1)) {
      if ((int)pbVar1->inside < (int)(uint)unit_type_array_building[4].slots) {
        return pbVar1;
      }
      if ((0 < (short)tribe->people_by_model[6]) &&
         (iVar5 = 0, unit_type_array_building[4].slots != 0)) {
        puVar3 = pbVar1->occupants;
        do {
          poVar4 = (T_object *)0x0;
          if (((*puVar3 != 0) && (poVar2 = object_by_id[*puVar3], (poVar2->flags2 & 1) == 0)) &&
             (poVar2->class != 0)) {
            poVar4 = poVar2;
          }
          if ((poVar4 != (T_object *)0x0) && (poVar4->model != 6)) {
            return pbVar1;
          }
          puVar3 = puVar3 + 1;
          iVar5 = iVar5 + 1;
        } while (iVar5 < (int)(uint)unit_type_array_building[4].slots);
      }
    }
    pbVar1 = (T_building *)pbVar1->next_in_list;
  } while( true );
}
