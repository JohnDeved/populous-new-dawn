#include "../original.h"

// 00490150
/* Command 1115: one shot of a spell for a tribe */

void script_give_shot(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  uint spell;
  uint tribe;

  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  spell = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar1 = puVar2[1];
  if ((uVar1 < 0x45e) || (0x461 < uVar1)) {
    tribe = script_read_value(param_1,param_2,&param_2->field_base[uVar1].kind);
  }
  else {
    tribe = uVar1 - 0x45e;
  }
  param_2->code_position = param_2->code_position + 1;
  add_to_spell_stock(spell,tribe,1);
  return;
}
