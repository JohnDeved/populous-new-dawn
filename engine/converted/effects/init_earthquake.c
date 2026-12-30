#include "../original.h"

// 0050d910
/* 120 turns, random direction */

void init_earthquake(T_object *object)

{
  uint uVar1;
  uint uVar2;
  ushort local_6;

  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 0xf;
    init_object_state(object);
  }
  *(undefined2 *)&object->field_0x6c = 0x78;
  local_6 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
  *(ushort *)&object->field_0x72 = local_6;
  uVar2 = game_state.random * 0x24a1 + 0x24df;
  uVar1 = uVar2 >> 0xd;
  game_state.random = uVar1 | uVar2 * 0x80000;
  object->field_0x74 = (byte)uVar1 & 3;
  return;
}
