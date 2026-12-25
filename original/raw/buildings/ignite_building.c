#include "../original.h"

// 00408cb0
/* Set a building on fire if it can burn, and note the attacker. */

uint32_t ignite_building(T_building *building,char param_2)

{
  if (((unit_type_array_building[building->model].flags & 0x10000) == 0) && (building->state != 4))
  {
    if ((building->flags2 & 0x100000) == 0) {
      empty_unit_function(building);
      building->state = 4;
      init_object_state((T_object *)building);
    }
    if (param_2 != -1) {
      building->attacker = param_2;
    }
  }
  return;
}
