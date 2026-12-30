#include "../original.h"

// 00491690
/* Command 1162: tribe whose Shaman and Towers the computer strikes with Lightning */

void script_set_spell_target_tribe(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  byte bVar3;
  uint uVar4;

  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar1 = puVar2[1];
  if ((uVar1 < 0x45e) || (0x461 < uVar1)) {
    uVar4 = script_read_value(param_1,param_2,&param_2->field_base[uVar1].kind);
    bVar3 = (byte)uVar4;
  }
  else {
    bVar3 = (char)uVar1 + 0xa2;
  }
  param_2->code_position = param_2->code_position + 1;
  param_1->spell_target_tribe = bVar3;
  return;
}
