#include "../original.h"

// 00491cd0
/* Command 1130: count guarded places, the helper objects of guard order 11, near a cell */

void script_count_guarded_places(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  T_script_field *psVar3;
  uint uVar4;
  uint uVar5;
  uint radius;
  int iVar6;
  ushort *puVar7;

  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar4 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar5 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  radius = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  puVar7 = puVar2 + 1;
  psVar3 = param_2->field_base;
  param_2->code_position = puVar7;
  uVar1 = *puVar7;
  param_2->code_position = puVar2 + 2;
  iVar6 = count_guarded_places_near((byte)uVar4,(byte)uVar5,radius);
  param_2->variables[psVar3[uVar1].value] = iVar6;
  return;
}
