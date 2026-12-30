#include "../original.h"

// 00438950
/* Return the living object an order points at, or null */

T_object * order_target_object(T_order *order)

{
  T_object *poVar1;
  T_object *poVar2;

  poVar2 = (T_object *)0x0;
  if ((order_types[order->command].flags & 4) == 0) {
    if ((order_types[order->command].flags & 0x242) != 0) {
      poVar2 = (T_object *)0x0;
      if (((order->a != 0) && (poVar1 = object_by_id[order->a], (poVar1->flags2 & 1) == 0)) &&
         (poVar1->class != 0)) {
        poVar2 = poVar1;
      }
    }
  }
  else if (((order->a != 0) && (poVar1 = object_by_id[order->a], (poVar1->flags2 & 1) == 0)) &&
          (poVar1->class != 0)) {
    return poVar1;
  }
  return poVar2;
}
