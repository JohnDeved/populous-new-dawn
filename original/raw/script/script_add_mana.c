#include "../original.h"

// 004919e0
/* Command 1138: give a tribe mana */

void script_add_mana(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  uint uVar3;
  T_tribe *tribe;

  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar1 = puVar2[1];
  if ((uVar1 < 0x45e) || (0x461 < uVar1)) {
    uVar3 = script_read_value(param_1,param_2,&param_2->field_base[uVar1].kind);
    tribe = game_state.tribes + uVar3;
  }
  else {
    tribe = (T_tribe *)((uint)uVar1 * 0xc65 + 0x53b0b2);
  }
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar3 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  param_2->code_position = param_2->code_position + 1;
  add_mana(tribe,uVar3);
  return;
}
