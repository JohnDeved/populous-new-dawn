#include "../original.h"

// 004ed580
/* Call the setup function of the object's class and mark the object as set up */

void init_object_type(T_object *object)

{
  switch(object->class) {
  case 1:
    init_person(object);
    break;
  case 2:
    init_building((T_building *)object);
    break;
  case 3:
    init_creature(object);
    break;
  case 4:
    init_vehicle((T_vehicle *)object);
    break;
  case 5:
    init_scenery(object);
    break;
  case 6:
    init_general_object(object);
    break;
  case 7:
    init_effect(object);
    break;
  case 8:
    init_shot(object);
    break;
  case 9:
    init_building_plan(object);
    break;
  case 10:
    init_internal_object(object);
    break;
  case 0xb:
    init_spell(object);
  }
  object->flags4 = object->flags4 | 0x20000000;
  object->flags3 = object->flags3 | 4;
  object->visit_stamp = frame_counter;
  return;
}
