#include "../original.h"

// 0048f230
/* Evaluate an AND or OR with two operands, each a comparison or another AND/OR */

undefined4 script_condition(T_tribe *tribe,T_tribe_spscr *script)

{
  ushort uVar1;
  ushort *puVar2;
  int iVar3;
  int iVar4;

  iVar4 = 0;
  uVar1 = *script->code_position;
  puVar2 = script->code_position + 1;
  script->code_position = puVar2;
  switch(*puVar2) {
  case 0x3f4:
  case 0x3f5:
  case 0x3f6:
  case 0x3f7:
  case 0x3f8:
  case 0x3f9:
    iVar4 = script_compare(tribe,script);
    break;
  default:
    break;
  case 0x3fc:
  case 0x3fd:
    iVar4 = script_condition(tribe,script);
  }
  iVar3 = 0;
  switch(*script->code_position) {
  case 0x3f4:
  case 0x3f5:
  case 0x3f6:
  case 0x3f7:
  case 0x3f8:
  case 0x3f9:
    iVar3 = script_compare(tribe,script);
    break;
  case 0x3fc:
  case 0x3fd:
    iVar3 = script_condition(tribe,script);
  }
  if (uVar1 == 0x3fc) {
    if ((iVar4 != 0) && (iVar3 != 0)) {
      return 1;
    }
    return 0;
  }
  if (uVar1 != 0x3fd) {
    return 0;
  }
  if ((iVar4 == 0) && (iVar3 == 0)) {
    return 0;
  }
  return 1;
}
