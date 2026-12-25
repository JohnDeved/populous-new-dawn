#include "../original.h"

// 00479840
/* Set up the Mission 5 statue that becomes an Angel */

void init_angel_statue(T_object *param_1)

{
  if (((byte)session_flags & 8) != 0) {
    delete_object(param_1);
    return;
  }
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 0x4c;
    init_object_state(param_1);
  }
  param_1->substate = 0;
  param_1->flags2 = param_1->flags2 | 0x40000000;
  return;
}
