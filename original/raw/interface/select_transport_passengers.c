#include "../original.h"

// 004e31f0
/* Select or deselect everyone in a vehicle; return the number selected and the first one. */

int select_transport_passengers(T_vehicle *vehicle,char select,T_person **first)

{
  T_person *ppVar1;
  ushort *puVar2;
  int iVar3;
  T_person *ppVar4;
  int iVar5;
  T_person *local_4;

  iVar3 = 0;
  local_4 = (T_person *)0x0;
  iVar5 = (int)unit_type_array_vehicle[vehicle->model].seats;
  if (0 < iVar5) {
    puVar2 = vehicle->seats;
    do {
      ppVar4 = (T_person *)0x0;
      if (((*puVar2 != 0) && (ppVar1 = (T_person *)object_by_id[*puVar2], (ppVar1->flags2 & 1) == 0))
         && (ppVar1->class != 0)) {
        ppVar4 = ppVar1;
      }
      if (ppVar4 != (T_person *)0x0) {
        if (select == '\0') {
          mark_person_selected(ppVar4,0,0);
        }
        else if ((ppVar4->flags4 & 0x80) == 0) {
          iVar3 = iVar3 + 1;
          mark_person_selected(ppVar4,1,0);
          if (local_4 == (T_person *)0x0) {
            local_4 = ppVar4;
          }
        }
      }
      puVar2 = puVar2 + 1;
      iVar5 = iVar5 + -1;
    } while (iVar5 != 0);
  }
  if (first != (T_person **)0x0) {
    *first = local_4;
  }
  return iVar3;
}
