#include "../original.h"

// 004ba1b0
/* Remove builders from a plan who are dead or no longer work there. */

void prune_builders(T_building_plan *plan)

{
  byte bVar1;
  ushort uVar2;
  ushort uVar3;
  T_object *poVar4;
  bool bVar5;
  int iVar6;
  ushort *puVar7;
  T_object *poVar8;

  uVar2 = plan->id;
  bVar1 = plan->worker_count;
  if (bVar1 != 0) {
    iVar6 = 0;
    if (bVar1 != 0) {
      puVar7 = plan->builders;
      do {
        uVar3 = *puVar7;
        if (uVar3 != 0) {
          iVar6 = iVar6 + 1;
          bVar5 = false;
          poVar8 = (T_object *)0x0;
          if ((((uVar3 != 0) && (poVar4 = object_by_id[uVar3], (poVar4->flags2 & 1) == 0)) &&
              (poVar4->class != 0)) && (0 < *(short *)&poVar4->field_0x6e)) {
            poVar8 = poVar4;
          }
          if ((poVar8 == (T_object *)0x0) || (poVar8->state != 10)) {
LAB_004ba231:
            bVar5 = true;
          }
          else if ((*(ushort *)&poVar8->field_0x89 != uVar2) || (plan->tribe != poVar8->tribe))
          goto LAB_004ba231;
          if (bVar5) {
            *puVar7 = 0;
            plan->worker_count = plan->worker_count - 1;
          }
        }
        puVar7 = puVar7 + 1;
      } while (iVar6 < (int)(uint)bVar1);
    }
  }
  return;
}
