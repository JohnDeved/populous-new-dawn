#include "../original.h"

// 00492680
/* Command 1068: count people of a tribe, or wild ones, in cells around a marker */

void script_count_people_near_marker(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  T_script_field *psVar3;
  uint uVar4;
  uint marker;
  uint radius;
  int iVar5;
  ushort *puVar6;

  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar1 = puVar2[1];
  uVar4 = (uint)uVar1;
  if (uVar4 == 0x422) {
    uVar4 = 0xffffffff;
  }
  else if ((uVar1 < 0x45e) || (0x461 < uVar1)) {
    uVar4 = script_read_value(param_1,param_2,&param_2->field_base[uVar4].kind);
  }
  else {
    uVar4 = uVar4 - 0x45e;
  }
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  marker = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  radius = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  puVar6 = puVar2 + 1;
  psVar3 = param_2->field_base;
  param_2->code_position = puVar6;
  uVar1 = *puVar6;
  param_2->code_position = puVar2 + 2;
  iVar5 = count_people_near_marker(param_1,uVar4,marker,radius);
  param_2->variables[psVar3[uVar1].value] = iVar5;
  return;
}
