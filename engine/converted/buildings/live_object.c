#include "../original.h"

// 004077e0
/* Object of an id, or null when it is deleted */

T_object * live_object(ushort param_1)

{
  T_object *poVar1;
  T_object *poVar2;

  poVar2 = (T_object *)0x0;
  if (((param_1 != 0) && (poVar1 = object_by_id[param_1], (poVar1->flags2 & 1) == 0)) &&
     (poVar1->class != 0)) {
    poVar2 = poVar1;
  }
  return poVar2;
}
