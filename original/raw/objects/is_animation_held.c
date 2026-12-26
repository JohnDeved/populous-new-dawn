#include "../original.h"

// 0040cc10
/* True while hold_animation is in force */

undefined4 is_animation_held(T_object *object)

{
  if (((object->render_flags & 0x400) != 0) && ((object->render_flags & 0x800) == 0)) {
    return 1;
  }
  return 0;
}
