#include "../original.h"

// 00510c60
/* Remove a swarm and its insects */

void remove_swarm(T_object *param_1)

{
  T_object *poVar1;

  poVar1 = object_by_id[*(ushort *)&param_1->field_0x6e];
  if (object_by_id[0] < poVar1) {
    do {
      delete_object(poVar1);
      poVar1 = object_by_id[*(ushort *)&poVar1->field_0x6e];
    } while (object_by_id[0] < poVar1);
  }
  remove_object(param_1);
  return;
}
