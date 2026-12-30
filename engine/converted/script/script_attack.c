#include "../original.h"

// 0048fc50
/* ATTACK command 1059 */

void script_attack(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  uint uVar2;
  uint uVar3;
  uint uVar4;
  uint uVar5;
  uint uVar6;
  uint uVar7;
  uint uVar8;
  uint uVar9;
  uint uVar10;
  ushort *puVar11;
  ushort *puVar12;
  int iVar13;
  undefined4 local_25;
  undefined1 uStack_21;
  undefined4 local_20;

  puVar12 = param_2->code_position;
  param_2->code_position = puVar12 + 1;
  uVar1 = puVar12[1];
  if ((uVar1 < 0x45e) || (0x461 < uVar1)) {
    uVar2 = script_read_value(param_1,param_2,&param_2->field_base[uVar1].kind);
    iVar13 = uVar2 * 0xc65 + 0x89d1c8;
  }
  else {
    iVar13 = (uint)uVar1 * 0xc65 + 0x53b0b2;
  }
  puVar12 = param_2->code_position;
  param_2->code_position = puVar12 + 1;
  uVar2 = script_read_value(param_1,param_2,&param_2->field_base[puVar12[1]].kind);
  puVar12 = param_2->code_position;
  puVar11 = puVar12 + 1;
  param_2->code_position = puVar11;
  uVar1 = *puVar11;
  if (uVar1 == 0x42e) {
    local_25 = 0;
    uStack_21 = 0;
  }
  else if (uVar1 == 0x42f) {
    local_25 = 0x100;
    uStack_21 = 0;
  }
  else if (uVar1 == 0x430) {
    local_25 = 0x200;
    uStack_21 = 0;
  }
  puVar12 = puVar12 + 2;
  param_2->code_position = puVar12;
  uVar3 = script_read_value(param_1,param_2,&param_2->field_base[*puVar12].kind);
  puVar12 = param_2->code_position;
  param_2->code_position = puVar12 + 1;
  uVar4 = script_read_value(param_1,param_2,&param_2->field_base[puVar12[1]].kind);
  puVar12 = param_2->code_position;
  param_2->code_position = puVar12 + 1;
  uVar5 = script_read_value(param_1,param_2,&param_2->field_base[puVar12[1]].kind);
  puVar12 = param_2->code_position;
  param_2->code_position = puVar12 + 1;
  uVar6 = script_read_value(param_1,param_2,&param_2->field_base[puVar12[1]].kind);
  puVar12 = param_2->code_position;
  param_2->code_position = puVar12 + 1;
  uVar7 = script_read_value(param_1,param_2,&param_2->field_base[puVar12[1]].kind);
  puVar12 = param_2->code_position;
  puVar11 = puVar12 + 1;
  param_2->code_position = puVar11;
  uVar1 = *puVar11;
  if (uVar1 == 0x436) {
    local_20 = 0;
  }
  else if (uVar1 == 0x437) {
    local_20 = 1;
  }
  else if (uVar1 == 0x438) {
    local_20 = 2;
  }
  puVar12 = puVar12 + 2;
  param_2->code_position = puVar12;
  uVar8 = script_read_value(param_1,param_2,&param_2->field_base[*puVar12].kind);
  puVar12 = param_2->code_position;
  param_2->code_position = puVar12 + 1;
  uVar9 = script_read_value(param_1,param_2,&param_2->field_base[puVar12[1]].kind);
  puVar12 = param_2->code_position;
  param_2->code_position = puVar12 + 1;
  uVar10 = script_read_value(param_1,param_2,&param_2->field_base[puVar12[1]].kind);
  local_25 = CONCAT31(((B3 *)((uint8_t *)&(local_25) + 1))->v,(char)uVar10);
  puVar12 = param_2->code_position;
  param_2->code_position = puVar12 + 1;
  uVar10 = script_read_value(param_1,param_2,&param_2->field_base[puVar12[1]].kind);
  param_2->code_position = param_2->code_position + 1;
  request_attack(param_1,iVar13,uVar2,CONCAT13(uStack_21,((B3 *)((uint8_t *)&(local_25) + 1))->v),uVar3,uVar4,uVar5,uVar6,
                 uVar7,local_20,uVar8,uVar9,local_25,uVar10);
  return;
}
