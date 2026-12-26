#include "../original.h"

// 00447620
/* Every 8 turns join the highest ranked leader of the same model that has room */

void join_creature_herd(T_object *object)

{
  T_object *poVar1;
  uint uVar2;
  byte bVar3;
  T_object *local_4;

  bVar3 = 0;
  if ((object->counter & 7) == 0) {
    for (poVar1 = creatures_by_model[object->model]; poVar1 != (T_object *)0x0;
        poVar1 = poVar1->next_in_list) {
      if ((((poVar1 != object) && (bVar3 < (byte)poVar1->field_0x8e)) &&
          ((byte)poVar1->field_0x90 < (byte)poVar1->field_0x8f)) &&
         (*(short *)&poVar1->field_0x88 == 0)) {
        local_4 = poVar1;
        bVar3 = poVar1->field_0x8e;
      }
    }
    if (bVar3 != 0) {
      *(ushort *)&object->field_0x88 = local_4->id;
      local_4->field_0x90 = local_4->field_0x90 + '\x01';
      *(uint *)&local_4->field_0x7e = *(uint *)&local_4->field_0x7e | 0x200;
      uVar2 = *(uint *)&object->field_0x7e;
      *(uint *)&object->field_0x7e = uVar2 | 0x200;
      *(uint *)&object->field_0x7e = uVar2 & 0xfffffeff | 0x200;
    }
  }
  return;
}
