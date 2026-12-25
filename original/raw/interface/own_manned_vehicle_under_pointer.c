#include "pointed.h"

// 004ff1d0
/* Condition: own vehicle whose first passenger is not selected */
int own_manned_vehicle_under_pointer(void)
{
  if (pointer_tool != NO_TOOL && pointer_tool != PEOPLE_TOOL) return 0;
  T_object *vehicle = own_vehicle();
  if (!vehicle) return 0;
  T_person *first = (T_person *)living(PART(*vehicle, 0x7a, 2));
  return !first || !(first->selection_flags & 0x80);
}
