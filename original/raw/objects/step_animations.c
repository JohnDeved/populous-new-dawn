#include "../original.h"

// 004ee770
/* Advance the animation of all objects */

void step_animations(void)

{
  T_object *object;
  T_object *object_00;

  object = objects_active;
  if (((byte)session_flags & 2) == 0) {
    for (; object_00 = secondary_objects_active, object != (T_object *)0x0; object = object->next) {
      step_object_animation(object);
    }
    for (; object_00 != (T_object *)0x0; object_00 = object_00->next) {
      step_object_animation(object_00);
    }
  }
  return;
}
