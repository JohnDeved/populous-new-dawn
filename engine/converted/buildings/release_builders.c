#include "../original.h"

// 004ba940
/* Stop all builders of a plan */

void release_builders(int param_1)

{
  T_object *poVar1;
  T_object *object;
  int iVar2;
  ushort *puVar3;

  iVar2 = 0x14;
  puVar3 = (ushort *)(param_1 + 0x6a);
  do {
    object = (T_object *)0x0;
    if (((*puVar3 != 0) && (poVar1 = object_by_id[*puVar3], (poVar1->flags2 & 1) == 0)) &&
       (poVar1->class != 0)) {
      object = poVar1;
    }
    if ((object != (T_object *)0x0) && ((object->flags2 & 0x100000) == 0)) {
      object->field_0x7d = object->state;
      empty_unit_function(object);
      object->state = 0x23;
      init_object_state(object);
    }
    puVar3 = puVar3 + 1;
    iVar2 = iVar2 + -1;
  } while (iVar2 != 0);
  return;
}
