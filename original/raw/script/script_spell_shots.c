#include "../original.h"

// 00492860
/* Command 1077: one-shot uses a tribe holds */

void script_spell_shots(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  T_script_field *psVar3;
  byte bVar4;
  uint tribe_num;
  uint spell_type;
  undefined3 extraout_var;
  ushort *puVar5;

  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar1 = puVar2[1];
  if ((uVar1 < 0x45e) || (0x461 < uVar1)) {
    tribe_num = script_read_value(param_1,param_2,&param_2->field_base[uVar1].kind);
  }
  else {
    tribe_num = uVar1 - 0x45e;
  }
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  spell_type = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  puVar5 = puVar2 + 1;
  psVar3 = param_2->field_base;
  param_2->code_position = puVar5;
  uVar1 = *puVar5;
  param_2->code_position = puVar2 + 2;
  bVar4 = get_spell_stock(tribe_num,spell_type);
  param_2->variables[psVar3[uVar1].value] = CONCAT31(extraout_var,bVar4);
  return;
}
