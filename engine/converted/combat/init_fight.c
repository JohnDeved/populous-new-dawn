#include "../original.h"

// 005185d0
/* Set up a fight object (class 10 model 8), winner unset */

void init_fight(T_object *param_1)

{
  insert_object_in_cell(param_1,&param_1->x);
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 8;
    init_object_state(param_1);
  }
  param_1->substate = 0;
  param_1->flags2 = param_1->flags2 | 0x40000000;
  param_1->field_0x6b = 0xff;
  *(byte *)&param_1->render_flags = (byte)param_1->render_flags | 0x10;
  return;
}
