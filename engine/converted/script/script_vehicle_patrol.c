#include "../original.h"

// 004923b0
/* Command 1101: request Firewarriors to tour up to four markers in boats or balloons */

void script_vehicle_patrol(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  uint uVar3;
  uint uVar4;
  uint uVar5;
  uint uVar6;
  uint uVar7;
  uint uVar8;
  ushort *puVar9;

  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar3 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar4 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar5 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar6 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar7 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  puVar9 = puVar2 + 1;
  param_2->code_position = puVar9;
  uVar1 = *puVar9;
  if (uVar1 == 0x450) {
    uVar8 = 1;
  }
  else {
    uVar8 = uVar4;
    if (uVar1 == 0x451) {
      uVar8 = 3;
    }
  }
  param_2->code_position = puVar2 + 2;
  request_vehicle_patrol(param_1,uVar3,uVar4,uVar5,uVar6,uVar7,uVar8);
  return;
}
