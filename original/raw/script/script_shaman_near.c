#include "../original.h"

// 00490d40
/* Command 1194: is a Shaman near a marker */

void script_shaman_near(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  T_script_field *psVar3;
  uint wanted_tribe;
  uint marker;
  uint radius;
  int iVar4;
  ushort *puVar5;

  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar1 = puVar2[1];
  if ((uVar1 < 0x45e) || (0x461 < uVar1)) {
    wanted_tribe = script_read_value(param_1,param_2,&param_2->field_base[uVar1].kind);
  }
  else {
    wanted_tribe = uVar1 - 0x45e;
  }
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  marker = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  radius = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  puVar5 = puVar2 + 1;
  psVar3 = param_2->field_base;
  param_2->code_position = puVar5;
  uVar1 = *puVar5;
  param_2->code_position = puVar2 + 2;
  iVar4 = is_shaman_near_marker(param_1,wanted_tribe,marker,radius);
  param_2->variables[psVar3[uVar1].value] = iVar4;
  return;
}
