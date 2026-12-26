#include "../original.h"

// 004a7b60
/* Set scenery on fire, or set the time left of an existing flame. */

void ignite_scenery(T_object *object,char keep,short turns)

{
  if (object->class == 5) {
    if (object->model == 10) {
      object->field_0x90 = object->field_0x90 | 4;
      *(short *)&object->field_0x7c = turns;
    }
    else {
      if (((object->field_0x90 & 4) == 0) && ((object->flags2 & 0x100000) == 0)) {
        empty_unit_function(object);
        object->state = 5;
        init_object_state(object);
      }
      if (0 < turns) {
        *(short *)&object->field_0x7c = turns;
      }
      if (keep != '\0') {
        object->field_0x90 = object->field_0x90 | 2;
        return;
      }
    }
  }
  return;
}
