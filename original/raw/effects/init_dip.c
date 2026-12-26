#include "../original.h"

// 00513b40
/* Land-shaping tool: wide dip */

void init_dip(T_object *object)

{
  ushort local_2;

  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 0x29;
    init_object_state(object);
  }
  *(undefined2 *)&object->field_0x6c = 0x1e;
  *(undefined2 *)&object->field_0x76 = 0x80;
  object->field_0x75 = 8;
  object->field_0x74 = 0xff;
  local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
  *(ushort *)&object->field_0x72 = local_2;
  return;
}
