#include "../original.h"

// 00490e40
/* Command 1192: Angels of a tribe */

void script_count_angels(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  uint uVar3;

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
  uVar1 = puVar2[1];
  param_2->code_position = puVar2 + 2;
  param_2->variables[param_2->field_base[uVar1].value] =
       (int)(short)game_state.tribes[uVar3].people_by_model[8];
  return;
}
