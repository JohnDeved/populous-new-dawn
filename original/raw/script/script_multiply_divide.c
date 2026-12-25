#include "../original.h"

// 0048ed90
/* Statements 1025 and 1026: store a product or quotient in a variable or attribute */

undefined4 script_multiply_divide(T_tribe *param_1,T_tribe_spscr *param_2)

{
  T_script_field *psVar1;
  ushort uVar2;
  ushort uVar3;
  ushort *puVar4;
  int iVar5;
  uint uVar6;
  uint uVar7;
  char local_4;

  puVar4 = param_2->code_position;
  uVar2 = *puVar4;
  param_2->code_position = puVar4 + 1;
  uVar3 = puVar4[1];
  param_2->code_position = puVar4 + 2;
  psVar1 = param_2->field_base + uVar3;
  uVar3 = puVar4[2];
  param_2->code_position = puVar4 + 3;
  uVar6 = script_read_value(param_1,param_2,&param_2->field_base[uVar3].kind);
  uVar3 = *param_2->code_position;
  param_2->code_position = param_2->code_position + 1;
  uVar7 = script_read_value(param_1,param_2,&param_2->field_base[uVar3].kind);
  if (psVar1->kind == 1) {
    if (uVar2 == 0x401) {
      param_2->variables[psVar1->value] = uVar7 * uVar6;
    }
    else if (uVar2 == 0x402) {
      if (uVar7 == 0) {
        param_2->variables[psVar1->value] = 0;
      }
      else {
        param_2->variables[psVar1->value] = (int)uVar6 / (int)uVar7;
      }
    }
  }
  else if (((psVar1->kind == 2) && (iVar5 = psVar1->value, 999 < iVar5)) && (iVar5 < 0x418)) {
    if (uVar2 == 0x401) {
      local_4 = (char)uVar6;
      *(char *)(param_1->index * 0x30 + 0x960402 + iVar5) = (char)uVar7 * local_4;
    }
    else if (uVar2 == 0x402) {
      if (uVar7 == 0) {
        *(undefined1 *)(param_1->index * 0x30 + 0x960402 + iVar5) = 0;
      }
      else {
        *(char *)(param_1->index * 0x30 + 0x960402 + iVar5) = (char)((int)uVar6 / (int)uVar7);
      }
    }
  }
  return 1;
}
