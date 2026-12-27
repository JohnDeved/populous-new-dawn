#include "../original.h"

// 004ed700
/* Call the per-turn function of the object's class and stamp the visit */

void step_object(T_object *object)

{
  switch(object->class) {
  case 1:
    step_person((T_person *)object);
    object->visit_stamp = frame_counter;
    return;
  case 2:
    step_building((T_building *)object);
    object->visit_stamp = frame_counter;
    return;
  case 3:
    step_creature(object);
    object->visit_stamp = frame_counter;
    return;
  case 4:
    step_vehicle((T_vehicle *)object);
    object->visit_stamp = frame_counter;
    return;
  case 5:
    step_scenery(object);
    object->visit_stamp = frame_counter;
    return;
  case 6:
    step_general_object(object);
    object->visit_stamp = frame_counter;
    return;
  case 7:
    step_effect(object);
    object->visit_stamp = frame_counter;
    return;
  case 8:
    step_shot(object);
    object->visit_stamp = frame_counter;
    return;
  case 9:
    step_building_plan(object);
    object->visit_stamp = frame_counter;
    return;
  case 10:
    step_internal_object((T_person *)object);
    object->visit_stamp = frame_counter;
    return;
  case 0xb:
    step_spell(object);
  }
  object->visit_stamp = frame_counter;
  return;
}
