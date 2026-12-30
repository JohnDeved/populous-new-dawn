#include "../original.h"

// 0040b130
/* Remove a plan and its building after the last wood is gone */

void destroy_plan_and_building(int param_1,T_object *object)

{
  if (param_1 != 0) {
    mark_ruined_ground(param_1);
    delete_object(param_1);
  }
  if (object != (T_object *)0x0) {
    add_tribe_statistic(object->tribe,7,1);
    delete_object(object);
  }
  return;
}
