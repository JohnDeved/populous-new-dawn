#include "../original.h"

// 004ed640
/* Call the function of the object's class that starts its current state */

void init_object_state(T_object *object)

{
  switch(object->class) {
  case 1:
    init_person_state((T_person *)object);
    return;
  case 2:
    init_building_state((T_building *)object);
    return;
  case 3:
    init_creature_state(object);
    return;
  case 4:
    init_vehicle_state((T_vehicle *)object);
    return;
  case 5:
    init_scenery_state((T_scenery *)object);
    return;
  case 6:
    init_general_state(object);
    return;
  case 7:
    init_effect_state(object);
    return;
  case 8:
    init_shot_state(object);
    return;
  case 9:
    init_building_plan_state((T_building_plan *)object);
    return;
  case 10:
    init_internal_object_state(object);
    return;
  case 0xb:
    init_spell_state(object);
  }
  return;
}
