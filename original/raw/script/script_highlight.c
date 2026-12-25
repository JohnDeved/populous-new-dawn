#include "../original.h"

// 00491810
/* Command 1142: highlight a control of the panel */

void script_highlight(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  uint uVar3;
  uint *puVar4;
  ushort *puVar5;
  uint uVar6;
  int local_4;

  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar3 = script_read_value(param_1,param_2,&param_2->field_base[puVar2[1]].kind);
  puVar2 = param_2->code_position;
  puVar5 = puVar2 + 1;
  param_2->code_position = puVar5;
  uVar1 = *puVar5;
  if (uVar1 == 0x3fe) {
    local_4 = 1;
  }
  else if (uVar1 == 0x3ff) {
    local_4 = 0;
  }
  param_2->code_position = puVar2 + 2;
  uVar6 = (uint)*(ushort *)((uint8_t *)&DAT_005ae448 + uVar3 * 2);
  if ((0x10 < (int)uVar3) && ((int)uVar3 < 0x24)) {
    switch(uVar6) {
    case 0xd:
      uVar6 = 1;
      break;
    case 0xe:
      uVar6 = 2;
      break;
    case 0xf:
      uVar6 = 3;
      break;
    case 0x10:
      uVar6 = 4;
      break;
    case 0x11:
      uVar6 = 5;
      break;
    case 0x12:
      uVar6 = 6;
      break;
    case 0x13:
      uVar6 = 7;
      break;
    case 0x14:
      uVar6 = 8;
      break;
    case 0x15:
      uVar6 = 9;
      break;
    case 0x16:
      uVar6 = 10;
      break;
    case 0x17:
      uVar6 = 0xb;
      break;
    case 0x18:
      uVar6 = 0xc;
      break;
    case 0x19:
      uVar6 = 0xd;
      break;
    case 0x1a:
      uVar6 = 0xe;
      break;
    case 0x1b:
      uVar6 = 0xf;
      break;
    case 0x1c:
      uVar6 = 0x11;
      break;
    case 0x1d:
      uVar6 = 0x10;
      break;
    case 0x1e:
      uVar6 = 0x12;
      break;
    case 0x1f:
      uVar6 = 0x13;
      break;
    case 0x20:
      uVar6 = 0x14;
      break;
    case 0x21:
      uVar6 = 0x15;
    }
    puVar4 = (uint *)FUN_0044bd80(uVar6);
    uVar6 = 0xffffffff;
    if (puVar4 != (uint *)0x0) {
      uVar6 = *puVar4;
    }
  }
  if (uVar6 != 0xffffffff) {
    if (local_4 != 0) {
      highlighted_button = (sbyte)uVar6;
      return;
    }
    highlighted_button = -1;
  }
  return;
}
