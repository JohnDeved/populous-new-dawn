#include "../original.h"

// 004b9cc0
/* Give a person a free builder slot of a plan; returns whether he has one. */

undefined4 assign_builder(T_person *person,T_building_plan *plan)

{
  ushort uVar1;
  undefined4 uVar2;
  int iVar3;
  ushort *puVar4;
  uint uVar5;

  uVar2 = 0;
  iVar3 = 0;
  uVar5 = (uint)unit_type_array_building[plan->building_model].builders_maximum;
  if (uVar5 != 0) {
    puVar4 = plan->builders;
    do {
      if ((*puVar4 != 0) && (*puVar4 == person->id)) {
        uVar2 = 1;
        break;
      }
      puVar4 = puVar4 + 1;
      iVar3 = iVar3 + 1;
    } while (iVar3 < (int)uVar5);
  }
  if (((char)uVar2 == '\0') && (iVar3 = 0, uVar5 != 0)) {
    puVar4 = plan->builders;
    while (*puVar4 != 0) {
      puVar4 = puVar4 + 1;
      iVar3 = iVar3 + 1;
      if ((int)uVar5 <= iVar3) {
        return uVar2;
      }
    }
    uVar1 = person->id;
    plan->builders[iVar3] = uVar1;
    uVar2 = CONCAT31((int3)(CONCAT22((short)((uint)person >> 0x10),uVar1) >> 8),1);
    plan->worker_count = plan->worker_count + 1;
  }
  return uVar2;
}
