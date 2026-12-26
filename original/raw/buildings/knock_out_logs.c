#include "../original.h"

// 004980a0
/* Turn up to n x 100 wood of a building into loose logs */

void knock_out_logs(T_building *param_1,int param_2)

{
  T_building_plan *pbVar1;
  T_object *poVar2;
  int iVar3;
  int iVar4;
  T_building_plan *plan;

  plan = (T_building_plan *)0x0;
  ensure_repair_plan(param_1);
  if (((param_1->plan != 0) &&
      (pbVar1 = (T_building_plan *)object_by_id[param_1->plan], (pbVar1->flags2 & 1) == 0)) &&
     (pbVar1->class != 0)) {
    plan = pbVar1;
  }
  if (plan != (T_building_plan *)0x0) {
    iVar3 = (int)plan->timber;
    iVar4 = 0;
    if (0 < param_2) {
      do {
        if (iVar3 < 1) break;
        poVar2 = create_object(5,0xb,0xff,(T_position *)&param_1->x);
        if (poVar2 != (T_object *)0x0) {
          iVar3 = iVar3 + -100;
          change_plan_timber(plan,-100);
        }
        iVar4 = iVar4 + 1;
      } while (iVar4 < param_2);
    }
    if (plan->timber < 1) {
      destroy_plan_and_building((int)plan,(T_object *)param_1);
    }
  }
  return;
}
