#include "../original.h"

// 004baaf0
/* Test whether a plan is a tower plan of another tribe. */

undefined1 is_foreign_tower_plan(T_building_plan *plan,char tribe)

{
  undefined1 uVar1;

  uVar1 = 0;
  if ((plan->building_model == 4) && (plan->tribe != tribe)) {
    uVar1 = 1;
  }
  return uVar1;
}
