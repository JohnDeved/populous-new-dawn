#include "../original.h"

// 00514c90
/* Set up one light circling the Angel beam */

void init_beam_light(T_object *object)

{
  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 0x39;
    init_object_state(object);
  }
  *(undefined2 *)&object->field_0x6c = 0;
  set_object_model(&object->sprite,0x2f,0x508);
  object->speed = 0;
  *(undefined2 *)&object->draw_stage = 0;
  object->field_0x73 = 0;
  *(undefined2 *)&object->field_0x74 = 0x40;
  object->field_0x72 = 1;
  object->flags3 = object->flags3 | 0x100;
  *(undefined2 *)&object->field_0x76 = 0x200;
  *(undefined2 *)&object->field_0x7a = 0;
  return;
}
