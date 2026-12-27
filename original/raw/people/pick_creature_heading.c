#include "../original.h"

// 00446ef0
/* Turn a creature to a random angle and set the time until the next change */

void pick_creature_heading(T_object *object)

{
  uint uVar1;
  uint uVar2;

  uVar2 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
  *(short *)&object->field_0x84 =
       (short)((int)(uint)*(ushort *)&unit_type_creature_ARRAY_005a7848[object->model].field_0x10 >>
              1) +
       (short)(game_state.random %
              (uint)*(ushort *)&unit_type_creature_ARRAY_005a7848[object->model].field_0x10);
  uVar2 = game_state.random * 0x24a1 + 0x24df;
  uVar1 = uVar2 >> 0xd;
  game_state.random = uVar1 | uVar2 * 0x80000;
  release_route(object);
  uVar2 = object->flags2;
  object->flags2 = uVar2 | 0x80;
  object->flags2 = uVar2 | 0x1080;
  object->turn_to_x = (ushort)uVar1 & 0x7ff;
  return;
}
