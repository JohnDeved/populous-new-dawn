#include "../original.h"

// 00491c30
/* Command 1131: uses left of the trigger in a cell */

void script_trigger_uses(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  T_script_field *psVar3;
  uint uVar4;
  uint uVar5;
  int iVar6;
  ushort *puVar7;

  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar4 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar5 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  puVar7 = puVar2 + 1;
  psVar3 = param_2->field_base;
  param_2->code_position = puVar7;
  uVar1 = *puVar7;
  param_2->code_position = puVar2 + 2;
  iVar6 = trigger_uses_left(uVar4,uVar5);
  param_2->variables[psVar3[uVar1].value] = iVar6;
  return;
}
