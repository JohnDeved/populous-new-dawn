#include "../original.h"

// 0040cbf0
/* Let a held morph run again, unless it is a one-off morph */

uint32_t release_animation(T_object *object)

{
  if ((object->render_flags & 0x1000) == 0) {
    object->render_flags = object->render_flags & 0xfbff;
  }
  return;
}
