#include "../original.h"

// 00478c00
/* Set up the effect that stores an island */

void init_store_island(T_object *param_1)

{
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 0x4a;
    init_object_state(param_1);
  }
  return;
}
