#include "../original.h"

// 00447580
/* Every 64 turns a lone creature decides by chance whether to look for a herd */

uint decide_creature_herding(T_object *object)

{
  uint uVar1;

  uVar1 = object->counter - 1;
  if (((((uVar1 & 0x3f) == 0) && ((object->field_0x7f & 2) == 0)) &&
      (*(short *)&object->field_0x88 == 0)) && (object->field_0x90 == '\0')) {
    uVar1 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar1 >> 0xd | uVar1 * 0x80000;
    uVar1 = game_state.random / 100;
    if (game_state.random % 100 <
        (uint)(byte)unit_type_creature_ARRAY_005a7848[object->model].field_0x16) {
      *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e | 0x100;
      return uVar1;
    }
    *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e & 0xfffffeff;
  }
  return uVar1;
}
