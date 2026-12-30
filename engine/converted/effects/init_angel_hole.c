#include "../original.h"

// 00514970
/* Set up the hole under the falling beam */

void init_angel_hole(T_object *object)

{
  ushort local_2;

  play_sound(object,0xda,0);
  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 0x38;
    init_object_state(object);
  }
  *(undefined2 *)&object->field_0x6c = 0;
  *(undefined2 *)&object->field_0x76 = 0x40;
  local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
  object->field_0x75 = 1;
  *(ushort *)&object->field_0x72 = local_2;
  object->field_0x74 = 1;
  return;
}
