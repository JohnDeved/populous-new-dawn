#include "../original.h"

// 004f1530
/* Keep an object at the height of the object it is linked to; delete it when that one is gone */

void follow_linked_object(int param_1,ushort *param_2)

{
  T_object *poVar1;
  T_object *poVar2;

  if (*param_2 != 0) {
    poVar1 = object_by_id[*param_2];
    poVar2 = (T_object *)0x0;
    if (((poVar1->flags2 & 1) == 0) && (poVar1->class != 0)) {
      poVar2 = poVar1;
    }
    if (poVar2 != (T_object *)0x0) {
      *(short *)(param_1 + 0x41) = *(short *)(param_1 + 0x1c) + poVar2->support_height;
      return;
    }
    *param_2 = 0;
    *(uint *)(param_1 + 0xc) = *(uint *)(param_1 + 0xc) & 0xffefffff;
    delete_object(param_1);
  }
  return;
}
