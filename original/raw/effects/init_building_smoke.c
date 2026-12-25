#include "../original.h"

// 005119d0
/* Set up building smoke for 96 to 159 turns, starting small */

void init_building_smoke(T_object *object)

{
  byte *pbVar1;
  uint uVar2;
  uint uVar3;

  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 0x3e;
    init_object_state(object);
  }
  uVar3 = game_state.random * 0x24a1 + 0x24df;
  uVar2 = uVar3 >> 0xd;
  game_state.random = uVar2 | uVar3 * 0x80000;
  *(ushort *)&object->field_0x6c = ((ushort)uVar2 & 0x3f) + 0x60;
  *(undefined2 *)&object->field_0x68 = 0x10;
  *(undefined2 *)&object->field_0x6a = 0x10;
  set_object_model(&object->sprite,0x30,0x541);
  pbVar1 = (byte *)((int)&object->render_flags + 1);
  *pbVar1 = *pbVar1 | 2;
  return;
}
