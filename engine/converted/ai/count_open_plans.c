#include "../original.h"

// 004f2720
/* Count building plans of a tribe whose building does not exist yet */

int count_open_plans(T_tribe *tribe)

{
  T_object *poVar1;
  int iVar2;

  iVar2 = 0;
  for (poVar1 = objects_active; poVar1 != (T_object *)0x0; poVar1 = poVar1->next) {
    if (((poVar1->class == 9) && (tribe->index == poVar1->tribe)) &&
       (*(short *)&poVar1->field_0x92 == 0)) {
      iVar2 = iVar2 + 1;
    }
  }
  return iVar2;
}
