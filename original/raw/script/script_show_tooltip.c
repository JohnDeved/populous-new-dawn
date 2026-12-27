#include "../original.h"

// 00490c40
/* Command 1195: show a tooltip, for kinds 0 and 1 of a stone head or building in a cell */

void script_show_tooltip(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort *puVar1;
  uint uVar2;
  uint uVar3;
  uint uVar4;
  uint uVar5;
  undefined2 local_4;

  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar2 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar3 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar4 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  if (uVar4 == 0) {
    uVar4 = 1;
  }
  else if (uVar4 == 1) {
    uVar4 = 2;
  }
  uVar5 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  param_2->code_position = param_2->code_position + 1;
  local_4 = CONCAT11((char)uVar3,(char)uVar2);
  show_fixed_tooltip(uVar4,local_4,uVar5);
  return;
}
