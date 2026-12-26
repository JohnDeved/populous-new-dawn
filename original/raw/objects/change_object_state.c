#include "../original.h"

// 00401b10
/* Change an object's state unless it is locked (flags2 0x100000), and set the state up */

void change_object_state(T_object *object,byte state)

{
  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = state;
    init_object_state(object);
  }
  return;
}
