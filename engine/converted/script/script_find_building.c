#include "../original.h"

// 00492240
/* Command 1106: half the sum of the x and y distance to a finished building of a model near a cell,
   else 0 */

void script_find_building(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  T_script_field *psVar3;
  uint uVar4;
  uint uVar5;
  uint uVar6;
  uint uVar7;
  int iVar8;
  ushort *puVar9;
  T_tribe *tribe;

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
  uVar1 = puVar2[1];
  if ((uVar1 < 0x45e) || (0x461 < uVar1)) {
    uVar7 = script_read_value(param_1,param_2,&param_2->field_base[uVar1].kind);
    tribe = game_state.tribes + uVar7;
  }
  else {
    tribe = (T_tribe *)((uint)uVar1 * 0xc65 + 0x53b0b2);
  }
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar7 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  puVar9 = puVar2 + 1;
  psVar3 = param_2->field_base;
  param_2->code_position = puVar9;
  uVar1 = *puVar9;
  param_2->code_position = puVar2 + 2;
  iVar8 = building_offset_near(tribe,uVar5,uVar6,uVar4,uVar7 * 2);
  param_2->variables[psVar3[uVar1].value] = iVar8;
  return;
}
