#include "../original.h"

// 0048f130
/* Compare two script values with one of the six operators 1012 to 1017 */

uint script_compare(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort uVar2;
  ushort uVar3;
  ushort *puVar4;
  T_script_field *psVar5;
  bool bVar6;
  uint uVar7;
  uint uVar8;

  puVar4 = param_2->code_position;
  uVar1 = *puVar4;
  psVar5 = param_2->field_base;
  param_2->code_position = puVar4 + 1;
  uVar2 = puVar4[1];
  param_2->code_position = puVar4 + 2;
  uVar3 = puVar4[2];
  param_2->code_position = puVar4 + 3;
  uVar7 = script_read_value(param_1,param_2,&psVar5[uVar2].kind);
  uVar8 = script_read_value(param_1,param_2,&psVar5[uVar3].kind);
  switch(uVar1) {
  case 0x3f4:
    bVar6 = true;
    if ((int)uVar7 <= (int)uVar8) {
      return false;
    }
    break;
  case 0x3f5:
    bVar6 = true;
    if ((int)uVar8 <= (int)uVar7) {
      return false;
    }
    break;
  case 0x3f6:
    return uVar8 == uVar7;
  case 0x3f7:
    return uVar8 != uVar7;
  case 0x3f8:
    bVar6 = true;
    if ((int)uVar7 < (int)uVar8) {
      return false;
    }
    break;
  case 0x3f9:
    bVar6 = true;
    if ((int)uVar8 < (int)uVar7) {
      bVar6 = false;
    }
    break;
  default:
    return false;
  }
  return bVar6;
}
