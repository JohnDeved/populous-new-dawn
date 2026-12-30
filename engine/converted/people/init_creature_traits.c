#include "../original.h"

// 004480b0
/* WARNING: Removing unreachable block (ram,0x00448116) */
/* WARNING: Removing unreachable block (ram,0x0044817e) */
/* Draw a creature's food, water, herd rank and herd size; no cell reserved */

void init_creature_traits(T_object *object)

{
  byte bVar1;
  uint uVar2;
  uint uVar3;

  uVar2 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
  *(ushort *)&object->field_0x8a =
       *(ushort *)&unit_type_creature_ARRAY_005a7848[object->model].field_0xa +
       (short)(game_state.random %
              (uint)((int)(uint)*(ushort *)
                                 &unit_type_creature_ARRAY_005a7848[object->model].field_0xa >> 1));
  uVar2 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
  *(ushort *)&object->field_0x8c =
       *(ushort *)&unit_type_creature_ARRAY_005a7848[object->model].field_0xc +
       (short)(game_state.random %
              (uint)((int)(uint)*(ushort *)
                                 &unit_type_creature_ARRAY_005a7848[object->model].field_0xc >> 1));
  uVar3 = game_state.random * 0x24a1 + 0x24df;
  uVar2 = uVar3 >> 0xd;
  game_state.random = uVar2 | uVar3 * 0x80000;
  object->field_0x8e = (char)uVar2;
  bVar1 = unit_type_creature_ARRAY_005a7848[object->model].field_0x19;
  *(undefined4 *)&object->field_0x7a = 0xffffffff;
  object->field_0x8f = (char)(((uint)bVar1 * (uVar2 & 0xff)) / 100);
  return;
}
