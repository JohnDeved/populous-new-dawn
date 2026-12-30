#include "../original.h"

// 00490fa0
/* Command 1167: how many people a tribe has lost to enemy Preachers */

void script_count_converted_away(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  T_script_field *psVar3;
  uint uVar4;
  int iVar5;
  ushort *puVar6;

  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar1 = puVar2[1];
  if ((uVar1 < 0x45e) || (0x461 < uVar1)) {
    uVar4 = script_read_value(param_1,param_2,&param_2->field_base[uVar1].kind);
  }
  else {
    uVar4 = uVar1 - 0x45e;
  }
  puVar2 = param_2->code_position;
  puVar6 = puVar2 + 1;
  psVar3 = param_2->field_base;
  param_2->code_position = puVar6;
  uVar1 = *puVar6;
  param_2->code_position = puVar2 + 2;
  iVar5 = get_people_lost_to_conversion(game_state.tribes + uVar4);
  param_2->variables[psVar3[uVar1].value] = iVar5;
  return;
}
