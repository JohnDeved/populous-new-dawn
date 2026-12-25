#include "../original.h"

// 00446e40
/* State 17: stop, then set a person's life to 0 or delete other prey */

uint32_t init_creature_kill(T_object *object)

{
  T_object *poVar1;
  uint uVar2;
  T_object *poVar3;

  uVar2 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
  poVar3 = (T_object *)0x0;
  *(short *)&object->field_0x84 = (short)((ulonglong)game_state.random % 0xf) + 0xf;
  object->speed = 0;
  if (((*(ushort *)&object->field_0x86 != 0) &&
      (poVar1 = object_by_id[*(ushort *)&object->field_0x86], (poVar1->flags2 & 1) == 0)) &&
     (poVar1->class != 0)) {
    poVar3 = poVar1;
  }
  if (poVar3 != (T_object *)0x0) {
    if (poVar3->class == 1) {
      *(undefined2 *)&poVar3->field_0x6e = 0;
      *(int *)(*(int *)(unit_type_creature_ARRAY_005a7848 + object->model) + 0x18) =
           *(int *)(*(int *)(unit_type_creature_ARRAY_005a7848 + object->model) + 0x18) + 1;
      return;
    }
    delete_object(poVar3);
  }
  return;
}
