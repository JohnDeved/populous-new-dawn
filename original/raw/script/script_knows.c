#include "../original.h"

// 00492500
/* Command 1098: does the own tribe know a spell or building */

void script_knows(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  T_script_field *psVar2;
  char cVar3;
  uint spell_type;
  undefined3 extraout_var;
  int iVar4;
  ushort *puVar5;
  ushort *puVar6;
  int local_4;

  puVar6 = param_2->code_position;
  puVar5 = puVar6 + 1;
  param_2->code_position = puVar5;
  uVar1 = *puVar5;
  if (uVar1 == 1099) {
    local_4 = 0xb;
  }
  else if (uVar1 == 0x44c) {
    local_4 = 2;
  }
  puVar6 = puVar6 + 2;
  param_2->code_position = puVar6;
  spell_type = script_read_value(param_1,param_2,&param_2->field_base[*puVar6].kind);
  puVar6 = param_2->code_position;
  param_2->code_position = puVar6 + 1;
  uVar1 = puVar6[1];
  param_2->code_position = puVar6 + 2;
  psVar2 = param_2->field_base;
  if (local_4 == 0xb) {
    cVar3 = spell_payment_type(spell_type,(int)param_1->index);
    iVar4 = CONCAT31(extraout_var,cVar3);
  }
  else {
    iVar4 = building_permission();
  }
  if ((iVar4 != 3) && (iVar4 != 2)) {
    param_2->variables[psVar2[uVar1].value] = 0;
    return;
  }
  param_2->variables[psVar2[uVar1].value] = 1;
  return;
}
