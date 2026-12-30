#include "../original.h"

// 00478c30
/* Set up the effect that makes the stored island rise */

void init_rising_island(T_object *param_1)

{
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 0x4b;
    init_object_state(param_1);
  }
  param_1->substate = 0;
  param_1->flags2 = param_1->flags2 | 0x40000000;
  return;
}
