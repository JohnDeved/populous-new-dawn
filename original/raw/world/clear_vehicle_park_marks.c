#include "../original.h"

// 004f7660
/* Clear a computer tribe's mark on vehicles picked for parking (bit tribe + 3 of vehicle+0x92) */

void clear_vehicle_park_marks(T_tribe *tribe)

{
  T_object *poVar1;

  for (poVar1 = objects_active; poVar1 != (T_object *)0x0; poVar1 = poVar1->next) {
    if (poVar1->class == 4) {
      *(uint *)&poVar1->field_0x92 =
           *(uint *)&poVar1->field_0x92 & ~(1 << (tribe->index + 3U & 0x1f));
    }
  }
  return;
}
