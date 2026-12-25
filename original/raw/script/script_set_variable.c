#include "../original.h"

// 0048ef00
/* Statements 1007 to 1009: set, increase or decrease a variable or attribute */

undefined4 script_set_variable(T_tribe *param_1,T_tribe_spscr *param_2)

{
  T_script_field *psVar1;
  char *pcVar2;
  ushort uVar3;
  ushort uVar4;
  ushort *puVar5;
  int iVar6;
  char cVar7;
  uint uVar8;

  puVar5 = param_2->code_position;
  uVar3 = *puVar5;
  param_2->code_position = puVar5 + 1;
  uVar4 = puVar5[1];
  param_2->code_position = puVar5 + 2;
  psVar1 = param_2->field_base + uVar4;
  uVar4 = puVar5[2];
  param_2->code_position = puVar5 + 3;
  uVar8 = script_read_value(param_1,param_2,&param_2->field_base[uVar4].kind);
  if (psVar1->kind == 1) {
    if (uVar3 == 0x3ef) {
      param_2->variables[psVar1->value] = uVar8;
      return 1;
    }
    if (uVar3 != 0x3f0) {
      if (uVar3 != 0x3f1) {
        return 1;
      }
      param_2->variables[psVar1->value] = param_2->variables[psVar1->value] - uVar8;
      return 1;
    }
    param_2->variables[psVar1->value] = param_2->variables[psVar1->value] + uVar8;
    return 1;
  }
  if (psVar1->kind != 2) {
    return 1;
  }
  iVar6 = psVar1->value;
  if ((999 < iVar6) && (iVar6 < 0x418)) {
    cVar7 = (char)uVar8;
    if (uVar3 == 0x3ef) {
      *(char *)(param_1->index * 0x30 + 0x960402 + iVar6) = cVar7;
      return 1;
    }
    if (uVar3 == 0x3f0) {
      pcVar2 = (char *)(param_1->index * 0x30 + 0x960402 + iVar6);
      *pcVar2 = *pcVar2 + cVar7;
      return 1;
    }
    if (uVar3 != 0x3f1) {
      return 1;
    }
    pcVar2 = (char *)(param_1->index * 0x30 + 0x960402 + iVar6);
    *pcVar2 = *pcVar2 - cVar7;
  }
  return 1;
}
