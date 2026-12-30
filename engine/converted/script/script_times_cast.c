#include "../original.h"

// 00492790
/* Command 1076: times a spell was cast */

void script_times_cast(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  uint uVar3;
  uint uVar4;

  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar1 = puVar2[1];
  if ((uVar1 < 0x45e) || (0x461 < uVar1)) {
    uVar3 = script_read_value(param_1,param_2,&param_2->field_base[uVar1].kind);
  }
  else {
    uVar3 = uVar1 - 0x45e;
  }
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar4 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar1 = puVar2[1];
  param_2->code_position = puVar2 + 2;
  param_2->variables[param_2->field_base[uVar1].value] =
       (uint)*(byte *)(uVar3 * 0xc65 + 0x89ddee + uVar4);
  return;
}
