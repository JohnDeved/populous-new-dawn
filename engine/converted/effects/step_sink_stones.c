#include "../original.h"

// 00515110
/* Sink one reincarnation stone of a tribe every 8 turns */

void step_sink_stones(T_object *object)

{
  undefined1 *puVar1;
  ushort uVar2;
  T_object *poVar3;
  T_object *poVar4;

  if ((object->counter & 7) == 0) {
    uVar2 = *(ushort *)
             ((uint)object->substate * 0xc65 + 0x89dbd5 + *(short *)&object->field_0x70 * 2);
    poVar4 = (T_object *)0x0;
    if (((uVar2 != 0) && (poVar3 = object_by_id[uVar2], (poVar3->flags2 & 1) == 0)) &&
       (poVar3->class != 0)) {
      poVar4 = poVar3;
    }
    if (poVar4 != (T_object *)0x0) {
      poVar4->substate = 2;
      poVar4->flags2 = poVar4->flags2 | 0x40000000;
    }
    puVar1 = &object->field_0x70;
    *(short *)puVar1 = *(short *)puVar1 + -1;
    if (*(short *)puVar1 < 0) {
      remove_object(object);
    }
  }
  return;
}
