#include "../original.h"

// 004b81e0
/* Run one turn of a plan, with or without a building on it. */

void step_building_plan(T_object *object)

{
  step_attack_reservation(object);
  if (object->state == 1) {
    step_unbuilt_plan((T_building_plan *)object);
    return;
  }
  if (object->state != 2) {
    return;
  }
  step_construction_crew(object);
  return;
}
