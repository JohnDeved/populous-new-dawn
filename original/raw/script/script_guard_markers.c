#include "../original.h"

// 004929c0
/* Commands 1083 and 1084: request guards at one marker or a patrol between two */

void script_guard_markers(T_tribe *param_1,T_tribe_spscr *param_2,int param_3)

{
  ushort uVar1;
  ushort *puVar2;
  uint uVar3;
  uint uVar4;
  uint uVar5;
  uint uVar6;
  uint uVar7;
  ushort *puVar8;
  uint uVar9;
  uint uVar10;

  uVar10 = 0xffffffff;
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar3 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  if (1 < param_3) {
    uVar10 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
    param_2->code_position = param_2->code_position + 1;
  }
  uVar4 = script_read_value(param_1,param_2,&param_2->field_base[*param_2->code_position].kind);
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
  puVar8 = puVar2 + 1;
  param_2->code_position = puVar8;
  uVar1 = *puVar8;
  if (uVar1 == 0x43f) {
    uVar9 = 0;
  }
  else {
    uVar9 = uVar6;
    if (uVar1 == 0x440) {
      uVar9 = 1;
    }
  }
  param_2->code_position = puVar2 + 2;
  request_guard_at_markers(param_1,uVar3,uVar10,uVar4,uVar5,uVar6,uVar7,uVar9);
  return;
}
