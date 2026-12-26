#include "../original.h"

// 005121c0
/* Set up the Angel spell */

void init_angel_spell(T_object *object)

{
  ushort local_2;

  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 0x14;
    init_object_state(object);
  }
  *(undefined2 *)&object->field_0x6c = 0;
  play_sound(object,0xac,0);
  *(undefined2 *)&object->field_0x76 = 0x100;
  object->field_0x75 = 3;
  object->field_0x74 = 1;
  local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
  *(ushort *)&object->field_0x72 = local_2;
  return;
}
