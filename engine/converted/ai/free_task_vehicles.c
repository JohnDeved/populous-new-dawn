#include "../original.h"

// 004f24d0
/* Free all of a tribe's vehicles reserved by a task slot + 1 */

void free_task_vehicles(T_tribe *tribe,uint param_2)

{
  sbyte sVar1;
  T_object *poVar2;

  sVar1 = tribe->index;
  for (poVar2 = objects_active; poVar2 != (T_object *)0x0; poVar2 = poVar2->next) {
    if (((poVar2->class == 4) && (poVar2->tribe == sVar1)) && ((byte)poVar2->field_0xa2 == param_2))
    {
      poVar2->field_0xa2 = 0;
    }
  }
  return;
}
